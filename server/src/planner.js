const DAY = 86400000;
const dayOf = (now = Date.now()) => new Date(Number(now) + 330 * 60000).toISOString().slice(0, 10);
const shift = (date, n) => new Date(Date.parse(date) + DAY * n).toISOString().slice(0, 10);
const valid = (d) =>
  typeof d === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(d) &&
  Number.isFinite(Date.parse(d)) &&
  shift(d, 0) === d;
const standard = [
  'Define requirements and success criteria',
  'Design the screens and data model',
  'Implement the main workflow',
  'Test edge cases and fix defects',
  'Document, demo and submit',
];
function plan(input, old = {}) {
  const { title, description = '', start, deadline } = input;
  if (
    typeof title !== 'string' ||
    !title.trim() ||
    title.length > 120 ||
    typeof description !== 'string' ||
    description.length > 800
  )
    return null;
  if (!valid(start) || !valid(deadline) || deadline < start) return null;
  const raw = input.tasks ?? standard.map((label) => ({ label, done: old.status === 'Completed' }));
  if (
    !Array.isArray(raw) ||
    !raw.length ||
    raw.length > 20 ||
    raw.some(
      (t) =>
        !t ||
        typeof t.label !== 'string' ||
        !t.label.trim() ||
        t.label.length > 120 ||
        typeof t.done !== 'boolean',
    )
  )
    return null;
  const span = (Date.parse(deadline) - Date.parse(start)) / DAY;
  const tasks = raw.map(({ label, done }, i) => ({
    label: label.trim(),
    done,
    due: shift(start, Math.ceil(((i + 1) * (span + 1)) / raw.length) - 1),
  }));
  const completed = tasks.filter((t) => t.done).length;
  const status = completed === tasks.length ? 'Completed' : completed ? 'In Progress' : 'Planned';
  return {
    title: title.trim(),
    description: description.trim(),
    start,
    deadline,
    tasks,
    status,
    progress: Math.round((completed * 100) / tasks.length),
  };
}
function alerts(projects, last, joined, today = dayOf()) {
  const due = shift(dayOf(last || joined || Date.now()), 7);
  const items = [];
  if (due <= today) {
    const period = Math.floor((Date.parse(today) - Date.parse(due)) / (7 * DAY));
    items.push({
      key: 'weekly-' + due + '-' + period,
      title: 'Time for your weekly revision',
      body: 'Take a quick test on the last 7 days of learning. 5 MCQs and 5 short answers.',
      page: 'weekly',
      priority: 1,
      push: true,
    });
  }
  for (const p of projects) {
    if (p.status === 'Completed') continue;
    if (!p.deadline) {
      items.push({
        key: 'dates-' + p._id,
        title: p.title,
        body: 'Choose start and due dates to create a schedule.',
        page: 'projects',
        project: p._id,
        priority: 4,
      });
      continue;
    }
    const days = (Date.parse(p.deadline) - Date.parse(today)) / DAY;
    const next = p.tasks.find((t) => !t.done);
    if (!next || p.start > today) continue;
    const state =
      days < 0
        ? Math.abs(days) + ' days overdue'
        : days === 0
          ? 'Due today'
          : days === 1
            ? 'Due tomorrow'
            : days + ' days left';
    const key = 'project-' + p._id + '-' + today + '-' + p.progress + '-' + p.deadline;
    const milestone = next.due < today ? 'Milestone overdue' : next.due === today ? 'Due today' : 'Next';
    items.push({
      key,
      title: p.title,
      body:
        state +
        ' · ' +
        p.progress +
        '% done, ' +
        (100 - p.progress) +
        '% remaining. ' +
        milestone +
        ' — ' +
        next.label +
        '.',
      page: 'projects',
      project: p._id,
      priority: days <= 1 ? 0 : next.due <= today ? 2 : 3,
      push:
        days <= 2 ||
        next.due <= today ||
        p.start === today ||
        ((Date.parse(today) - Date.parse(p.start)) / DAY) % 7 === 0,
      privateBody: state + ' · ' + p.progress + '% complete. Open your project schedule.',
    });
  }
  return { due, last, items: items.sort((a, b) => a.priority - b.priority) };
}
module.exports = { alerts, plan, dayOf, shift, DAY };
