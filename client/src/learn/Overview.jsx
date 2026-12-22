import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck2,
  ChevronRight,
  Check,
  Target,
  ClipboardCheck,
  FolderKanban,
  ChartNoAxesCombined,
  Bell,
  BellRing,
  ArrowUpRight,
  Clock3,
  CheckCheck,
} from 'lucide-react';
import {
  useWork,
  Btn,
  Heading,
  Past,
  when,
  progress,
  Meter,
  Tile,
  recent,
  unique,
  percent,
} from './common';

function Desk() {
  return (
    <svg className="desk" viewBox="0 0 350 200" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id="book" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#956eff" />
          <stop offset="1" stopColor="#5941d0" />
        </linearGradient>
        <linearGradient id="screen" x1="0" y1="0" x2="0.6" y2="1">
          <stop stopColor="#f3f5ff" />
          <stop offset="1" stopColor="#bac7ff" />
        </linearGradient>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2=".5">
          <stop stopColor="#ffe879" />
          <stop offset="1" stopColor="#ffa444" />
        </linearGradient>
      </defs>
      <circle cx="186" cy="100" r="93" fill="#c9c5ff" opacity=".8" />
      <circle cx="186" cy="100" r="79" stroke="white" strokeWidth="1" opacity=".6" />
      <path
        d="M22 123C-4 64 296-8 328 70S42 208 22 123Z"
        stroke="#fff"
        strokeDasharray="4 5"
        strokeWidth="1.5"
      />
      <ellipse cx="173" cy="174" rx="130" ry="13" fill="#9e99de" opacity=".26" />
      <g transform="rotate(-8 186 86)" stroke="#232451" strokeWidth="2.8" strokeLinejoin="round">
        <rect x="106" y="24" width="160" height="116" rx="12" fill="#7772d6" />
        <rect x="100" y="20" width="160" height="116" rx="11" fill="url(#screen)" />
        <rect x="109" y="30" width="142" height="97" rx="5" fill="#272a59" />
        <path stroke="#6767ae" d="M110 47H250" />
        <g stroke="none">
          <circle cx="120" cy="39" r="3" fill="#ff967e" />
          <circle cx="130" cy="39" r="3" fill="#ffce74" />
          <circle cx="140" cy="39" r="3" fill="#70debc" />
        </g>
        <g strokeWidth="5" strokeLinecap="round">
          <path d="M125 62h20m10 0h23m-43 12h17m11 0h34m-72 26h28" stroke="#8b91ff" />
          <path d="M135 87h37m13-25h18m-42 38h24" stroke="#85eccb" />
          <path d="M183 87h21m-79 25h20" stroke="#ffca78" />
        </g>
        <path d="M100 136H261L228 157H62Z" fill="#c3c8ff" />
        <path d="M62 157H228L261 136V143L230 164H70Q62 164 62 157Z" fill="#7372c7" />
        <path d="M122 147H168" stroke="#7477b8" strokeLinecap="round" />
      </g>
      <g stroke="#30285e" strokeWidth="2.5" strokeLinejoin="round">
        <path d="M52 145H149V174H52Q36 173 36 159Q36 145 52 145Z" fill="url(#book)" />
        <path d="M68 150H150Q143 159 150 169H68Q55 160 68 150Z" fill="#fff9ec" />
        <path d="M59 122H137Q148 122 148 134Q148 145 137 145H59Z" fill="url(#gold)" />
        <path d="M58 126H122Q131 134 122 141H58Q64 133 58 126Z" fill="#fffaea" />
        <path d="M83 126V143L90 139L96 143V126" fill="#f38066" />
      </g>
      <g transform="rotate(13 255 100)">
        <rect
          x="221"
          y="74"
          width="65"
          height="65"
          rx="16"
          fill="#27595d"
          stroke="#202753"
          strokeWidth="2.5"
        />
        <rect
          x="218"
          y="70"
          width="65"
          height="65"
          rx="16"
          fill="#84e6ce"
          stroke="#202753"
          strokeWidth="2.5"
        />
        <path
          d="M235 102L246 113L266 91"
          stroke="#203756"
          strokeWidth="6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
      <g fill="#ffcd57" stroke="#2a295a" strokeWidth="2" strokeLinejoin="round">
        <path d="M67 38L72 52L85 57L72 61L67 76L62 61L48 57L62 52Z" />
        <path d="M299 128L302 138L312 141L302 144L299 155L296 144L286 141L296 138Z" />
      </g>
      <path
        d="M280 43L290 29M290 52L305 48M274 32L277 18"
        stroke="#6153c9"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function Home() {
  const { d, go } = useWork();
  const path = d.paths[d.goal],
    due = d.week.due <= d.today;
  const done = (t) => d.milestones.includes(d.goal + '/' + t);
  const steps = [...path.tracks, 'Capstone'];
  const next = steps.find((t) => !done(t));
  const pending = d.projects.filter((p) => p.status !== 'Completed');
  const attempt = d.history[0],
    first = d.profile.name.split(' ')[0];
  const cards = [
    [ClipboardCheck, d.total, 'Tests completed', 'assessments'],
    [ChartNoAxesCombined, attempt ? percent(attempt) + '%' : '—', 'Latest score', 'analysis'],
    [FolderKanban, pending.length, 'Active projects', 'projects'],
    [Target, d.analysis.coverage + '%', 'Path skills tested', 'roadmap'],
  ];
  const ahead = d.notifications.find((m) => m.page === 'projects');
  return (
    <>
      <Heading
        title={'Welcome back, ' + first + '.'}
        text={
          d.profile.goal
            ? 'Your learning plan for ' + d.goal + '.'
            : 'Select a career goal in your profile to customise your plan.'
        }
      />
      <div className="lHero">
        <div>
          <div className="lOver">
            <CalendarCheck2 size={16} /> Weekly revision
          </div>
          <h2>
            {due
              ? 'Ready for a quick check-in?'
              : d.week.last
                ? 'Keep the momentum going.'
                : 'Make this week count.'}
          </h2>
          <p>
            {due
              ? 'Review your last seven days in 10 questions.'
              : d.week.last
                ? 'Your next check-in is due ' + when(d.week.due) + '. You can practise anytime.'
                : 'Log what you study and build a 10-question revision test.'}{' '}
            5 MCQs and 5 short answers.
          </p>
          <Btn onClick={() => go('weekly')}>
            {due ? 'Take weekly test' : 'Open weekly check-in'} <ArrowRight size={17} />
          </Btn>
        </div>
        <Desk />
      </div>
      <div className="lKpis">
        {cards.map(([Icon, n, label, page], i) => (
          <button className="lCard" key={page} onClick={() => go(page)}>
            <span className={'lTile lTone' + i}>
              <Icon size={21} />
            </span>
            <span>
              <strong>{n}</strong>
              <small>{label}</small>
            </span>
          </button>
        ))}
      </div>
      <div className="lCols">
        <section className="lCard">
          <div className="lRow">
            <h2>Recent assessments</h2>
            <Btn kind="link" onClick={() => go('analysis')}>
              View analysis <ArrowUpRight size={15} />
            </Btn>
          </div>
          <Past list={d.history.slice(0, 4)} />
          <Btn kind="line full" onClick={() => go('assessments')}>
            Browse assessments <ArrowRight size={15} />
          </Btn>
        </section>
        <section className="lCard">
          <div className="lRow">
            <h2>Career roadmap</h2>
            <span className="lTag">
              {steps.filter(done).length} of {steps.length} steps
            </span>
          </div>
          <h3 className="lCareer">{d.goal}</h3>
          <Meter n={progress(steps.filter(done).length, steps.length)} />
          <div className="lNext">
            <Tile track={next} />
            <div>
              <small>{next ? 'Up next' : 'Milestones completed'}</small>
              <b>{next === 'Capstone' ? 'Portfolio project' : next || 'Review your skills'}</b>
            </div>
          </div>
          {d.courses[next] && <small className="homeHint">{d.courses[next].exercise}</small>}
          <Btn kind="line full" onClick={() => go('roadmap')}>
            Open roadmap <ArrowRight size={15} />
          </Btn>
        </section>
      </div>
      {ahead && (
        <button className="lCard lNotice" onClick={() => go('projects', ahead.project)}>
          <Clock3 size={20} />
          <span>
            <b>{ahead.title}</b>
            <small>{ahead.body}</small>
          </span>
          <ChevronRight size={18} />
        </button>
      )}
    </>
  );
}
export function Profile() {
  const { d, save, busy } = useWork();
  const [name, setName] = useState(d.profile.name),
    [currentCourse, setCourse] = useState(d.profile.currentCourse),
    [goal, setGoal] = useState(d.goal),
    [skills, setSkills] = useState(d.profile.skills || []),
    [custom, setCustom] = useState('');
  function add() {
    if (custom.trim() && skills.length < 30) {
      setSkills(unique([...skills, custom.trim()]));
      setCustom('');
    }
  }
  async function submit(e) {
    e.preventDefault();
    const list = unique([...skills, custom.trim()].filter(Boolean));
    if (
      list.length <= 30 &&
      (await save('/me', 'PATCH', { name, goal, currentCourse, skills: list }, 'Profile saved'))
    ) {
      setSkills(list);
      setCustom('');
    }
  }
  return (
    <>
      <Heading title="My profile" text="Choose your career goal and record the skills you have studied." />
      <form className="lCard lForm" onSubmit={submit}>
        <div className="lPair">
          <label>
            Full name
            <input required value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            Email address
            <input readOnly value={d.profile.email} />
          </label>
        </div>
        <label>
          Current course
          <select value={currentCourse} onChange={(e) => setCourse(e.target.value)}>
            <option value="">Use most recent assessment</option>
            {Object.keys(d.courses).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Career goal
          <select value={goal} onChange={(e) => setGoal(e.target.value)}>
            {Object.keys(d.paths).map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <div>
          <h3>My skills · {skills.length}/30</h3>
          <div className="lChips">
            {unique([
              ...Object.keys(d.courses),
              'React',
              'CSS',
              'JavaScript',
              'HTML',
              'MongoDB',
              'Node.js',
              'Express',
              'Pandas',
              ...skills,
            ]).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={skills.includes(t)}
                onClick={() =>
                  setSkills(
                    skills.includes(t)
                      ? skills.filter((x) => x !== t)
                      : skills.length < 30
                        ? skills.concat(t)
                        : skills,
                  )
                }
              >
                {skills.includes(t) && <Check size={14} />}
                {t}
              </button>
            ))}
          </div>
        </div>
        <div className="lInline">
          <input
            placeholder="Another skill"
            maxLength={60}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                add();
              }
            }}
          />
          <Btn kind="line" onClick={add}>
            Add skill
          </Btn>
        </div>
        <Btn
          type="submit"
          disabled={busy || !name.trim() || (skills.length === 30 && custom.trim() !== '')}
          icon={Check}
        >
          Save profile
        </Btn>
      </form>
    </>
  );
}
const canPush = () =>
  window.isSecureContext &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;
