import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {
  ArrowUpRight,
  Code2,
  GitBranch,
  Braces,
  Database,
  FileCode2,
  ChartColumn,
  Network,
  Server,
  Workflow,
  Bot,
  Check,
  X,
  ArrowRight,
  ChevronRight,
  BookOpen,
  ChevronDown,
} from 'lucide-react';
export const Context = createContext(null);
export const useWork = () => useContext(Context);
export const percent = (t) => Math.round((100 * t.score) / Math.max(1, t.total));
export const course = (t) => t.category || t.topic;
export const unique = (xs) => [...new Set(xs)];
export const when = (value, long = false) =>
  value
    ? new Date(value).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        ...(long && { year: 'numeric' }),
        timeZone: 'Asia/Kolkata',
      })
    : 'No date';
export const shift = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
export const progress = (n, t) => (t ? Math.round((n * 100) / t) : 0);
export const recent = (d, key) => d.analysis.tracks.find((t) => t.track === key);
export function Tile({ track, size = 21 }) {
  const icons = {
    Python: Braces,
    Java: FileCode2,
    SQL: Database,
    'Web Development': Code2,
    Backend: Server,
    Git: GitBranch,
    DSA: Network,
    'Data Analysis': ChartColumn,
    'Software Engineering': Workflow,
    'Machine Learning': Bot,
  };
  const Icon = icons[track] || BookOpen;
  return (
    <span className={'lTile lTone' + (Object.keys(icons).indexOf(track) % 5)}>
      <Icon size={size} />
    </span>
  );
}
export function Btn({ children, kind = '', icon: Icon, ...props }) {
  return (
    <button type="button" className={'lBtn ' + kind} {...props}>
      {Icon && <Icon size={17} />}
      {children}
    </button>
  );
}
export function Heading({ title, text, children }) {
  return (
    <div className="lHeading">
      <div>
        <h1>{title}</h1>
        {text && <p>{text}</p>}
      </div>
      {children}
    </div>
  );
}
export function Meter({ n }) {
  return (
    <div
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={n}
      className="lMeter"
    >
      <div style={{ width: n + '%' }} />
    </div>
  );
}
export function Resources({ tracks }) {
  const { d } = useWork();
  return (
    <div className="lLinks">
      {unique(tracks)
        .filter((t) => d.courses[t])
        .map((t) => (
          <div key={t}>
            <b>{t}</b>
            <span>
              {d.courses[t].links.map((x) => (
                <a key={x.url} target="_blank" rel="noopener noreferrer" href={x.url}>
                  {x.label}
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </span>
          </div>
        ))}
    </div>
  );
}
export function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="lModal"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-label={title}
    >
      <div className="lRow">
        <h2>{title}</h2>
        <Btn aria-label="Close" icon={X} kind="icon" onClick={close} />
      </div>
      {children}
    </dialog>
  );
}
export function Past({ list, limit = 5 }) {
  const { go } = useWork();
  const [n, setN] = useState(limit);
  if (!list.length)
    return <div className="lEmpty">Your scores will appear here after your first test.</div>;
  return (
    <>
      {list.slice(0, n).map((t) => (
        <button className="lPast" key={t._id} onClick={() => go('result', t._id)}>
          <Tile track={course(t)} size={18} />
          <span>
            <b>{course(t)}</b>
            <small>
              {when(t.createdAt, true)} · {t.total} questions
            </small>
          </span>
          <strong>
            {t.score}/{t.total}
          </strong>
          <ChevronRight size={17} />
        </button>
      ))}
      {n < list.length && (
        <Btn kind="link" onClick={() => setN(n + 10)}>
          More attempts <ChevronDown size={15} />
        </Btn>
      )}
    </>
  );
}
export function Exercise({ track }) {
  const { d, go } = useWork();
  return (
    <div className="lExercise">
      <p>{d.courses[track].exercise}</p>
      <Resources tracks={[track]} />
      <Btn kind="line" onClick={() => go('quiz', track)}>
        Practise {track} <ArrowRight size={15} />
      </Btn>
    </div>
  );
}
