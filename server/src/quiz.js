const mongoose = require('mongoose');
const fs = require('node:fs');
const { randomInt } = require('node:crypto');
const { courses } = require('./courses');
const { ask, fallback } = require('./mentor');
const bank = {};
let track, topic;
for (const line of fs.readFileSync(__dirname + '/questions.txt', 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  if (line.startsWith('# ')) {
    track = line.slice(2);
    bank[track] = [];
    continue;
  }
  if (line.startsWith('@ ')) {
    topic = line.slice(2);
    continue;
  }
  const [keys, q] = line.split('|');
  const [answer, ...aliases] = keys.split(';');
  bank[track].push({ key: track + '/' + bank[track].length, q, track, topic, answer, aliases });
}
for (const [name, c] of Object.entries(courses)) c.topics = [...new Set(bank[name].map((x) => x.topic))];
const quizSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, index: true, required: true },
    scope: String,
    weekly: Boolean,
    source: String,
    questions: [mongoose.Schema.Types.Mixed],
    submitted: { type: Boolean, default: false },
    expiresAt: { type: Date, expires: 30 * 86400 },
  },
  { timestamps: true },
);
quizSchema.index({ user: 1, scope: 1, createdAt: -1 });
const Quiz = mongoose.model('QuizSession', quizSchema);
const shuffled = (items) => {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const norm = (value) =>
  String(value)
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/^[<"'\x60]+|[>"'\x60.;]+$/g, '')
    .replace(/\(\)$/, '')
    .replace(/[\s_]+/g, '')
    .replace(/([a-z])-(?=[a-z])/g, '$1');
function localSet(tracks, previous = [], focus = {}) {
  const banned = new Set(previous.map((x) => x.key));
  const pools = {};
  for (const t of tracks) {
    const options = shuffled(bank[t].filter((item) => !banned.has(item.key)));
    pools[t] = options.sort(
      (a, b) => Number(focus[t]?.includes(a.topic) || false) - Number(focus[t]?.includes(b.topic) || false),
    );
  }
  const order = shuffled(tracks);
  const chosen = Array.from({ length: 10 }, (_, i) => pools[order[i % order.length]].pop());
  return chosen.map((item, i) => {
    const kind = i < 5 ? 'mcq' : 'short';
    let options = [];
    if (kind === 'mcq') {
      const others = bank[item.track].filter((x) => x.topic === item.topic && x.key !== item.key);
      options = shuffled([
        item.answer,
        ...shuffled(others)
          .slice(0, 3)
          .map((x) => x.answer),
      ]);
    }
    return { ...item, kind, options };
  });
}
async function createQuiz(user, tracks, weekly, generate, focus = {}) {
  const scope = weekly ? 'weekly' : tracks[0];
  const last = await Quiz.findOne({ user, scope })
    .sort({ createdAt: -1, _id: -1 })
    .select('questions')
    .lean();
  let questions = localSet(tracks, last?.questions, focus);
  let source = 'bank',
    message = '';
  if (generate) {
    try {
      const result = await ask(
        String(user),
        'Create a fresh applied question for each of the ten supplied concepts, in exactly the supplied order. Ask a concrete scenario about the same concept that has the supplied answer. Do not reveal the answer in the question, include choices in the question, use markdown, or change what is correct. Echo the expected answer exactly in the separate answer field. Keep short answers to the single given term. Explain the correct answer in one sentence. Return {"questions":[{"q":"...","why":"...","answer":"..."}]} with ten items.',
        questions.map(({ track, topic, q, answer, kind, options }) => ({
          track,
          topic,
          q,
          answer,
          kind,
          options,
        })),
        4600,
      );
      const list = result.questions;
      if (!Array.isArray(list) || list.length !== 10 || new Set(list.map((x) => x.q)).size !== 10)
        throw Error('format');
      questions = questions.map((base, i) => {
        const { q, why, answer } = list[i];
        if (
          typeof answer !== 'string' ||
          norm(answer) !== norm(base.answer) ||
          typeof q !== 'string' ||
          q.length < 12 ||
          q.length > 360 ||
          typeof why !== 'string' ||
          !why ||
          why.length > 360 ||
          /https?:|[*]{2}\S.+?[*]{2}/i.test(q + why) ||
          last?.questions.some((x) => x.q === q)
        )
          throw Error('format');
        return { ...base, q, why: why.replace(/[\x60#]/g, '').replace(/^\s*\*\s*/, '') };
      });
      source = 'gemini';
    } catch (e) {
      message = fallback(e) + ' Using a new practice set instead.';
    }
  }
  const quiz = await Quiz.create({
    user,
    scope,
    weekly,
    source,
    questions,
    expiresAt: new Date(Date.now() + 86400000),
  });
  return {
    id: quiz.id,
    source,
    weekly,
    tracks,
    message,
    questions: questions.map(({ q, kind, options, track, topic }) => ({ q, kind, options, track, topic })),
  };
}
function grade(quiz, answers) {
  if (!Array.isArray(answers) || answers.length !== 10) return null;
  const breakdown = new Map(),
    review = [];
  let mcq = 0,
    short = 0;
  for (const [i, item] of quiz.questions.entries()) {
    const { kind, q, track, topic, options, answer, aliases, why } = item;
    const v = answers[i];
    if (
      kind === 'mcq'
        ? !Number.isInteger(v) || v < 0 || v > 3
        : typeof v !== 'string' || !v.trim() || v.length > 180
    )
      return null;
    const supplied = kind === 'mcq' ? options[v] : v.trim();
    const correct =
      kind === 'mcq'
        ? supplied === answer
        : [answer, ...aliases].some((key) => norm(key) === norm(supplied));
    if (correct) {
      if (kind === 'mcq') mcq++;
      else short++;
    }
    const key = track + '/' + topic;
    const detail = breakdown.get(key) || { track, topic, correct: 0, total: 0 };
    detail.total++;
    if (correct) detail.correct++;
    breakdown.set(key, detail);
    review.push({ q, kind, track, topic, supplied, correct, answer, why });
  }
  const category = quiz.weekly ? 'Weekly revision' : quiz.scope;
  return {
    category,
    topic: category,
    quizId: quiz._id,
    source: quiz.source,
    weekly: quiz.weekly,
    mcq,
    short,
    score: mcq + short,
    total: 10,
    breakdown: [...breakdown.values()],
    review,
  };
}
module.exports = { Quiz, bank, localSet, createQuiz, grade, norm };