async function currentDevice() {
  if (!canPush()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg?.active?.scriptURL.endsWith('/reminders.js')) return null;
  return reg.pushManager.getSubscription();
}
export async function unsubscribe(req) {
  const sub = await currentDevice();
  if (sub) {
    try {
      await req('/reminders/device', { method: 'DELETE', body: { endpoint: sub.endpoint } });
    } finally {
      await sub.unsubscribe();
    }
  }
}
export function Notifications() {
  const { d, save, req, go, busy } = useWork();
  const [pushed, setPushed] = useState(false),
    [msg, setMsg] = useState(''),
    [waiting, wait] = useState(false);
  useEffect(() => {
    currentDevice()
      .then((s) => setPushed(!!s))
      .catch(() => {});
  }, []);
  async function toggle() {
    wait(true);
    setMsg('');
    try {
      if (pushed) {
        await unsubscribe(req);
        setPushed(false);
        return;
      }
      if ((await Notification.requestPermission()) !== 'granted')
        throw Error('Allow notifications in your browser settings.');
      await navigator.serviceWorker.register('/reminders.js');
      const worker = await navigator.serviceWorker.ready;
      const { key } = await req('/reminders/key');
      const bytes = Uint8Array.from(
        atob(
          key
            .replace(/-/g, '+')
            .replace(/_/g, '/')
            .padEnd(Math.ceil(key.length / 4) * 4, '='),
        ),
        (c) => c.charCodeAt(0),
      );
      const sub = await worker.pushManager.subscribe({
        applicationServerKey: bytes,
        userVisibleOnly: true,
      });
      try {
        await req('/reminders/device', { method: 'POST', body: sub.toJSON() });
      } catch (e) {
        await sub.unsubscribe();
        throw e;
      }
      setPushed(true);
      setMsg('Reminders enabled on this device for 90 days or until sign-out.');
    } catch (e) {
      setMsg(e.message + ' In-app reminders stay on.');
    } finally {
      wait(false);
    }
  }
  const unread = d.notifications.filter((n) => !n.read);
  return (
    <>
      <Heading title="Notifications" text="Weekly revision, upcoming tasks and deadlines." />
      <section className="lCard">
        <div className="lRow">
          <h2>
            <Bell size={18} /> Browser reminders
          </h2>
          <Btn kind={pushed ? 'line' : ''} disabled={!canPush() || waiting} onClick={toggle}>
            {waiting ? 'Updating…' : pushed ? 'Turn off' : 'Enable alerts'}
          </Btn>
        </div>
        <p>
          {msg ||
            (!canPush()
              ? 'Use a supported browser on HTTPS or localhost for push notifications.'
              : 'Get weekly and project reminders on this device while the server is running. In-app reminders are always available.')}
        </p>
      </section>
      <section className="lCard">
        <div className="lRow">
          <h2>Inbox</h2>
          <Btn
            kind="link"
            icon={CheckCheck}
            disabled={!unread.length || busy}
            onClick={() =>
              save(
                '/notifications/read',
                'POST',
                { keys: unread.slice(0, 150).map((x) => x.key) },
                'Read status updated',
              )
            }
          >
            Mark all read
          </Btn>
        </div>
        {d.notifications.map((n) => (
          <button
            className={'lNotice ' + (!n.read ? 'unread' : '')}
            key={n.key}
            onClick={async () => {
              if (!n.read) await save('/notifications/read', 'POST', { keys: [n.key] });
              go(n.page, n.project || '');
            }}
          >
            <BellRing size={18} />
            <span>
              <b>{n.title}</b>
              <small>{n.body}</small>
            </span>
            <ChevronRight size={18} />
          </button>
        ))}
        {!d.notifications.length && (
          <p>No reminders due. Your next check-in is on {when(d.week.due, true)}.</p>
        )}
      </section>
    </>
  );
}
