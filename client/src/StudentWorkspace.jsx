import React, { useEffect, useState, useCallback } from 'react';
import {
  Layers,
  GraduationCap,
  LayoutDashboard,
  ClipboardCheck,
  BrainCircuit,
  FolderKanban,
  Signpost,
  CalendarCheck2,
  ArrowLeftRight,
  UserRound,
  LogOut,
  Menu,
  Bell,
  ChevronRight,
  X,
  RefreshCw,
  CalendarDays,
  CheckCircle2,
} from 'lucide-react';
import { Context, Btn, when } from './learn/common';
import { Home, Profile, Notifications, unsubscribe } from './learn/Overview';
import { Assessments, Quiz, Weekly, Result } from './learn/Practice';
import { Analysis, Compare, Roadmap } from './learn/Guidance';
import Projects from './learn/Projects';
import './learn/learn.css';
const nav = [
  ['overview', 'Overview', LayoutDashboard, Home],
  ['assessments', 'Assessments', ClipboardCheck, Assessments],
  ['weekly', 'Weekly check-in', CalendarCheck2, Weekly],
  ['analysis', 'Skill analysis', BrainCircuit, Analysis],
  ['roadmap', 'Career roadmap', Signpost, Roadmap],
  ['compare', 'Compare courses', ArrowLeftRight, Compare],
  ['projects', 'Projects', FolderKanban, Projects],
  ['profile', 'My profile', UserRound, Profile],
];
const routes = [
  ...nav,
  ['notifications', 'Notifications', Bell, Notifications],
  ['quiz', 'Practice test', ClipboardCheck, Quiz],
  ['result', 'Test review', ClipboardCheck, Result],
];
function read() {
  const [id, arg] = location.hash.slice(1).split('/');
  try {
    return [id || 'overview', decodeURIComponent(arg || '')];
  } catch {
    return ['overview', ''];
  }
}
export default function StudentWorkspace({ req, logout, account }) {
  const [route, setRoute] = useState(read);
  const [id, arg] = route;
  const [d, set] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [toast, setToast] = useState('');
  const [, title, , Page] = routes.find((x) => x[0] === id) || routes[0];
  const go = useCallback((page, detail = '', replace = false) => {
    const hash = '#' + page + (detail ? '/' + encodeURIComponent(detail) : '');
    history[replace ? 'replaceState' : 'pushState'](null, '', hash);
    setRoute([page, detail]);
    setError('');
    setMenu(false);
    window.scrollTo(0, 0);
  }, []);
  const refresh = useCallback(async () => {
    setError('');
    const data = await req('/workspace');
    set(data);
    return data;
  }, [req]);
  const report = (e) => setError(e.message || 'Could not load the workspace.');
  useEffect(() => {
    refresh().catch(report);
    const pop = () => {
      setRoute(read());
      setError('');
      setMenu(false);
    };
    window.addEventListener('popstate', pop);
    return () => window.removeEventListener('popstate', pop);
  }, [refresh]);
  useEffect(() => {
    const tick = async () => {
      try {
        const r = await req('/notifications');
        set((old) =>
          old ? { ...old, today: r.today, notifications: r.items, week: { ...old.week, due: r.due } } : old,
        );
      } catch {}
    };
    const timer = setInterval(tick, 60000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, [req]);
  useEffect(() => {
    document.title = title + ' · StudentPulse AI';
  }, [title]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  async function save(path, method, body, message) {
    if (busy) return false;
    setBusy(true);
    setError('');
    try {
      const value = await req(path, { method, body });
      await refresh();
      if (message) setToast(message);
      return value;
    } catch (e) {
      report(e);
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!d)
    return (
      <div className="auth-loading">
        {error || 'Preparing your learning plan…'}
        {error && (
          <>
            <button className="primary" onClick={() => refresh().catch(report)}>
              Retry
            </button>
            <button onClick={logout}>Sign out</button>
          </>
        )}
      </div>
    );
  const unread = d.notifications.filter((n) => !n.read).length;
  const short = d.profile.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
  const active = ['quiz', 'result'].includes(id) ? 'assessments' : id;
  const value = {
    d,
    req,
    go,
    refresh,
    report,
    busy,
    save,
    arg,
    toast: setToast,
    error,
    clearError: () => setError(''),
  };
  return (
    <Context.Provider value={value}>
      <div className="learn">
        {menu && <button className="lShade" onClick={() => setMenu(false)} aria-label="Close menu" />}
        <nav aria-label="Student workspace" className={'lNav ' + (menu ? 'show' : '')}>
          <button className="lBrand" onClick={() => go('overview')}>
            <span>
              <GraduationCap size={25} />
            </span>
            StudentPulse <em>AI</em>
          </button>
          {nav.map(([key, label, Icon], i) => (
            <React.Fragment key={key}>
              {[0, 4, 7].includes(i) && <small>{i === 0 ? 'Learn' : i === 4 ? 'Plan' : 'Account'}</small>}
              <button
                className="lMenu"
                aria-current={active === key ? 'page' : undefined}
                onClick={() => go(key)}
              >
                <Icon size={18} />
                {label}
                {key === 'weekly' && d.week.due <= d.today && <i />}
              </button>
            </React.Fragment>
          ))}
          <div className="lBottom">
            <button onClick={() => go('profile')} className="lUser">
              <span className="lAv">{short}</span>
              <span>
                <b>{d.profile.name}</b>
                <small>Student account</small>
              </span>
            </button>
            <Btn
              kind="icon"
              icon={LogOut}
              title="Sign out"
              aria-label="Sign out"
              onClick={async () => {
                try {
                  await unsubscribe(req);
                } catch {
                } finally {
                  logout();
                }
              }}
            />
          </div>
        </nav>
        <div className="lMain">
          <div className="lTop">
            <div>
              <Btn kind="icon hamburger" icon={Menu} aria-label="Open menu" onClick={() => setMenu(true)} />
              <span>Student workspace</span>
              <ChevronRight size={16} />
              <b>{title}</b>
            </div>
            <div>
              <span className="lDate">
                <CalendarDays size={16} />
                {when(d.today, true)}
              </span>
              <button className="lBell" aria-label="Notifications" onClick={() => go('notifications')}>
                <Bell size={19} />
                {unread > 0 && <i>{unread > 9 ? '9+' : unread}</i>}
              </button>
              <button onClick={() => go('profile')} className="lAv" aria-label="Open profile">
                {short}
              </button>
            </div>
          </div>
          <div className="lContent">
            {error && (
              <div className="lAlert" role="alert">
                {error}
                <Btn icon={X} kind="icon" aria-label="Dismiss error" onClick={value.clearError} />
              </div>
            )}
            <Page key={id + arg} />
          </div>
        </div>
        {toast && (
          <div className="lToast" role="status">
            <CheckCircle2 size={18} />
            {toast}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}
