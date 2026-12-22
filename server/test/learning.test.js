const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
process.env.JWT_SECRET = randomUUID();
process.env.GEMINI_API_KEY = '';
const { app, User, Assessment, Project } = require('../src/index');
const { Quiz, localSet, bank, grade } = require('../src/quiz');
const { courses } = require('../src/courses');
const { plan, dayOf, shift, alerts, DAY } = require('../src/planner');
const { Device, deliver } = require('../src/reminders');
const { advice } = require('../src/mentor');
const db = 'sp_learning_' + randomUUID().replaceAll('-', '');
const port = Number(process.env.TEST_MONGO_PORT || 27017);
const answers = (q) => q.questions.map((x) => (x.kind === 'mcq' ? x.options.indexOf(x.answer) : x.answer));

test('Every course supports 50 fresh consecutive mixed attempts with no repeated questions across adjacent sets', () => {
  assert.equal(Object.keys(courses).length, 10);
  for (const t of Object.keys(courses)) {
    assert.equal(bank[t].length, 24);
    let previous = [];
    for (let i = 0; i < 50; i++) {
      const questions = localSet([t], previous);
      assert.equal(questions.length, 10);
      assert.equal(new Set([...questions, ...previous].map((x) => x.q)).size, 10 + previous.length);
      assert.ok(
        questions
          .slice(0, 5)
          .every((x) => x.kind === 'mcq' && new Set(x.options).size === 4 && x.options.includes(x.answer)),
      );
      assert.ok(questions.slice(5).every((x) => x.kind === 'short' && !x.options.length));
      assert.equal(grade({ questions, scope: t }, answers({ questions })).score, 10);
      previous = questions;
    }
  }
});
test('Balanced weekly rotation across ten courses and focused topics', () => {
  const all = localSet(Object.keys(courses));
  assert.equal(new Set(all.map((q) => q.track)).size, 10);
  const mixed = localSet(['SQL', 'Python'], [], { SQL: ['Joins and keys'] });
  assert.equal(mixed.filter((x) => x.topic === 'Joins and keys').length, 5);
});
test('Schedule validates real dates, same-day projects, task progress and deadline alerts', () => {
  const title = 'Practice',
    start = '2026-01-10',
    deadline = '2026-01-19';
  assert.equal(plan({ title, start, deadline: '2026-02-30' }), null);
  assert.equal(plan({ title, start: deadline, deadline: start }), null);
  const one = plan({ title, start, deadline: start });
  assert.ok(one.tasks.every((t) => t.due === start));
  const project = plan({ title, start, deadline });
  assert.equal(project.tasks.at(-1).due, deadline);
  project.tasks[0].done = true;
  const changed = plan(project);
  assert.equal(changed.progress, 20);
  assert.equal(changed.status, 'In Progress');
  assert.ok(
    alerts([changed], null, new Date(start), deadline).items.some((x) => x.body.includes('80% remaining')),
  );
  assert.equal(
    plan({ ...changed, tasks: changed.tasks.map((x) => ({ ...x, done: true })) }).status,
    'Completed',
  );
});
test('Learning and notification endpoints', async (t) => {
  await mongoose.connect('mongodb://127.0.0.1:' + port + '/' + db, { serverSelectionTimeoutMS: 5000 });
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === db) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api';
  const fetchLocal = global.fetch;
  async function call(path, token, body, expected = 200, method = body ? 'POST' : 'GET') {
    const r = await fetchLocal(url + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await r.json();
    assert.equal(r.status, expected, path + ' ' + JSON.stringify(json).slice(0, 140));
    return json;
  }
  async function signup(name) {
    return call('/auth/register', '', { email: name + '@example.org', name, password: randomUUID() }, 201);
  }
  const first = await signup('first'),
    other = await signup('other'),
    s = first.token;
  await User.collection.updateOne(
    { _id: new mongoose.Types.ObjectId(first.user.id) },
    { $set: { createdAt: new Date(Date.now() - 10 * DAY) } },
  );
  let testId;
  await t.test('A different user cannot submit or inspect scores. Replays cannot count twice', async () => {
    const q = await call('/quizzes', s, { track: 'Python' }, 201);
    assert.ok(q.questions.every((x) => !('answer' in x || 'aliases' in x || 'key' in x)));
    const quiz = await Quiz.findById(q.id);
    const payload = { quizId: q.id, answers: answers(quiz) };
    await call('/assessments', other.token, payload, 409);
    await call('/assessments', s, { quizId: q.id, answers: [] }, 400);
    const test = await call('/assessments', s, payload, 201);
    testId = test._id;
    assert.equal(test.mcq, 5);
    assert.equal(test.short, 5);
    assert.equal(test.total, 10);
    await call('/assessments', s, payload, 409);
    await call('/assessments/' + testId, other.token, undefined, 404);
  });
  await t.test(
    'A regular assessment leaves weekly reminder active. Study logs and milestones persist',
    async () => {
      await call('/study', s, { track: 'SQL', topic: 'Clauses' });
      await call('/milestones', s, { track: 'Java', done: true });
      await call('/me', s, { currentCourse: 'SQL' }, 200, 'PATCH');
      const w = await call('/workspace', s);
      assert.equal(w.profile.currentCourse, 'SQL');
      assert.equal(w.week.tracks.length, 3);
      assert.ok(w.notifications.some((n) => n.page === 'weekly'));
      assert.equal(w.milestones.length, 1);
      await call('/notifications/read', s, { keys: [w.notifications[0].key] });
      assert.ok((await call('/notifications', s)).items[0].read);
      const q = await call('/quizzes', s, { weekly: true, tracks: w.week.tracks }, 201);
      const output = await call(
        '/assessments',
        s,
        { quizId: q.id, answers: answers(await Quiz.findById(q.id)) },
        201,
      );
      assert.equal(output.score, 10);
      const after = await call('/workspace', s);
      assert.equal(after.week.due, shift(dayOf(), 7));
      assert.equal(after.notifications.length, 0);
    },
  );
  await t.test(
    'Server-scoped task updates reject invalid dates and attempts to change another student’s project',
    async () => {
      const today = dayOf();
      const p = await call(
        '/projects',
        s,
        { title: 'Mini project', start: today, deadline: shift(today, 1) },
        201,
      );
      const path = '/projects/' + p._id;
      await call(path, other.token, { title: 'Another name' }, 404, 'PATCH');
      await call(path, s, { deadline: shift(today, -1) }, 400, 'PATCH');
      p.tasks[0].done = true;
      const patched = await call(path, s, { tasks: p.tasks }, 200, 'PATCH');
      assert.equal(patched.progress, 20);
      assert.ok((await call('/notifications', s)).items[0].body.includes('20%'));
    },
  );
  await t.test(
    'Push subscription validation, deduplication and suspension with a simulated browser service',
    async () => {
      const keys = {
        auth: Buffer.alloc(16).toString('base64url'),
        p256dh: Buffer.alloc(65).toString('base64url'),
      };
      await call('/reminders/device', s, { endpoint: 'https://example.org', keys }, 400);
      assert.ok((await call('/reminders/key', s)).key.length > 60);
      await call('/reminders/device', s, {
        endpoint: 'https://fcm.googleapis.com/fcm/send/test-only',
        keys,
      });
      const results = [];
      const mock = async (_, text) => results.push(JSON.parse(text));
      const models = { User, Assessment, Project };
      const future = Date.now() + 8 * DAY;
      await deliver(models, mock, future);
      await deliver(models, mock, future);
      assert.deepEqual(
        results.map((x) => x.page),
        ['weekly', 'projects'],
      );
      assert.ok(!JSON.stringify(results).includes('Mini project'));
      await User.updateOne({ _id: first.user.id }, { $set: { suspended: true } });
      await deliver(models, mock, future);
      assert.equal(await Device.countDocuments({}), 0);
      await User.updateOne({ _id: first.user.id }, { $set: { suspended: false } });
    },
  );
  await t.test('No key, API failure and malformed output fall back without losing score', async () => {
    const data = { kind: 'course', left: 'Software Engineering', right: 'Data Analysis' };
    assert.equal((await call('/ai/compare', s, data)).mode, 'guided');
    await call('/ai/compare', s, { ...data, right: data.left }, 400);
    process.env.GEMINI_API_KEY = 'local-test-only';
    global.fetch = async () => ({ ok: false, status: 429 });
    assert.equal((await call('/ai/advice', s, { attempt: testId })).mode, 'guided');
    global.fetch = async () => ({ ok: true, json: async () => ({}) });
    assert.equal((await call('/quizzes', s, { track: 'Java', generate: true }, 201)).source, 'bank');
    assert.equal((await call('/assessments/' + testId, s)).score, 10);
    global.fetch = fetchLocal;
  });
  await t.test(
    'Mocked Gemini responses create new stems, remove markdown, compare, and cache test feedback',
    async () => {
      let calls = 0;
      global.fetch = async (url, opts) => {
        calls++;
        const prompt = JSON.parse(opts.body).contents[0].parts[0].text;
        if (prompt.includes('first@example.org') || prompt.includes('Mini project'))
          throw Error('Unexpected disclosure');
        const result = prompt.includes('ten supplied concepts')
          ? {
              questions: JSON.parse(prompt.split('\n').at(-1)).map((x) => ({
                q: 'Apply this concept. ' + x.q,
                answer: x.answer,
                why: 'A brief explanation.',
              })),
            }
          : { summary: '**Nice work**', strength: '**Strong**', gap: 'One gap', actions: ['1', '2', '3'] };
        return {
          ok: true,
          json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(result) }] } }] }),
        };
      };
      try {
        const generated = await call('/quizzes', s, { track: 'SQL', generate: true }, 201);
        assert.equal(generated.source, 'gemini');
        assert.equal(
          (
            await call('/ai/compare', s, {
              kind: 'career',
              left: 'Software Engineer',
              right: 'Data Analyst',
            })
          ).summary,
          'Nice work',
        );
        const result = await call('/ai/advice', s, { attempt: testId });
        assert.equal(result.mode, 'gemini');
        assert.equal((await call('/ai/advice', s, { attempt: testId })).strength, 'Strong');
        assert.equal(calls, 3);
      } finally {
        global.fetch = fetchLocal;
        process.env.GEMINI_API_KEY = '';
      }
    },
  );
});
