import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  BookOpenCheck,
  FolderKanban,
  History,
  Trash2,
  LogOut,
  RefreshCw,
  Plus,
  Menu,
  X,
  CheckCircle2,
  ShieldCheck,
  ChevronRight,
  CalendarDays,
  GraduationCap,
} from 'lucide-react';
import { Avatar, IconBtn, Loading, useLoad, count } from './shared';
import { Charts, Indicators } from './charts';
import Directory from './Directory';
import StudentDialog from './StudentDialog';
import './admin.css';

const pages = [
  ['dashboard', 'Dashboard', LayoutDashboard],
  ['students', 'Students', Users, 'Manage accounts, profiles and access.'],
  ['assessments', 'Assessments', BookOpenCheck, 'Review attempts and topic scores for each student.'],
  ['projects', 'Projects', FolderKanban, 'Follow student projects from planning to completion.'],
  ['activity', 'Activity log', History, 'Review changes made by administrators.'],
  ['trash', 'Trash', Trash2, 'Restore a student or permanently remove their account and records.'],
];
function readPage() {
  const slug = location.pathname.split('/')[2];
  return pages.find(([id]) => id === slug)?.[0] || 'dashboard';
}
function Logo() {
  return (
    <span className="adBrand">
      <span>
        <GraduationCap size={25} strokeWidth={2.1} />
      </span>
      StudentPulse<span>AI</span>
    </span>
  );
}
function Health({ req, stats }) {
  const [result, set] = useState(''),
    [loading, wait] = useState(false);
  async function check() {
    wait(true);
    set('');
    try {
      const r = await req('/admin/check-ai', { method: 'POST', body: {} });
      set(r.message);
    } catch (e) {
      set(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <section className="surface adHealth">
      <div>
        <h2>Gemini connection</h2>
        <p>
          {stats.aiConfigured
            ? 'Model · ' + stats.aiModel
            : 'Add GEMINI_API_KEY to server/.env and restart to enable AI.'}
        </p>
        <small role="status">
          {result ||
            (stats.aiConfigured
              ? 'Run a small test request without student data.'
              : 'Built-in tests and score reviews remain available.')}
        </small>
      </div>
      <button className="btn" disabled={loading || !stats.aiConfigured} onClick={check}>
        <RefreshCw size={15} />
        {loading ? 'Testing…' : 'Test Gemini'}
      </button>
    </section>
  );
}
export default function Admin({ account, req, logout }) {
  const [page, setPage] = useState(readPage),
    [menu, setMenu] = useState(false);
  const [version, setVersion] = useState(0),
    [days, setDays] = useState(7),
    [dialog, setDialog] = useState(null),
    [toast, setToast] = useState('');
  const { data: stats, error } = useLoad(req, 'stats?days=' + days, version, true);
  const [, title, , subtitle] = pages.find(([id]) => id === page);
  const home = page === 'dashboard';
  const refresh = () => setVersion((v) => v + 1);
  function go(id) {
    if (id === page) refresh();
    if (id !== page) history.pushState(null, '', id === 'dashboard' ? '/admin' : '/admin/' + id);
    setPage(id);
    setMenu(false);
    setDialog(null);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    const pop = () => {
      if (!location.pathname.startsWith('/admin')) {
        location.reload();
        return;
      }
      setPage(readPage());
      setMenu(false);
      setDialog(null);
    };
    const escape = (e) => {
      if (e.key === 'Escape') setMenu(false);
    };
    window.addEventListener('popstate', pop);
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('popstate', pop);
      window.removeEventListener('keydown', escape);
    };
  }, []);
  useEffect(() => {
    document.title = title + ' · StudentPulse AI Admin';
  }, [title]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast]);
  const open = (type, person = null, tab = 'Profile') => setDialog({ type, person, tab });
  return (
    <div className="ad">
      <div className="adMobile">
        <button onClick={() => go('dashboard')}>
          <Logo />
        </button>
        <IconBtn icon={Menu} label="Open navigation" onClick={() => setMenu(true)} />
      </div>
      {menu && <button className="adShade" onClick={() => setMenu(false)} aria-label="Close navigation" />}
      <nav aria-label="Administration" className={'adSide ' + (menu ? 'shown' : '')}>
        <button aria-label="StudentPulse AI dashboard" onClick={() => go('dashboard')}>
          <Logo />
        </button>
        <div className="adGroup">Workspace</div>
        {pages.map(([id, label, Icon], i) => (
          <React.Fragment key={id}>
            {i === 4 && <div className="adGroup">Management</div>}
            <button
              className="adLink"
              aria-current={id === page ? 'page' : undefined}
              onClick={() => go(id)}
            >
              <Icon size={19} />
              {label}
              {id === 'students' && stats && <span>{count(stats.students)}</span>}
              {id === 'trash' && stats?.trash > 0 && <span>{count(stats.trash)}</span>}
            </button>
          </React.Fragment>
        ))}
        <div className="adFoot">
          <div>
            <Avatar name={account.name} />
            <span title={account.email}>
              <b>{account.name}</b>
              <small>Administrator</small>
            </span>
          </div>
          <button className="adLink" onClick={() => logout()}>
            <LogOut size={18} />
            Sign out
          </button>
        </div>
      </nav>
      <main className="adMain">
        <div className="adContent">
          <div className="bar">
            <div>
              <ShieldCheck size={17} /> Admin console <ChevronRight size={14} />
              <b>{title}</b>
            </div>
            <div>
              <CalendarDays size={16} />
              {new Date().toLocaleDateString('en-GB', {
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
          </div>
          <div className="titlebar">
            <div>
              <h1>{home ? 'Overview' : title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            <div className="actions">
              <IconBtn icon={RefreshCw} label="Refresh data" onClick={refresh} />
              {(home || page === 'students') && (
                <button className="btn solid" onClick={() => open('add')} disabled={!stats}>
                  <Plus size={18} />
                  Add student
                </button>
              )}
            </div>
          </div>
          {!stats ? (
            <Loading error={error} />
          ) : (
            <>
              {home && (
                <>
                  <Indicators stats={stats} />
                  <Charts stats={stats} days={days} setDays={setDays} />
                </>
              )}
              <Directory
                key={page}
                page={page}
                req={req}
                stats={stats}
                version={version}
                open={open}
                go={go}
              />
              {home && <Health req={req} stats={stats} />}
            </>
          )}
        </div>
      </main>
      {dialog && stats && (
        <StudentDialog
          key={dialog.type}
          dialog={dialog}
          req={req}
          goals={stats.goals}
          close={() => setDialog(null)}
          open={open}
          done={(msg) => {
            setDialog(null);
            refresh();
            setToast(msg);
          }}
        />
      )}
      {toast && (
        <div className="adToast" role="status">
          <CheckCircle2 size={19} />
          {toast}
          <IconBtn label="Dismiss" icon={X} onClick={() => setToast('')} />
        </div>
      )}
    </div>
  );
}
