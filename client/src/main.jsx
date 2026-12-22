import './style.css';
import React, { useState, useEffect, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  Users,
  ClipboardCheck,
  FolderKanban,
  Eye,
  EyeOff,
  RefreshCw,
} from 'lucide-react';
import StudentWorkspace from './StudentWorkspace';
import Admin from './admin/Admin';
import './login.css';

const api = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '') + '/api';
const adminPath = () => /^\/admin(\/|$)/.test(location.pathname);

async function request(path, token, { method = 'GET', body, signal, download = false } = {}) {
  let response;
  try {
    response = await fetch(api + path, {
      method,
      signal,
      headers: {
        ...(token ? { Authorization: 'Bearer ' + token } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body && typeof body !== 'string' ? JSON.stringify(body) : body,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw Error('Cannot reach the server. Check the connection and try again.');
  }
  if (response.ok && download) return response.blob();
  const data = await response.json().catch(() => null);
  if (!response.ok || !data)
    throw Object.assign(Error(data?.error || 'Unexpected server response. Please try again.'), {
      status: response.status,
    });
  return data;
}

function SignIn({ onLogin, notice }) {
  const admin = adminPath();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState(notice),
    [waiting, setWaiting] = useState(false),
    [reveal, setReveal] = useState(false);
  async function submit(e) {
    e.preventDefault();
    setError('');
    setWaiting(true);
    const body = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const data = await request(register ? '/auth/register' : '/auth/login', '', {
        method: 'POST',
        body: { ...body, portal: admin ? 'admin' : 'default' },
      });
      onLogin(data);
    } catch (e) {
      setError(e.message);
      setWaiting(false);
    }
  }
  return (
    <div className={'auth-shell access ' + (admin ? 'staff' : '')}>
      <section className="auth-intro">
        <div className="logo">
          <GraduationCap size={31} /> StudentPulse <span>AI</span>
        </div>
        <div className="eyebrow">{admin ? 'ADMINISTRATION' : 'YOUR FUTURE, IN FOCUS'}</div>
        {admin ? (
          <>
            <h1>
              Student progress.
              <br />
              <em>One clear view.</em>
            </h1>
            <p>Manage student accounts, review assessment results and follow project progress.</p>
          </>
        ) : (
          <>
            <h1>
              Build the skills.
              <br />
              <em>Own your future.</em>
            </h1>
            <p>Assess your skills, track projects and plan your next career step.</p>
          </>
        )}
        <div className="intro-tags">
          <span>
            <Users size={15} />
            {admin ? 'Students' : 'Skills'}
          </span>
          <span>
            <ClipboardCheck size={15} />
            Assessments
          </span>
          <span>
            <FolderKanban size={15} />
            Projects
          </span>
        </div>
      </section>
      <form className="auth-card" onSubmit={submit}>
        {admin && (
          <div className="access-mark">
            <ShieldCheck size={27} />
          </div>
        )}
        <h2>{admin ? 'Admin sign in' : register ? 'Create your account' : 'Welcome back'}</h2>
        <p>
          {admin
            ? 'Use your administrator account to continue.'
            : register
              ? 'Register for a student account.'
              : 'Sign in to your StudentPulse AI account.'}
        </p>
        {register && (
          <label>
            Full name
            <input autoComplete="name" name="name" required maxLength={80} placeholder="Your name" />
          </label>
        )}
        <label>
          Email address
          <input required autoComplete="username" type="email" name="email" placeholder="you@example.com" />
        </label>
        <label>
          Password
          <div className="pw">
            <input
              name="password"
              autoComplete={register ? 'new-password' : 'current-password'}
              type={reveal ? 'text' : 'password'}
              required
              minLength={register ? 8 : 1}
              placeholder={register ? 'At least 8 characters' : 'Enter password'}
            />
            <button
              type="button"
              aria-label={reveal ? 'Hide password' : 'Show password'}
              onClick={() => setReveal(!reveal)}
            >
              {reveal ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </label>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="primary" disabled={waiting}>
          {waiting ? 'Please wait…' : admin ? 'Sign in as admin' : register ? 'Create account' : 'Sign in'}
          <ArrowRight size={17} />
        </button>
        {!admin && (
          <p className="switch">
            {register ? 'Already have an account?' : 'New here?'}{' '}
            <button
              type="button"
              onClick={() => {
                setRegister(!register);
                setError('');
                setReveal(false);
              }}
            >
              {register ? 'Sign in' : 'Create an account'}
            </button>
          </p>
        )}
        <a className="portal" href={admin ? '/' : '/admin'}>
          {admin ? <GraduationCap size={17} /> : <ShieldCheck size={17} />}
          {admin ? 'Student sign in' : 'Admin sign in'}
          <ArrowRight size={15} />
        </a>
      </form>
    </div>
  );
}

function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('token') || '');
  const [account, setAccount] = useState(null),
    [error, setError] = useState('');
  const [notice, setNotice] = useState(''),
    [retry, setRetry] = useState(0);
  const logout = useCallback((reason = '') => {
    sessionStorage.removeItem('token');
    setToken('');
    setAccount(null);
    setError('');
    setNotice(typeof reason === 'string' ? reason : '');
    history.replaceState(null, '', adminPath() ? '/admin' : '/');
  }, []);
  const req = useCallback(
    async (path, options = {}) => {
      try {
        return await request(path, token, options);
      } catch (e) {
        if ((e.status === 401 || e.status === 403) && sessionStorage.getItem('token') === token)
          logout(e.message);
        throw e;
      }
    },
    [token, logout],
  );
  useEffect(() => {
    if (!token) return;
    let current = true;
    setError('');
    req('/me')
      .then((user) => {
        if (!current) return;
        if (user.role === 'admin') {
          if (!adminPath()) history.replaceState(null, '', '/admin');
        } else if (adminPath()) {
          logout('Use an administrator account here. Students can sign in on the student page.');
          return;
        }
        setAccount(user);
      })
      .catch((e) => {
        if (current) setError(e.message);
      });
    return () => {
      current = false;
    };
  }, [token, retry, req, logout]);
  useEffect(() => {
    if (!account || account.role !== 'admin')
      document.title = (adminPath() ? 'Admin | ' : '') + 'StudentPulse AI';
  }, [account, token]);
  if (!token)
    return (
      <SignIn
        notice={notice}
        onLogin={(d) => {
          sessionStorage.setItem('token', d.token);
          setToken(d.token);
          setNotice('');
        }}
      />
    );
  if (!account)
    return (
      <div className="auth-loading" role="status">
        {error || 'Opening your workspace…'}
        {error && (
          <>
            <button className="primary" onClick={() => setRetry((r) => r + 1)}>
              <RefreshCw size={16} /> Retry
            </button>
            <button className="outline" onClick={logout}>
              Sign out
            </button>
          </>
        )}
      </div>
    );
  const Workspace = account.role === 'admin' ? Admin : StudentWorkspace;
  return <Workspace account={account} req={req} logout={logout} />;
}
createRoot(document.getElementById('root')).render(<App />);
