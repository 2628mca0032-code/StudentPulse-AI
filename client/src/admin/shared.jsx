import React, { useState, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Inbox, AlertCircle } from 'lucide-react';

export const count = (value) => Number(value || 0).toLocaleString('en-IN');
export const pct = (value) => (value == null ? '—' : value + '%');
export const date = (value, time = false) =>
  value
    ? new Date(value).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        ...(time ? { hour: '2-digit', minute: '2-digit' } : {}),
      })
    : '—';
export const params = (o) =>
  new URLSearchParams(Object.entries(o).filter(([, v]) => v !== '' && v != null)).toString();
export function useLoad(req, path, version = 0, retainWhileRefreshing = false) {
  const [state, setState] = useState({});
  const key = path + '|' + version;
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let active = true;
    req('/admin/' + path, { signal: controller.signal })
      .then((data) => {
        if (active) setState({ key, data });
      })
      .catch((e) => {
        if (active) setState({ key, error: e.message });
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [req, key, path]);
  return state.key === key ? state : retainWhileRefreshing ? { data: state.data } : {};
}
export function IconBtn({ label, icon: Icon, ...props }) {
  return (
    <button type="button" className="ic" aria-label={label} title={label} {...props}>
      <Icon size={17} strokeWidth={1.9} />
    </button>
  );
}
export function Loading({ error }) {
  return (
    <div className={'load ' + (error ? 'bad' : '')} role={error ? 'alert' : 'status'}>
      {error ? <AlertCircle size={20} /> : <i className="spin" />}
      {error || 'Loading…'}
    </div>
  );
}
export function Empty({ text }) {
  return (
    <div className="load">
      <Inbox size={22} />
      {text}
    </div>
  );
}
export function Avatar({ name }) {
  const words = (name || '?').trim().split(/\s+/);
  return (
    <span
      className={'av tone' + ((name || '').split('').reduce((v, x) => v + x.charCodeAt(0), 0) % 6)}
      aria-hidden
    >
      {(words[0][0] + (words.length > 1 ? words.at(-1)[0] : '')).toUpperCase()}
    </span>
  );
}
export function Identity({ person, onClick }) {
  const block = (
    <>
      <Avatar name={person.name} />
      <span>
        <b>{person.name}</b>
        <small>{person.email}</small>
      </span>
    </>
  );
  return onClick ? (
    <button className="who" title={person.email} onClick={onClick}>
      {block}
    </button>
  ) : (
    <div className="who">{block}</div>
  );
}
export function Status({ person }) {
  return (
    <span className={'pill ' + (person.suspended ? 'amber' : 'green')}>
      <i />
      {person.suspended ? 'Suspended' : 'Active'}
    </span>
  );
}
export function Pager({ data, onChange }) {
  const { page, limit, total } = data;
  if (!total) return null;
  return (
    <div className="pager">
      <span>
        {count((page - 1) * limit + 1)}–{count(Math.min(page * limit, total))} of {count(total)}
      </span>
      <div>
        <IconBtn
          icon={ChevronLeft}
          label="Previous page"
          disabled={page === 1}
          onClick={() => onChange(page - 1)}
        />
        <span>
          Page {page} of {Math.ceil(total / limit)}
        </span>
        <IconBtn
          icon={ChevronRight}
          label="Next page"
          disabled={page * limit >= total}
          onClick={() => onChange(page + 1)}
        />
      </div>
    </div>
  );
}
