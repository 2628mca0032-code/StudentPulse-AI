const express = require('express');
const mongoose = require('mongoose');
const { createStudent, validateProfile } = require('./auth');

const Audit = mongoose.model(
  'AdminEvent',
  new mongoose.Schema(
    {
      actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      target: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
      action: String,
      fields: [String],
    },
    { timestamps: true },
  ),
);

const live = { role: 'student', deletedAt: null };
const deleted = { role: 'student', deletedAt: { $ne: null } };
const visible = 'name email goal skills createdAt lastLoginAt suspended deletedAt purging';
const isId = (id) => typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
const pct = {
  $cond: [{ $gt: ['$total', 0] }, { $multiply: [100, { $divide: ['$score', '$total'] }] }, null],
};
const round = (n) => (n == null ? null : Math.round(n));
const searchTerm = (x) =>
  String(x || '')
    .trim()
    .slice(0, 100)
    .replace(/[.*+?^$()|[\]\\]/g, '\\$&');
function paging(query) {
  const page = Math.min(1000000, Math.max(1, Number.parseInt(query.page, 10) || 1));
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 10));
  return { page, limit, skip: (page - 1) * limit };
}
const byDay = { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } };
const day = 86400000,
  offset = 330 * 60000;
const isoDay = (time) => new Date(time + offset).toISOString().slice(0, 10);

