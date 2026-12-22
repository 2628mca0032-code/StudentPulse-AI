const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');

function publicProfile(u) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    skills: u.skills || [],
    goal: u.goal || '',
  };
}

function validateProfile(input, goals) {
  const { name, email, goal = '', skills = [] } = input;
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 80)
    return { error: 'Enter a name between 1 and 80 characters.' };
  if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    return { error: 'Enter a valid email address.' };
  if (typeof goal !== 'string' || (goal && !Object.hasOwn(goals, goal)))
    return { error: 'Choose a valid career goal.' };
  if (
    !Array.isArray(skills) ||
    skills.length > 30 ||
    skills.some((s) => typeof s !== 'string' || s.length > 60)
  )
    return { error: 'Use up to 30 skills, each up to 60 characters.' };
  return {
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      goal,
      skills: [...new Set(skills.map((s) => s.trim()).filter(Boolean))],
    },
  };
}

async function createStudent(input, goals) {
  const { data, error } = validateProfile(input, goals);
  if (error) return { error };
  if (
    typeof input.password !== 'string' ||
    input.password.length < 8 ||
    Buffer.byteLength(input.password) > 72
  )
    return { error: 'Use at least 8 characters and no more than 72 bytes for the password.' };
  return { data: { ...data, role: 'student', password: await bcrypt.hash(input.password, 12) } };
}

function installAuth({ app, User, goals, safe, secret }) {
  const sign = (u) => ({
    token: jwt.sign({ id: u.id, v: u.sessionVersion || 0 }, secret, { expiresIn: '7d' }),
    user: publicProfile(u),
  });
  app.post(
    '/api/auth/register',
    safe(async (req, res) => {
      const { data, error } = await createStudent(req.body, goals);
      if (error) return res.status(400).json({ error });
      const u = await User.create({ ...data, lastLoginAt: new Date() });
      res.status(201).json(sign(u));
    }),
  );
  app.post(
    '/api/auth/login',
    safe(async (req, res) => {
      const email = String(req.body.email || '')
        .trim()
        .toLowerCase();
      const u = await User.findOne({ email, deletedAt: null });
      if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password)))
        return res.status(401).json({ error: 'Incorrect email or password.' });
      if (u.suspended)
        return res.status(403).json({ error: 'This account is suspended. Contact your administrator.' });
      if (req.body.portal === 'admin' && u.role !== 'admin')
        return res
          .status(403)
          .json({ error: 'This account does not have administrator access. Use student sign-in.' });
      await User.updateOne({ _id: u._id }, { $set: { lastLoginAt: new Date() } }, { timestamps: false });
      res.json(sign(u));
    }),
  );

  // V2 tokens have no role/version. Always check the current account, including on student routes.
  const auth = safe(async (req, res, next) => {
    let claims;
    try {
      claims = jwt.verify((req.headers.authorization || '').replace(/^Bearer /, ''), secret, {
        algorithms: ['HS256'],
      });
    } catch {
      return res.status(401).json({ error: 'Please sign in again.' });
    }
    if (typeof claims.id !== 'string' || !/^[a-f0-9]{24}$/i.test(claims.id))
      return res.status(401).json({ error: 'Please sign in again.' });
    const u = await User.findOne({ _id: claims.id, deletedAt: null }).select('-password');
    if (!u || u.suspended || (u.sessionVersion || 0) !== (claims.v || 0))
      return res.status(401).json({ error: 'Your session ended. Please sign in again.' });
    req.user = u;
    next();
  });
  app.get('/api/me', auth, (req, res) => res.json(publicProfile(req.user)));
  function student(req, res, next) {
    if (req.user.role !== 'student')
      return res.status(403).json({ error: 'This action requires a student account.' });
    next();
  }
  return { auth, student };
}
module.exports = { installAuth, publicProfile, validateProfile, createStudent };
