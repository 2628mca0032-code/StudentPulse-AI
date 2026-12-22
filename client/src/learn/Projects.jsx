import React, { useState } from 'react';
import {
  CalendarDays,
  Plus,
  Trash2,
  SquarePen,
  Clock3,
  Check,
  ArrowDown,
  ArrowUp,
  FolderKanban,
} from 'lucide-react';
import { useWork, Btn, Heading, Modal, when, shift, Meter } from './common';

const starter = [
  'Define requirements and success criteria',
  'Design the screens and data model',
  'Implement the main workflow',
  'Test edge cases and fix defects',
  'Document, demo and submit',
];
function Editor({ item, close }) {
  const { d, busy, save, error, clearError } = useWork();
  const [v, set] = useState({
    title: item.title || '',
    description: item.description || '',
    start: item.start || d.today,
    deadline: item.deadline || shift(d.today, 13),
    tasks: item.tasks?.length
      ? item.tasks
      : starter.map((label) => ({ label, done: item.status === 'Completed' })),
  });
  const input = (key) => ({ value: v[key], onChange: (e) => set({ ...v, [key]: e.target.value }) });
  const update = (tasks) => set({ ...v, tasks });
  function move(i, j) {
    const copy = v.tasks.slice();
    [copy[i], copy[j]] = [copy[j], copy[i]];
    update(copy);
  }
  const valid = v.deadline >= v.start && v.start && v.deadline;
  const span = valid ? (Date.parse(v.deadline) - Date.parse(v.start)) / 86400000 : 0;
  async function submit(e) {
    e.preventDefault();
    if (!valid || !v.title.trim() || v.tasks.some((x) => !x.label.trim())) return;
    const ok = await save(
      item._id ? '/projects/' + item._id : '/projects',
      item._id ? 'PATCH' : 'POST',
      v,
      item._id ? 'Schedule updated' : 'Project scheduled',
    );
    if (ok) close();
  }
  return (
    <Modal title={item._id ? 'Edit project' : 'Plan a project'} close={close}>
      <form className="lForm" onSubmit={submit}>
        <label>
          Project name
          <input
            required
            autoFocus
            maxLength={120}
            placeholder="Campus placement planner"
            {...input('title')}
          />
        </label>
        <label>
          Description
          <textarea rows={2} maxLength={800} placeholder="What will you build?" {...input('description')} />
        </label>
        <div className="lPair">
          <label>
            Start date
            <input type="date" required {...input('start')} />
          </label>
          <label>
            Deadline
            <input type="date" required min={v.start} {...input('deadline')} />
          </label>
        </div>
        {!valid && <small className="red">Choose a deadline on or after the start date.</small>}
        <div>
          <div className="lRow">
            <h3>Task schedule</h3>
            <Btn
              kind="link"
              disabled={v.tasks.length >= 20}
              icon={Plus}
              onClick={() => update([...v.tasks, { label: '', done: false }])}
            >
              Add task
            </Btn>
          </div>
          <small>Dates adjust automatically. Each task counts equally towards progress.</small>
          {v.tasks.map((t, i) => (
            <div key={i} className="lTaskEdit">
              <input
                required
                value={t.label}
                aria-label={'Task ' + (i + 1)}
                maxLength={120}
                onChange={(e) =>
                  update(v.tasks.map((x, j) => (i === j ? { ...x, label: e.target.value } : x)))
                }
              />
              <small>
                {valid ? when(shift(v.start, Math.ceil(((i + 1) * (span + 1)) / v.tasks.length) - 1)) : '—'}
              </small>
              <Btn
                kind="icon"
                icon={ArrowUp}
                disabled={!i}
                aria-label={'Move task ' + (i + 1) + ' earlier'}
                onClick={() => move(i, i - 1)}
              />
              <Btn
                kind="icon"
                icon={Trash2}
                disabled={v.tasks.length === 1}
                aria-label={'Remove task ' + (i + 1)}
                onClick={() => update(v.tasks.filter((_, j) => i !== j))}
              />
            </div>
          ))}
        </div>
        {error && <p className="lAlert">{error}</p>}
        <div className="lRow">
          <Btn kind="line" onClick={close}>
            Cancel
          </Btn>
          <Btn
            type="submit"
            disabled={!valid || !v.title.trim() || busy || v.tasks.some((x) => !x.label.trim())}
            icon={Check}
          >
            {item._id ? 'Save schedule' : 'Create project'}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
export default function Projects() {
  const { d, save, busy, arg, clearError, go } = useWork();
  const [optimistic, show] = useState(null);
  async function toggle(p, j) {
    const tasks = p.tasks.map((x, k) => (j === k ? { ...x, done: !x.done } : x));
    show({ ...p, tasks, progress: Math.round((tasks.filter((x) => x.done).length * 100) / tasks.length) });
    try {
      await save(
        '/projects/' + p._id,
        'PATCH',
        { tasks },
        p.tasks[j].done ? 'Task reopened' : 'Task completed',
      );
    } finally {
      show(null);
    }
  }
  const [edit, set] = useState(
    arg === 'capstone' ? { title: d.goal + ' portfolio', description: d.paths[d.goal].project } : null,
  );
  const [remove, ask] = useState(null),
    [expanded, open] = useState(arg || '');
  const projects = d.projects
    .map((p) => (p._id === optimistic?._id ? optimistic : p))
    .sort(
      (a, b) =>
        Number(b._id === arg) - Number(a._id === arg) ||
        Number(a.status === 'Completed') - Number(b.status === 'Completed') ||
        (a.deadline || 'z').localeCompare(b.deadline || 'z'),
    );
  function close() {
    set(null);
    clearError();
    if (arg === 'capstone') go('projects', '', true);
  }
  return (
    <>
      <Heading title="Projects" text="Set dates and turn your project into a trackable schedule.">
        <Btn icon={Plus} onClick={() => set({})}>
          New project
        </Btn>
      </Heading>
      {!projects.length && (
        <section className="lCard lBlank">
          <span className="lTile lTone1">
            <FolderKanban />
          </span>
          <h2>Start with a portfolio project</h2>
          <p>{d.paths[d.goal].project}</p>
          <Btn
            kind="line"
            onClick={() => set({ title: d.goal + ' portfolio', description: d.paths[d.goal].project })}
          >
            Use this idea
          </Btn>
        </section>
      )}
      {projects.map((p, i) => {
        const finished = p.status === 'Completed',
          missing = !p.deadline;
        const n = p.progress ?? (finished ? 100 : 0);
        const left = (Date.parse(p.deadline) - Date.parse(d.today)) / 86400000;
        const next = p.tasks?.find((t) => !t.done);
        const expandedNow = expanded === p._id || (!expanded && i === 0);
        return (
          <section className="lCard lProject" key={p._id}>
            <div className="lRow">
              <span className="lTag">{p.status}</span>
              <div className="lInline">
                <Btn kind="icon" aria-label={'Edit ' + p.title} icon={SquarePen} onClick={() => set(p)} />
                <Btn kind="icon" aria-label={'Delete ' + p.title} icon={Trash2} onClick={() => ask(p)} />
              </div>
            </div>
            <h2>{p.title}</h2>
            {p.description && <p>{p.description}</p>}
            {missing ? (
              <div className="lTip">
                This earlier project has no dates.{' '}
                <Btn kind="link" onClick={() => set(p)}>
                  Set a schedule
                </Btn>
              </div>
            ) : (
              <>
                <div className="lRow dates">
                  <span>
                    <CalendarDays size={16} />
                    {when(p.start, true)} – {when(p.deadline, true)}
                  </span>
                  <b className={left < 0 && !finished ? 'red' : ''}>
                    {finished
                      ? 'Complete'
                      : left < 0
                        ? Math.abs(left) + ' days overdue'
                        : left === 0
                          ? 'Due today'
                          : left === 1
                            ? 'Due tomorrow'
                            : left + ' days left'}
                  </b>
                </div>
                <Meter n={n} />
                <div className="lRow">
                  <b>{n}% complete</b>
                  <small>
                    {100 - n}% remaining · {p.tasks.filter((t) => t.done).length}/{p.tasks.length} tasks
                  </small>
                </div>
                {next && (
                  <div className="lTip">
                    Next — {next.label} · {when(next.due)}
                  </div>
                )}
                <Btn kind="link" onClick={() => open(expandedNow ? 'closed' : p._id)}>
                  {expandedNow ? 'Hide schedule' : 'Show schedule'}
                </Btn>
                {expandedNow &&
                  p.tasks.map((t, j) => (
                    <label key={j} className={'lTask ' + (t.done ? 'checked' : '')}>
                      <input
                        type="checkbox"
                        checked={t.done}
                        disabled={busy}
                        onChange={() => toggle(p, j)}
                      />
                      <span>{t.label}</span>
                      <small className={t.due < d.today && !t.done ? 'red' : ''}>{when(t.due, true)}</small>
                    </label>
                  ))}
              </>
            )}
          </section>
        );
      })}
      {edit && <Editor item={edit} close={close} />}
      {remove && (
        <Modal title="Delete project?" close={() => ask(null)}>
          <p>This permanently removes “{remove.title}” and its task schedule.</p>
          <div className="lRow">
            <Btn kind="line" onClick={() => ask(null)}>
              Cancel
            </Btn>
            <Btn
              kind="warn"
              disabled={busy}
              onClick={async () => {
                if (await save('/projects/' + remove._id, 'DELETE', {}, 'Project deleted')) ask(null);
              }}
            >
              Delete project
            </Btn>
          </div>
        </Modal>
      )}
    </>
  );
}
