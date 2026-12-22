require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('node:path');
const { installAuth, publicProfile: exposed } = require('./auth');
const mountAdmin = require('./admin');
const app = express();
const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());
app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  const localPort = process.env.PORT || 5000;
  if (
    !origin ||
    origin === req.protocol + '://' + req.get('host') ||
    allowedOrigins.includes(origin) ||
    ['localhost', '127.0.0.1'].some((host) => origin === 'http://' + host + ':' + localPort)
  ) {
    return cors({ origin: true })(req, res, next);
  }
  return res.status(403).json({ error: 'This site is not in CLIENT_ORIGIN.' });
});
app.use(express.json({ limit: '50kb' }));
const User = mongoose.model(
  'User',
  new mongoose.Schema(
    {
      name: { type: String, required: true },
      email: { type: String, unique: true, lowercase: true, required: true },
      password: { type: String, required: true },
      role: { type: String, enum: ['student', 'admin'], default: 'student' },
      skills: [String],
      goal: String,
      currentCourse: String,
      lastLoginAt: Date,
      study: [{ track: String, topic: String, at: Date }],
      milestones: [String],
      seenAlerts: [String],
      suspended: { type: Boolean, default: false },
      deletedAt: { type: Date, default: null },
      purging: Boolean,
      sessionVersion: { type: Number, default: 0 },
    },
    { timestamps: true },
  ),
);
const Assessment = mongoose.model(
  'Assessment',
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      topic: String,
      category: String,
      score: Number,
      total: Number,
      quizId: { type: mongoose.Schema.Types.ObjectId, unique: true, sparse: true },
      weekly: Boolean,
      mcq: Number,
      short: Number,
      source: String,
      feedback: mongoose.Schema.Types.Mixed,
      review: [
        {
          q: String,
          kind: String,
          track: String,
          topic: String,
          supplied: String,
          correct: Boolean,
          answer: String,
          why: String,
        },
      ],
      breakdown: [{ track: String, topic: String, correct: Number, total: Number }],
    },
    { timestamps: true },
  ),
);
const Project = mongoose.model(
  'Project',
  new mongoose.Schema(
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      title: { type: String, required: true },
      description: String,
      start: String,
      deadline: String,
      progress: Number,
      tasks: [{ label: String, due: String, done: Boolean }],
      status: { type: String, enum: ['Planned', 'In Progress', 'Completed'], default: 'Planned' },
    },
    { timestamps: true },
  ),
);
const SECRET = process.env.JWT_SECRET;
const { goals } = require('./courses');
const safe = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
app.use('/api', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
app.get('/api/health', (req, res) => res.json({ ok: true, service: 'StudentPulse AI' }));
const { auth, student } = installAuth({ app, User, goals, safe, secret: SECRET });
mountAdmin({ app, User, Project, Assessment, goals, auth, safe });
app.patch(
  '/api/me',
  auth,
  student,
  safe(async (req, res) => {
    const { name, skills, goal } = req.body;
    const update = {};
    if (req.body.currentCourse !== undefined) {
      const current = req.body.currentCourse;
      if (
        typeof current !== 'string' ||
        (current !== '' && !Object.hasOwn(require('./courses').courses, current))
      )
        return res.status(400).json({ error: 'Unknown course.' });
      update.currentCourse = current;
    }
    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim())
        return res.status(400).json({ error: 'Name cannot be empty' });
      update.name = name.trim().slice(0, 80);
    }
    if (Array.isArray(skills))
      update.skills = [
        ...new Set(
          skills
            .filter((s) => typeof s === 'string')
            .map((s) => s.trim().slice(0, 60))
            .filter(Boolean),
        ),
      ].slice(0, 30);
    if (goal !== undefined) {
      if (!Object.hasOwn(goals, goal)) return res.status(400).json({ error: 'Invalid career goal' });
      update.goal = goal;
    }
    const u = await User.findByIdAndUpdate(
      req.user.id,
      { $set: update },
      { new: true, runValidators: true },
    );
    if (!u) return res.status(404).json({ error: 'User not found' });
    res.json(exposed(u));
  }),
);
require('./learning')({ app, User, Project, Assessment, safe, auth, student });
// Serve the Vite build on the API port, including direct admin links.
const web = path.resolve(__dirname, '../../client/dist');
app.use(express.static(web));
app.get(['/admin', '/admin/*'], (req, res) => res.sendFile(path.join(web, 'index.html')));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err.code === 11000)
    return res.status(409).json({ error: 'Email already registered. Check Trash for a deleted account.' });
  if (err.status === 400 || err.status === 413)
    return res.status(err.status).json({ error: 'Invalid request body.' });
  console.error('API error', err.name, err.code || '');
  res.status(500).json({ error: 'Server error. Refresh and try again.' });
});

if (require.main === module) {
  if (!process.env.MONGODB_URI || !SECRET) {
    console.error('Set MONGODB_URI and JWT_SECRET in server/.env');
    process.exit(1);
  }
  const port = process.env.PORT || 5000;
  mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => {
      require('./reminders').start({ User, Project, Assessment });
      return app.listen(port, () =>
        console.log(
          'StudentPulse AI running at http://localhost:' +
            port +
            '  |  Admin http://localhost:' +
            port +
            '/admin',
        ),
      );
    })
    .catch((e) => {
      console.error('Could not connect to MongoDB. Check the server environment and network.', e.name);
      process.exit(1);
    });
}
module.exports = { app, User, Assessment, Project };
