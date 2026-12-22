const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { once } = require('node:events');
// Only ever use a disposable DB on a local server, never the DB from .env.
const db = 'sp_test_' + randomUUID().replaceAll('-', '');
process.env.JWT_SECRET = randomUUID();
const { app, User, Project, Assessment } = require('../src/index');
const port = Number(process.env.TEST_MONGO_PORT || 27017);

test('Student and admin workflow', async (t) => {
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db, { serverSelectionTimeoutMS: 4000 });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  async function call(route, token = '', method = 'GET', data, status = 200) {
    const r = await fetch(url + route, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify(data),
    });
    const body = r.headers.get('content-type')?.includes('text/csv') ? await r.text() : await r.json();
    assert.equal(r.status, status, method + ' ' + route + ' ' + JSON.stringify(body).slice(0, 180));
    return body;
  }
  const password = randomUUID(),
    email = 'demo@example.org',
    adminEmail = 'admin@example.org';
  const hashed = await bcrypt.hash(password, 4);
  const admin = await User.create({ name: 'Staff', email: adminEmail, role: 'admin', password: hashed });
  await User.insertMany(
    Array.from({ length: 35 }, (_, i) => ({
      name: 'Student ' + i,
      email: 'test' + i + '@example.org',
      role: 'student',
      password: hashed,
    })),
  );
  const login = (mail, code = 200, portal = '') =>
    call('/auth/login', '', 'POST', { email: mail, password, portal }, code);
  const a = (await login(adminEmail, 200, 'admin')).token;
  const student = await call(
    '/auth/register',
    '',
    'POST',
    { email, password, name: 'Demo', role: 'admin' },
    201,
  );
  const s = student.token,
    base = '/admin/students',
    target = base + '/' + student.user.id;

  await t.test('Role separation and protected routes', async () => {
    assert.equal((await call('/me', a)).role, 'admin');
    assert.equal((await call('/me', s)).role, 'student');
    await login(email, 403, 'admin');
    await call('/admin/stats', '', 'GET', undefined, 401);
    await call('/admin/stats', s, 'GET', undefined, 403);
    await call('/admin/check-ai', s, 'POST', {}, 403);
    await call(target, s, 'DELETE', {}, 403);
    await call('/admin/export', s, 'GET', undefined, 403);
    await call('/assessments', a, 'GET', undefined, 403);
    await call(base + '/' + admin.id, a, 'DELETE', {}, 404);
    await call(target, a, 'PATCH', { role: 'admin' }, 400);
    await call(base + '/bad', a, 'GET', undefined, 400);
  });

  await t.test('All students, pagination, assessment and project totals', async () => {
    assert.equal((await call(base + '?page=4', a)).items.length, 6);
    const quiz = await call('/quizzes', s, 'POST', { track: 'Python' }, 201);
    const stored = await require('../src/quiz').Quiz.findById(quiz.id);
    const answers = stored.questions.map((x, i) =>
      i >= 8 ? 'wrong' : i < 5 ? x.options.indexOf(x.answer) : x.answer,
    );
    await call('/assessments', s, 'POST', { quizId: quiz.id, answers }, 201);
    await call(
      '/projects',
      s,
      'POST',
      { title: 'Search API', start: '2026-12-18', deadline: '2027-01-01' },
      201,
    );
    const stats = await call('/admin/stats?days=14', a);
    assert.equal(stats.students, 36);
    assert.equal(stats.average, 80);
    assert.equal(stats.series.length, 14);
    assert.equal(stats.series.at(-1).assessments, 1);
    const person = await call(target, a);
    assert.equal(person.attempts, 1);
    assert.equal(person.projects, 1);
    assert.ok(!('password' in person));
    assert.equal(
      (await call('/admin/assessments?student=' + student.user.id, a)).items[0].breakdown.reduce(
        (n, b) => n + b.total,
        0,
      ),
      10,
    );
    assert.equal((await call('/admin/projects?q=search', a)).total, 1);
  });
  await t.test('Create, search, filtered export and safe updates', async () => {
    await call(base, a, 'POST', { email: 'new@example.org', password, name: '=Demo', role: 'admin' }, 201);
    await call(base, a, 'POST', { email, password, name: 'Duplicate' }, 409);
    assert.equal((await call(base + '?q=new%40', a)).items[0].name, '=Demo');
    assert.match(await call('/admin/export?q=new%40', a), /"'=Demo"/);
    await call(target, a, 'PATCH', { email: adminEmail }, 409);
    await call(target, a, 'PATCH', { name: 'Edited', goal: 'Data Analyst', skills: ['SQL', 'Python'] });
    assert.equal((await call('/me', s)).name, 'Edited');
    assert.equal((await call(base + '?goal=Data%20Analyst', a)).total, 1);
  });
  await t.test('Suspension and recovery invalidate previously issued tokens', async () => {
    await call(target + '/suspend', a, 'POST', {});
    await call('/projects', s, 'GET', undefined, 401);
    await login(email, 403);
    await call(target + '/activate', a, 'POST', {});
    await call('/me', s, 'GET', undefined, 401);
    const token = (await login(email)).token;
    await call(target, a, 'PATCH', { email: 'updated@example.org' });
    await call('/me', token, 'GET', undefined, 401);
    await login('updated@example.org');
  });
  await t.test('V2 profile compatibility without access or session fields', async () => {
    const legacy = await User.collection.insertOne({
      name: 'Original account',
      role: 'student',
      email: 'original@example.org',
      skills: [],
      password: hashed,
    });
    const id = String(legacy.insertedId);
    const oldToken = require('jsonwebtoken').sign({ id }, process.env.JWT_SECRET, { expiresIn: '7d' });
    assert.equal((await call('/me', oldToken)).role, 'student');
    const listed = await call(base + '?q=Original&status=active', a);
    assert.equal(listed.total, 1);
    await call(base + '/' + id + '/suspend', a, 'POST', {});
    await call('/me', oldToken, 'GET', undefined, 401);
    await call(base + '/' + id + '/activate', a, 'POST', {});
    await call('/me', oldToken, 'GET', undefined, 401);
    await login('original@example.org');
  });
  await t.test('Trash, restore, confirmed permanent deletion and audit history', async () => {
    const confirmEmail = 'updated@example.org';
    await call(target + '/permanent', a, 'DELETE', { confirmEmail }, 409);
    await call(target, a, 'DELETE', {});
    assert.equal((await call('/admin/stats', a)).assessments, 0);
    assert.equal((await call(base + '?trash=1', a)).total, 1);
    await login(confirmEmail, 401);
    await call(target + '/restore', a, 'POST', {});
    assert.equal((await call('/admin/stats', a)).assessments, 1);
    await call(target, a, 'DELETE', {});
    await call(target + '/permanent', a, 'DELETE', { confirmEmail: 'wrong' }, 409);
    await call(target + '/permanent', a, 'DELETE', { confirmEmail });
    assert.equal(await User.countDocuments({ _id: student.user.id }), 0);
    assert.equal(await Project.countDocuments({ user: student.user.id }), 0);
    assert.equal(await Assessment.countDocuments({ user: student.user.id }), 0);
    assert.equal((await call('/admin/activity', a)).items[0].action, 'Permanently deleted student');
    await User.updateOne({ _id: admin._id }, { $set: { role: 'student' } });
    await call('/admin/stats', a, 'GET', undefined, 403);
  });
});
