import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  SquarePen,
  Trash2,
  UserRoundCheck,
  UserRoundMinus,
  ShieldAlert,
  RotateCcw,
  Check,
} from 'lucide-react';
import { useLoad, Status, Identity, IconBtn, Loading, Empty, Pager, date, pct, count } from './shared';

const titles = {
  view: 'Student details',
  edit: 'Edit student',
  add: 'Add student',
  attempt: 'Assessment result',
  project: 'Project details',
};
const actions = {
  suspend: ['Suspend access', 'Suspend', 'Access suspended', UserRoundMinus],
  activate: ['Reactivate access', 'Reactivate', 'Access reactivated', UserRoundCheck],
  delete: ['Move student to Trash?', 'Move to Trash', 'Student moved to Trash', Trash2],
  restore: ['Restore student?', 'Restore student', 'Student restored', RotateCcw],
  permanent: ['Delete permanently?', 'Delete permanently', 'Student permanently deleted', ShieldAlert],
};

function Record({ item, quiz }) {
  return (
    <article className="record">
      <div className="row">
        <h3>{quiz ? item.category || item.topic : item.title}</h3>
        <strong>{quiz ? item.score + ' / ' + item.total : item.status}</strong>
      </div>
      <small>{date(item.createdAt, true)}</small>
      {quiz ? (
        <>
          {item.breakdown?.map((b, i) => (
            <div className="adTopic" key={i}>
              <span>
                {item.weekly && b.track ? b.track + ' · ' : ''}
                {b.topic}
              </span>
              <b>
                {b.correct}/{b.total}
              </b>
            </div>
          ))}
        </>
      ) : (
        <>
          <p>{item.description || 'No description added.'}</p>
          {item.deadline && (
            <>
              <p>
                {item.start} – {item.deadline} · {item.progress}% complete
              </p>
              {item.tasks?.map((task, i) => (
                <div className="adTopic" key={i}>
                  <span>
                    {task.done ? '✓ ' : ''}
                    {task.label}
                  </span>
                  <b>{task.due}</b>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </article>
  );
}
function History({ req, person, quiz }) {
  const [page, setPage] = useState(1);
  const { data, error } = useLoad(
    req,
    (quiz ? 'assessments' : 'projects') + '?student=' + person._id + '&limit=4&page=' + page,
  );
  if (!data) return <Loading error={error} />;
  if (!data.total) return <Empty text={quiz ? 'No assessments taken yet.' : 'No projects added yet.'} />;
  return (
    <>
      {data.items.map((r) => (
        <Record key={r._id} item={r} quiz={quiz} />
      ))}
      <Pager data={data} onChange={setPage} />
    </>
  );
}
function Profile({ req, person, initialTab, open }) {
  const [tab, setTab] = useState(initialTab);
  const { data: s, error } = useLoad(req, 'students/' + person._id);
  if (!s) return <Loading error={error} />;
  return (
    <>
      <div className="adBody">
        <div className="row studentTop">
          <Identity person={s} />
          <Status person={s} />
        </div>
        <div className="scores">
          {[
            [count(s.attempts), 'Assessments'],
            [pct(s.average), 'Avg. score'],
            [s.completed + ' / ' + s.projects, 'Projects done'],
          ].map(([value, label]) => (
            <div key={label}>
              <strong>{value}</strong>
              <small>{label}</small>
            </div>
          ))}
        </div>
        <div className="tabs">
          {['Profile', 'Assessments', 'Projects'].map((t) => (
            <button key={t} aria-pressed={t === tab} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        {tab === 'Profile' ? (
          <>
            <dl>
              {[
                ['Career goal', s.goal || 'Not selected'],
                ['Joined', date(s.createdAt)],
                ['Last sign-in', s.lastLoginAt ? date(s.lastLoginAt, true) : 'Not recorded'],
                ['Last assessment', s.lastTest ? date(s.lastTest, true) : 'No attempts'],
                ['Student ID', s._id],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            <h3>Skills</h3>
            <div className="adSkills">
              {s.skills?.length ? (
                s.skills.map((skill, i) => <span key={i}>{skill}</span>)
              ) : (
                <small>No skills added yet.</small>
              )}
            </div>
          </>
        ) : (
          <History req={req} key={tab} person={s} quiz={tab === 'Assessments'} />
        )}
      </div>
      <div className="adBottom">
        <IconBtn
          className="ic danger"
          label="Delete student"
          icon={Trash2}
          onClick={() => open('delete', s)}
        />
        <button className="btn" onClick={() => open(s.suspended ? 'activate' : 'suspend', s)}>
          {s.suspended ? <UserRoundCheck size={16} /> : <UserRoundMinus size={16} />}
          {s.suspended ? 'Reactivate' : 'Suspend'}
        </button>
        <button className="btn solid" onClick={() => open('edit', s)}>
          <SquarePen size={16} />
          Edit student
        </button>
      </div>
    </>
  );
}
function Form({ type, person: s, goals, send, busy, close, error }) {
  const add = type === 'add';
  const [values, setValues] = useState({
    name: s?.name || '',
    email: s?.email || '',
    goal: s?.goal || '',
    skills: (s?.skills || []).join(', '),
    password: '',
  });
  function input(k) {
    return { value: values[k], onChange: (e) => setValues({ ...values, [k]: e.target.value }) };
  }
  function submit(e) {
    e.preventDefault();
    const { password, ...payload } = values;
    payload.skills = values.skills
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean);
    if (add) payload.password = password;
    else {
      for (const key of Object.keys(payload)) {
        if (
          key === 'skills' ? values.skills === (s.skills || []).join(', ') : payload[key] === (s[key] || '')
        )
          delete payload[key];
      }
      if (!Object.keys(payload).length) {
        close();
        return;
      }
    }
    send(
      add ? '' : '/' + s._id,
      add ? 'POST' : 'PATCH',
      payload,
      add ? 'Student added' : 'Student details updated',
    );
  }
  return (
    <form onSubmit={submit}>
      <div className="adBody formFields">
        <label>
          Full name
          <input required maxLength={80} placeholder="Student name" {...input('name')} />
        </label>
        <label>
          Email address
          <input
            required
            type="email"
            maxLength={254}
            autoComplete="off"
            placeholder="student@example.com"
            {...input('email')}
          />
        </label>
        {!add && s.email !== values.email && <small>Changing the email will sign this student out.</small>}
        {add && (
          <label>
            Account password
            <input
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              placeholder="At least 8 characters"
              {...input('password')}
            />
            <small>Use a unique password and share it privately with the student. No email is sent.</small>
          </label>
        )}
        <label>
          Career goal
          <select {...input('goal')}>
            <option value="">Not selected</option>
            {goals.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Skills
          <textarea placeholder="Python, SQL, Git" rows="3" {...input('skills')} />
          <small>Separate skills with commas. Up to 30 skills.</small>
        </label>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </div>
      <div className="adBottom">
        <button type="button" className="btn" disabled={busy} onClick={close}>
          Cancel
        </button>
        <button className="btn solid" disabled={busy}>
          <Check size={16} />
          {busy ? 'Saving…' : add ? 'Add student' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}

function Confirm({ person: s, type, busy, close, send, error }) {
  const [email, setEmail] = useState('');
  const [, label, message, Icon] = actions[type];
  const permanent = type === 'permanent',
    danger = ['suspend', 'delete', 'permanent'].includes(type);
  function submit(e) {
    e.preventDefault();
    const path = '/' + s._id + (type === 'delete' ? '' : '/' + type);
    send(
      path,
      type === 'delete' || permanent ? 'DELETE' : 'POST',
      permanent ? { confirmEmail: email } : {},
      message,
    );
  }
  return (
    <form onSubmit={submit}>
      <div className="adBody confirm">
        <Identity person={s} />
        <p>
          {
            {
              suspend:
                'This student will lose access immediately. Their assessments and projects will be kept. You can reactivate access later.',
              activate: 'This student will be able to sign in again with their existing password.',
              restore:
                'The account, assessments and projects will return to the directory. ' +
                (s.suspended
                  ? 'The account will remain suspended.'
                  : 'The student will be able to sign in again.'),
              delete:
                'This student will lose access. Their profile, ' +
                s.attempts +
                ' assessment(s) and ' +
                s.projects +
                ' project(s) will move to Trash. You can restore them later.',
              permanent:
                'This removes the account and all linked assessments and projects. It cannot be undone.',
            }[type]
          }
        </p>
        {permanent && (
          <label>
            Type <b>{s.email}</b> to confirm
            <input
              required
              type="email"
              autoComplete="off"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>
        )}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
      </div>
      <div className="adBottom">
        <button type="button" className="btn" onClick={close} disabled={busy}>
          Cancel
        </button>
        <button
          className={'btn ' + (danger ? 'warn' : 'solid')}
          disabled={busy || (permanent && email.trim().toLowerCase() !== s.email.toLowerCase())}
        >
          <Icon size={16} />
          {busy ? 'Updating…' : label}
        </button>
      </div>
    </form>
  );
}
export default function StudentDialog({ dialog, close, open, done, req, goals }) {
  const ref = useRef(null);
  const { type, person, tab } = dialog;
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    return () => node.close();
  }, []);
  async function send(path, method, body, message) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      await req('/admin/students' + path, { method, body });
      done(message);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  const props = { person, type, send, busy, close, error };
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialogTitle"
      className={type === 'view' ? 'sheet' : ''}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close();
      }}
    >
      <div className="adDialog">
        <div className="dialogHead">
          <h2 id="dialogTitle">{titles[type] || actions[type][0]}</h2>
          <IconBtn label="Close" icon={X} disabled={busy} onClick={close} />
        </div>
        {type === 'view' ? (
          <Profile req={req} person={person} initialTab={tab} open={open} />
        ) : type === 'add' || type === 'edit' ? (
          <Form {...props} goals={goals} />
        ) : type === 'attempt' || type === 'project' ? (
          <div className="adBody">
            <Identity person={person.owner} />
            <Record item={person} quiz={type === 'attempt'} />
          </div>
        ) : (
          <Confirm {...props} />
        )}
      </div>
    </dialog>
  );
}