// Join only current student accounts. Old admin attempts and deleted students are excluded.
function withStudent(User) {
  return [
    {
      $lookup: {
        from: User.collection.name,
        localField: 'user',
        foreignField: '_id',
        as: 'owner',
        pipeline: [{ $match: live }, { $project: { name: 1, email: 1, suspended: 1 } }],
      },
    },
    { $unwind: '$owner' },
  ];
}
function studentFilter(query) {
  const match = { ...(query.trash === '1' ? deleted : live) };
  if (query.status === 'active') match.suspended = { $ne: true };
  if (query.status === 'suspended') match.suspended = true;
  if (query.goal === 'none') match.goal = { $in: ['', null] };
  else if (query.goal) match.goal = String(query.goal);
  const term = searchTerm(query.q);
  if (term)
    match.$or = ['name', 'email', 'goal', 'skills'].map((field) => ({
      [field]: { $regex: term, $options: 'i' },
    }));
  return match;
}
function csvCell(value) {
  let s = String(value ?? '');
  if (/^\s*[=+\-@\t\r\n]/.test(s)) s = "'" + s;
  return '"' + s.replace(/"/g, '""') + '"';
}
module.exports = function mountAdmin({ app, User, Project, Assessment, goals, auth, safe }) {
  const router = express.Router();
  app.use(
    '/api/admin',
    auth,
    (req, res, next) => {
      if (req.user.role !== 'admin')
        return res.status(403).json({ error: 'Administrator access required.' });
      next();
    },
    router,
  );
  const mentor = require('./mentor');
  router.post(
    '/check-ai',
    safe(async (req, res) => {
      try {
        const response = await mentor.ask(
          req.user.id,
          'Reply with the JSON object {"ready":true}.',
          {},
          1024,
        );
        if (response.ready !== true) throw Error('format');
        res.json({ ready: true, message: 'Gemini returned a valid test response.' });
      } catch (e) {
        res.json({ ready: false, message: mentor.fallback(e) });
      }
    }),
  );
  const log = (req, target, action, fields = []) =>
    Audit.create({ actor: req.user._id, target, action, fields });
  const missing = (res) =>
    res.status(404).json({ error: 'Student unavailable. Refresh the list and try again.' });

  router.get(
    '/stats',
    safe(async (req, res) => {
      const days = [7, 14, 30].includes(Number(req.query.days)) ? Number(req.query.days) : 7;
      const start = Math.floor((Date.now() + offset) / day) * day - offset - (days - 1) * day;
      const trend = [
        { $match: { createdAt: { $gte: new Date(start) } } },
        { $group: { _id: byDay, n: { $sum: 1 } } },
      ];
      const [students, tests, projects, trash] = await Promise.all([
        User.aggregate([
          { $match: live },
          {
            $facet: {
              total: [{ $count: 'n' }],
              suspended: [{ $match: { suspended: true } }, { $count: 'n' }],
              goals: [{ $group: { _id: { $ifNull: ['$goal', ''] }, n: { $sum: 1 } } }],
              trend,
            },
          },
        ]),
        Assessment.aggregate([
          ...withStudent(User),
          {
            $facet: {
              summary: [{ $group: { _id: null, count: { $sum: 1 }, average: { $avg: pct } } }],
              trend,
            },
          },
        ]),
        Project.aggregate([
          ...withStudent(User),
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
            },
          },
        ]),
        User.countDocuments(deleted),
      ]);
      const s = students[0],
        a = tests[0],
        p = projects[0],
        goalList = Object.keys(goals);
      const series = Array.from({ length: days }, (_, i) => {
        const date = isoDay(start + i * day);
        return {
          date,
          students: s.trend.find((v) => v._id === date)?.n || 0,
          assessments: a.trend.find((v) => v._id === date)?.n || 0,
        };
      });
      const distribution = [...goalList, ''].map((goal) => ({
        goal: goal || 'Not selected',
        count: s.goals
          .filter((x) => (goal ? x._id === goal : !goalList.includes(x._id)))
          .reduce((n, x) => n + x.n, 0),
      }));
      res.json({
        aiConfigured: mentor.enabled(),
        aiModel: mentor.modelId(),
        students: s.total[0]?.n || 0,
        suspended: s.suspended[0]?.n || 0,
        trash,
        assessments: a.summary[0]?.count || 0,
        average: round(a.summary[0]?.average),
        projects: p?.count || 0,
        completed: p?.completed || 0,
        goals: goalList,
        distribution,
        series,
      });
    }),
  );

  // Compute metrics only for the requested page, never expose password hashes.
  async function enrich(people) {
    if (!people.length) return [];
    const owner = { $match: { user: { $in: people.map((p) => p._id) } } };
    const [tests, projects] = await Promise.all([
      Assessment.aggregate([
        owner,
        {
          $group: {
            _id: '$user',
            n: { $sum: 1 },
            average: { $avg: pct },
            lastTest: { $max: '$createdAt' },
          },
        },
      ]),
      Project.aggregate([
        owner,
        {
          $group: {
            _id: '$user',
            n: { $sum: 1 },
            completed: { $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] } },
          },
        },
      ]),
    ]);
    const testsByUser = new Map(tests.map((t) => [String(t._id), t]));
    const projectsByUser = new Map(projects.map((t) => [String(t._id), t]));
    return people.map((person) => {
      const t = testsByUser.get(String(person._id)),
        p = projectsByUser.get(String(person._id));
      return {
        ...person,
        attempts: t?.n || 0,
        average: round(t?.average),
        lastTest: t?.lastTest || null,
        projects: p?.n || 0,
        completed: p?.completed || 0,
      };
    });
  }
  router.get(
    '/students',
    safe(async (req, res) => {
      const { page, limit, skip } = paging(req.query),
        match = studentFilter(req.query);
      const sort =
        req.query.trash === '1'
          ? { deletedAt: -1, _id: -1 }
          : req.query.sort === 'name'
            ? { name: 1, _id: 1 }
            : { createdAt: -1, _id: -1 };
      const [people, total] = await Promise.all([
        User.find(match).select(visible).sort(sort).skip(skip).limit(limit).lean(),
        User.countDocuments(match),
      ]);
      res.json({ items: await enrich(people), total, page, limit });
    }),
  );
  router.get(
    '/export',
    safe(async (req, res) => {
      const query = User.find(studentFilter({ ...req.query, trash: '0' }))
        .select(visible)
        .sort({ createdAt: -1, _id: -1 })
        .lean()
        .cursor();
      res.attachment('students.csv').type('text/csv');
      res.write(
        '\uFEFFName,Email,Career goal,Skills,Status,Joined,Last sign-in,Assessments,Average (%),Projects,Completed\r\n',
      );
      async function batch(people) {
        for (const u of await enrich(people)) {
          res.write(
            [
              u.name,
              u.email,
              u.goal,
              (u.skills || []).join(', '),
              u.suspended ? 'Suspended' : 'Active',
              u.createdAt?.toISOString(),
              u.lastLoginAt?.toISOString(),
              u.attempts,
              u.average,
              u.projects,
              u.completed,
            ]
              .map(csvCell)
              .join(',') + '\r\n',
          );
        }
      }
      let people = [];
      for await (const person of query) {
        if (res.destroyed) break;
        people.push(person);
        if (people.length === 100) {
          await batch(people);
          people = [];
        }
      }
      if (people.length) await batch(people);
      res.end();
    }),
  );
  router.post(
    '/students',
    safe(async (req, res) => {
      const { data, error } = await createStudent(req.body, goals);
      if (error) return res.status(400).json({ error });
      const record = await User.create(data);
      await log(req, record._id, 'Added student');
      res.status(201).json({ id: record.id });
    }),
  );
  router.use('/students/:id', (req, res, next) => {
    if (!isId(req.params.id)) return res.status(400).json({ error: 'Invalid student ID.' });
    next();
  });
  router.get(
    '/students/:id',
    safe(async (req, res) => {
      const person = await User.findOne({ ...live, _id: req.params.id })
        .select(visible)
        .lean();
      if (!person) return missing(res);
      res.json((await enrich([person]))[0]);
    }),
  );
  router.patch(
    '/students/:id',
    safe(async (req, res) => {
      const fields = Object.keys(req.body);
      if (!fields.length || fields.some((f) => !['name', 'email', 'goal', 'skills'].includes(f)))
        return res.status(400).json({ error: 'Only name, email, goal and skills can be edited.' });
      const match = { ...live, _id: req.params.id };
      const before = await User.findOne(match).select(visible).lean();
      if (!before) return missing(res);
      const { data, error } = validateProfile({ ...before, ...req.body }, goals);
      if (error) return res.status(400).json({ error });
      const update = { $set: Object.fromEntries(fields.map((f) => [f, data[f]])) };
      if (data.email !== before.email) update.$inc = { sessionVersion: 1 };
      const record = await User.findOneAndUpdate(match, update, { new: true, runValidators: true }).select(
        visible,
      );
      if (!record) return missing(res);
      await log(
        req,
        record._id,
        'Edited profile',
        fields.filter((f) => JSON.stringify(data[f]) !== JSON.stringify(before[f])),
      );
      res.json(record);
    }),
  );

  async function transition(req, res, filter, changes, label) {
    const record = await User.findOneAndUpdate(
      { _id: req.params.id, ...filter },
      { $set: changes, $inc: { sessionVersion: 1 } },
      { new: true },
    ).select(visible);
    if (!record) return missing(res);
    await log(req, record._id, label);
    res.json({ ok: true });
  }
  router.post(
    '/students/:id/suspend',
    safe((req, res) =>
      transition(req, res, { ...live, suspended: { $ne: true } }, { suspended: true }, 'Suspended access'),
    ),
  );
  router.post(
    '/students/:id/activate',
    safe((req, res) =>
      transition(req, res, { ...live, suspended: true }, { suspended: false }, 'Reactivated access'),
    ),
  );
  router.delete(
    '/students/:id',
    safe((req, res) => transition(req, res, live, { deletedAt: new Date() }, 'Moved to trash')),
  );
  router.post(
    '/students/:id/restore',
    safe((req, res) =>
      transition(req, res, { ...deleted, purging: { $ne: true } }, { deletedAt: null }, 'Restored student'),
    ),
  );

  // First lock the trashed account. Failed cleanup is retryable and cannot be restored halfway.
  router.delete(
    '/students/:id/permanent',
    safe(async (req, res) => {
      const email =
        typeof req.body.confirmEmail === 'string' ? req.body.confirmEmail.trim().toLowerCase() : '';
      const filter = { ...deleted, _id: req.params.id, email };
      const record = await User.findOneAndUpdate(filter, { $set: { purging: true } }, { new: true }).select(
        '_id',
      );
      if (!record) return res.status(409).json({ error: 'Confirm the email of a student in Trash.' });
      await Promise.all([
        Assessment.deleteMany({ user: record._id }),
        Project.deleteMany({ user: record._id }),
        require('./quiz').Quiz.deleteMany({ user: record._id }),
        require('./reminders').Device.deleteMany({ user: record._id }),
      ]);
      const result = await User.deleteOne({ ...filter, purging: true });
      if (result.deletedCount === 1) await log(req, record._id, 'Permanently deleted student');
      res.json({ ok: true });
    }),
  );

  for (const [route, model, fields] of [
    ['assessments', Assessment, ['category', 'topic']],
    ['projects', Project, ['title', 'description']],
  ]) {
    router.get(
      '/' + route,
      safe(async (req, res) => {
        const { page, limit, skip } = paging(req.query),
          term = searchTerm(req.query.q);
        const match = {};
        if (req.query.student) {
          if (!isId(req.query.student)) return res.status(400).json({ error: 'Invalid student ID.' });
          match.user = new mongoose.Types.ObjectId(req.query.student);
        }
        if (route === 'projects' && req.query.status) match.status = String(req.query.status);
        const pipeline = [
          { $match: match },
          { $project: { review: 0, feedback: 0 } },
          ...withStudent(User),
        ];
        if (term)
          pipeline.push({
            $match: {
              $or: ['owner.name', 'owner.email', ...fields].map((f) => ({
                [f]: { $regex: term, $options: 'i' },
              })),
            },
          });
        pipeline.push({
          $facet: {
            items: [{ $sort: { createdAt: -1, _id: -1 } }, { $skip: skip }, { $limit: limit }],
            total: [{ $count: 'n' }],
          },
        });
        const [result] = await model.aggregate(pipeline);
        res.json({ items: result.items, total: result.total[0]?.n || 0, page, limit });
      }),
    );
  }
  router.get(
    '/activity',
    safe(async (req, res) => {
      const { page, limit, skip } = paging(req.query);
      const [items, total] = await Promise.all([
        Audit.find()
          .sort({ createdAt: -1, _id: -1 })
          .skip(skip)
          .limit(limit)
          .populate('actor', 'name')
          .populate('target', 'name email')
          .lean(),
        Audit.countDocuments(),
      ]);
      res.json({ items, total, page, limit });
    }),
  );
};
