const express = require('express');
const mongoose = require('mongoose');
const { Quiz, createQuiz, grade } = require('./quiz');
const { courses, paths } = require('./courses');
const mentor = require('./mentor');
const { alerts, plan, dayOf, shift, DAY } = require('./planner');
const reminders = require('./reminders');
const isCourse = (t) => typeof t === 'string' && Object.hasOwn(courses, t);
const isId = (id) => typeof id === 'string' && /^[0-9a-f]{24}$/i.test(id);
const score = (t) => Math.round((100 * t.score) / Math.max(1, t.total));
const invalid = (res, error) => res.status(400).json({ error });
const summaryFields = 'category topic score total createdAt breakdown weekly mcq short source';
const defaultGoal = 'Software Engineer';
function summarize(history, goal) {
  const recent = history.filter((t) => !t.weekly && isCourse(t.category || t.topic));
  const tracks = Object.keys(courses).flatMap((track) => {
    const attempts = recent.filter((a) => (a.category || a.topic) === track);
    if (!attempts.length) return [];
    const first = attempts[0];
    return [
      {
        track,
        score: score(first),
        previous: attempts[1] ? score(attempts[1]) : null,
        attempts: attempts.length,
        date: first.createdAt,
        gaps: (first.breakdown || []).filter((b) => b.correct < b.total).map((b) => b.topic),
      },
    ];
  });
  const expected = paths[goal].tracks;
  const pending = expected.filter((t) => !tracks.some((a) => a.track === t));
  return {
    goal,
    tracks,
    pending,
    coverage: Math.round(((expected.length - pending.length) * 100) / expected.length),
  };
}
function recentStudy(u, history) {
  const start = Date.now() - 7 * DAY;
  const notes = (u.study || []).filter((x) => x.at.getTime() >= start);
  const tracks = [
    ...new Set([
      ...notes.map((n) => n.track),
      ...history
        .filter((t) => !t.weekly && t.createdAt.getTime() >= start)
        .map((t) => t.category || t.topic),
    ]),
  ].filter(isCourse);
  const focus = {};
  for (const n of notes) if (n.topic) (focus[n.track] ??= []).push(n.topic);
  return { tracks, focus, notes };
}
module.exports = function mount({ app, User, Assessment, Project, safe, auth, student }) {
  const r = express.Router();
  app.use('/api', auth, student, r);
  reminders.register(r, safe);
  const historyFor = (id) =>
    Assessment.find({ user: id }).sort({ createdAt: -1, _id: -1 }).select(summaryFields).lean();
  const latestWeekly = (id) =>
    Assessment.findOne({ user: id, weekly: true }).sort({ createdAt: -1 }).select('createdAt').lean();
  const goalFor = (u) => (Object.hasOwn(paths, u.goal) ? u.goal : defaultGoal);
  r.get(
    '/workspace',
    safe(async (req, res) => {
      const u = req.user;
      const [projects, history] = await Promise.all([
        Project.find({ user: u._id }).sort({ createdAt: -1 }).lean(),
        historyFor(u._id),
      ]);
      const goal = goalFor(u);
      const week = recentStudy(u, history);
      const last = history.find((t) => t.weekly)?.createdAt;
      const notice = alerts(projects, last, u.createdAt);
      const seen = u.seenAlerts || [];
      res.json({
        today: dayOf(),
        profile: {
          id: u.id,
          name: u.name,
          email: u.email,
          skills: u.skills,
          goal: u.goal || '',
          currentCourse: u.currentCourse || '',
        },
        courses,
        paths,
        goal,
        projects,
        history: history.slice(0, 100),
        total: history.length,
        analysis: summarize(history, goal),
        milestones: u.milestones || [],
        week: { ...week, due: notice.due, last },
        notifications: notice.items.map((m) => ({ ...m, read: seen.includes(m.key) })),
        ai: mentor.enabled(),
      });
    }),
  );
  r.get(
    '/notifications',
    safe(async (req, res) => {
      const [last, projects] = await Promise.all([
        latestWeekly(req.user._id),
        Project.find({ user: req.user._id, status: { $ne: 'Completed' } }),
      ]);
      const a = alerts(projects, last?.createdAt, req.user.createdAt);
      res.json({
        items: a.items.map((m) => ({ ...m, read: req.user.seenAlerts.includes(m.key) })),
        due: a.due,
        today: dayOf(),
      });
    }),
  );
  r.post(
    '/notifications/read',
    safe(async (req, res) => {
      const keys = req.body.keys;
      if (
        !Array.isArray(keys) ||
        keys.length > 150 ||
        keys.some((k) => typeof k !== 'string' || k.length > 150)
      )
        return invalid(res, 'Invalid alert selection.');
      await User.updateOne({ _id: req.user._id }, { $push: { seenAlerts: { $each: keys, $slice: -300 } } });
      res.json({ ok: true });
    }),
  );
  r.post(
    '/study',
    safe(async (req, res) => {
      const { track, topic = '' } = req.body;
      if (
        !isCourse(track) ||
        typeof topic !== 'string' ||
        (topic && !courses[track].topics.includes(topic))
      )
        return invalid(res, 'Select a course and topic.');
      await User.updateOne(
        { _id: req.user._id },
        { $push: { study: { $each: [{ track, topic, at: new Date() }], $position: 0, $slice: 120 } } },
      );
      res.json({ ok: true });
    }),
  );
  r.delete(
    '/study/:id',
    safe(async (req, res) => {
      if (!isId(req.params.id)) return invalid(res, 'Invalid study entry.');
      await User.updateOne({ _id: req.user._id }, { $pull: { study: { _id: req.params.id } } });
      res.json({ ok: true });
    }),
  );
  r.post(
    '/milestones',
    safe(async (req, res) => {
      const { track, done } = req.body;
      const goal = goalFor(req.user);
      if (![...paths[goal].tracks, 'Capstone'].includes(track) || typeof done !== 'boolean')
        return invalid(res, 'Unknown milestone.');
      const key = goal + '/' + track;
      const update = done ? { $addToSet: { milestones: key } } : { $pull: { milestones: key } };
      if (done && isCourse(track) && !req.user.milestones.includes(key))
        update.$push = {
          study: { $each: [{ track, topic: '', at: new Date() }], $position: 0, $slice: 120 },
        };
      await User.updateOne({ _id: req.user._id }, update);
      res.json({ ok: true });
    }),
  );
  r.post(
    '/quizzes',
    safe(async (req, res) => {
      const { track, weekly = false, generate = false } = req.body;
      if (typeof weekly !== 'boolean' || typeof generate !== 'boolean')
        return invalid(res, 'Invalid test type.');
      const tracks = weekly ? req.body.tracks : [track];
      if (
        !Array.isArray(tracks) ||
        !tracks.length ||
        tracks.length > 10 ||
        !tracks.every(isCourse) ||
        new Set(tracks).size !== tracks.length
      )
        return invalid(res, 'Select at least one course. Each course can appear once.');
      const focus = weekly ? recentStudy(req.user, []).focus : {};
      res.status(201).json(await createQuiz(req.user._id, tracks, weekly, generate, focus));
    }),
  );
  r.post(
    '/assessments',
    safe(async (req, res) => {
      const { quizId, answers } = req.body;
      if (!isId(quizId)) return invalid(res, 'Start a fresh test to submit answers.');
      const filter = { _id: quizId, user: req.user._id, expiresAt: { $gt: new Date() }, submitted: false };
      const quiz = await Quiz.findOne(filter).lean();
      if (!quiz)
        return res.status(409).json({ error: 'Test expired or already submitted. Check your history.' });
      const result = grade(quiz, answers);
      if (!result) return invalid(res, 'Answer each of the ten questions.');
      const claim = await Quiz.updateOne(filter, { $set: { submitted: true } });
      if (!claim.modifiedCount) return res.status(409).json({ error: 'Test already submitted.' });
      try {
        const record = await Assessment.create({ ...result, user: req.user._id });
        res.status(201).json(record);
      } catch (e) {
        await Quiz.updateOne({ _id: quizId }, { $set: { submitted: false } });
        throw e;
      }
    }),
  );
  r.get(
    '/assessments',
    safe(async (req, res) => res.json(await historyFor(req.user._id))),
  );
  r.get(
    '/assessments/:id',
    safe(async (req, res) => {
      if (!isId(req.params.id)) return invalid(res, 'Invalid assessment.');
      const item = await Assessment.findOne({ _id: req.params.id, user: req.user._id });
      if (!item) return res.status(404).json({ error: 'Assessment unavailable.' });
      res.json(item);
    }),
  );
  r.post(
    '/ai/advice',
    safe(async (req, res) => {
      const history = await historyFor(req.user._id);
      const analysis = summarize(history, goalFor(req.user));
      const id = req.body.attempt;
      const test = id ? history.find((t) => String(t._id) === id) : history[0];
      if (id && !test) return invalid(res, 'Unknown test.');
      const record =
        test &&
        (await Assessment.findOne({ _id: test._id, user: req.user._id }).select('feedback review').lean());
      if (id && record?.feedback?.mode === 'gemini') return res.json(record.feedback);
      // Deliberately omit names, IDs, free-form answers, project text, and user-defined skills.
      const data = {
        ...analysis,
        latest: test
          ? {
              course: test.category || test.topic,
              percent: score(test),
              mcq: test.mcq,
              short: test.short,
              topics: test.breakdown?.map(({ topic, track, correct, total }) => ({
                topic,
                track,
                correct,
                total,
              })),
              missed: record?.review
                ?.filter((x) => !x.correct)
                .map((x) => ({ topic: x.topic, expected: x.answer, format: x.kind })),
            }
          : null,
      };
      const feedback = await mentor.advice(req.user.id, 'analysis', data);
      if (id && feedback.mode === 'gemini')
        await Assessment.updateOne({ _id: test._id, user: req.user._id }, { $set: { feedback } });
      res.json(feedback);
    }),
  );
  r.post(
    '/ai/compare',
    safe(async (req, res) => {
      const { kind, left, right } = req.body;
      const data = mentor.compareData(
        kind,
        left,
        right,
        summarize(await historyFor(req.user._id), goalFor(req.user)),
      );
      if (!data) return invalid(res, 'Select two different options.');
      res.json(await mentor.advice(req.user.id, 'compare', data));
    }),
  );
  r.get(
    '/projects',
    safe(async (req, res) => res.json(await Project.find({ user: req.user._id }).sort({ createdAt: -1 }))),
  );
  r.post(
    '/projects',
    safe(async (req, res) => {
      const p = plan(req.body);
      if (!p) return invalid(res, 'Enter a title, valid start and deadline, and 1–20 named tasks.');
      res.status(201).json(await Project.create({ ...p, user: req.user._id }));
    }),
  );
  r.patch(
    '/projects/:id',
    safe(async (req, res) => {
      if (!isId(req.params.id)) return invalid(res, 'Invalid project ID.');
      const filter = { _id: req.params.id, user: req.user._id };
      const old = await Project.findOne(filter).lean();
      if (!old) return res.status(404).json({ error: 'Project not found.' });
      const data = plan({ ...old, ...req.body }, old);
      if (!data)
        return invalid(res, 'Check your dates and task names. The deadline cannot precede the start.');
      const updated = await Project.findOneAndUpdate(filter, { $set: data }, { new: true });
      res.json(updated);
    }),
  );
  r.delete(
    '/projects/:id',
    safe(async (req, res) => {
      if (!isId(req.params.id)) return invalid(res, 'Invalid project ID.');
      const result = await Project.deleteOne({ _id: req.params.id, user: req.user._id });
      if (!result.deletedCount) return res.status(404).json({ error: 'Project not found.' });
      res.json({ ok: true });
    }),
  );
};
