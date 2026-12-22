import React, { useState } from 'react';
import { Users, ClipboardCheck, ChartNoAxesCombined, FolderKanban, ChevronDown } from 'lucide-react';
import { count, pct } from './shared';

const palette = ['#098674', '#7e70d5', '#eea342', '#478edd', '#c55092', '#52a5b4', '#a5b2b7'];
export function Indicators({ stats }) {
  const metrics = [
    [
      Users,
      'Total students',
      count(stats.students),
      count(stats.students - stats.suspended) + ' active accounts',
      'green',
    ],
    [
      ClipboardCheck,
      'Assessments',
      count(stats.assessments),
      count(stats.series.reduce((total, d) => d.assessments + total, 0)) +
        ' in the last ' +
        stats.series.length +
        ' days',
      'purple',
    ],
    [ChartNoAxesCombined, 'Average score', pct(stats.average), 'Across all attempts', 'orange'],
    [FolderKanban, 'Projects', count(stats.projects), count(stats.completed) + ' completed', 'blue'],
  ];
  return (
    <div className="kpis">
      {metrics.map(([Icon, label, num, sub, tone]) => (
        <div className="surface kpi" key={label}>
          <div>
            <span>{label}</span>
            <strong>{num}</strong>
            <small>{sub}</small>
          </div>
          <span className={'tile ' + tone}>
            <Icon size={21} />
          </span>
        </div>
      ))}
    </div>
  );
}

const shortDay = (s, days) =>
  new Date(s + 'T12:00Z').toLocaleDateString(
    'en-GB',
    days === 7
      ? { weekday: 'short', timeZone: 'UTC' }
      : { month: 'short', day: 'numeric', timeZone: 'UTC' },
  );
function Trend({ series }) {
  const [focus, setFocus] = useState(null);
  const n = series.length,
    step = Math.max(1, Math.ceil(Math.max(...series.flatMap((d) => [d.students, d.assessments])) / 4));
  const x = (i) => (100 * i) / (n - 1),
    y = (v) => 100 - (100 * v) / (4 * step);
  const selected = series[focus];
  const labels = new Set(
    Array.from({ length: n === 7 ? 7 : 6 }, (_, i) => Math.round(((n - 1) * i) / (n === 7 ? 6 : 5))),
  );
  return (
    <div className="trend">
      <div className="plot" onMouseLeave={() => setFocus(null)}>
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="gridline" style={{ bottom: i * 25 + '%' }}>
            <span>{count(i * step)}</span>
          </div>
        ))}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="Daily assessment attempts and student registrations"
        >
          {['assessments', 'students'].map((k, j) => {
            let curve = 'M 0 ' + y(series[0][k]);
            for (let i = 1; i < n; i++) {
              const mid = (x(i - 1) + x(i)) / 2;
              curve +=
                ' C ' + [mid, y(series[i - 1][k]), mid, y(series[i][k]), x(i), y(series[i][k])].join(' ');
            }
            return (
              <g key={k}>
                <defs>
                  <linearGradient id={k} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor={palette[j]} stopOpacity=".18" />
                    <stop offset="100%" stopColor={palette[j]} stopOpacity="0" />
                  </linearGradient>
                </defs>
                <path d={curve + ' L 100 100 L 0 100 Z'} fill={'url(#' + k + ')'} />
                <path
                  d={curve}
                  fill="none"
                  stroke={palette[j]}
                  strokeWidth="2.5"
                  vectorEffect="non-scaling-stroke"
                  strokeLinecap="round"
                />
              </g>
            );
          })}
        </svg>
        {series.map((d, i) => (
          <React.Fragment key={d.date}>
            {labels.has(i) && (
              <span className="xlabel" style={{ left: x(i) + '%' }}>
                {shortDay(d.date, n)}
              </span>
            )}
            {(n === 7 || focus === i) &&
              ['assessments', 'students'].map((k, j) => (
                <i
                  key={k}
                  className="point"
                  style={{ left: x(i) + '%', top: y(d[k]) + '%', borderColor: palette[j] }}
                />
              ))}
            <button
              className="zone"
              style={{ left: x(i) + '%', width: 100 / (n - 1) + '%' }}
              aria-label={d.date + ', ' + d.assessments + ' assessments, ' + d.students + ' new students'}
              onFocus={() => setFocus(i)}
              onBlur={() => setFocus(null)}
              onMouseEnter={() => setFocus(i)}
              onClick={() => setFocus(i)}
            />
          </React.Fragment>
        ))}
        {selected && (
          <div className="chartTip" style={{ left: 'clamp(65px,' + x(focus) + '%,calc(100% - 65px))' }}>
            <b>{dateLabel(selected.date)}</b>
            <span>{selected.assessments} assessments</span>
            <span>{selected.students} new students</span>
          </div>
        )}
      </div>
    </div>
  );
}
function dateLabel(s) {
  return new Date(s + 'T12:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}
export function Charts({ stats, days, setDays }) {
  let start = 0;
  const list = stats.distribution
    .map((item, i) => ({ ...item, color: palette[i] }))
    .filter((x, i) => x.count || i < 6);
  return (
    <div className="charts">
      <section className="surface chart">
        <div className="row">
          <h2>Learning activity</h2>
          <label className="period">
            <select
              aria-label="Activity period"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              {[7, 14, 30].map((n) => (
                <option key={n} value={n}>
                  Last {n} days
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        <div className="legend">
          <span>
            <i style={{ background: palette[0] }} />
            Assessments
          </span>
          <span>
            <i style={{ background: palette[1] }} />
            New students
          </span>
        </div>
        <Trend key={days} series={stats.series} />
      </section>
      <section className="surface chart goals">
        <div className="row">
          <h2>Career goals</h2>
        </div>
        <div className="distribution">
          <div className="ring">
            <svg viewBox="0 0 120 120" aria-label="Students by career goal" role="img">
              <circle cx="60" cy="60" r="49" fill="none" stroke="#eaf0ef" strokeWidth="13" />
              {list.map((item) => {
                if (!item.count) return null;
                const pct = (100 * item.count) / stats.students;
                const part = (
                  <circle
                    key={item.goal}
                    transform="rotate(-90 60 60)"
                    cx="60"
                    cy="60"
                    r="49"
                    pathLength="100"
                    stroke={item.color}
                    fill="none"
                    strokeWidth="13"
                    strokeDasharray={pct - (pct < 100 ? Math.min(0.65, pct / 5) : 0) + ' 100'}
                    strokeDashoffset={-start}
                  >
                    <title>{item.goal + ' · ' + item.count}</title>
                  </circle>
                );
                start += pct;
                return part;
              })}
            </svg>
            <div>
              <strong>{count(stats.students)}</strong>
              <small>Students</small>
            </div>
          </div>
          <div className="goalList">
            {list.map((item) => (
              <div key={item.goal}>
                <i style={{ background: item.color }} />
                <span>{item.goal}</span>
                <b>{count(item.count)}</b>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
