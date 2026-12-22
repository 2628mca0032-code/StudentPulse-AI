import React, { useEffect, useState } from 'react';
import {
  Check,
  ArrowRight,
  ArrowLeftRight,
  BookOpen,
  Sparkles,
  ChevronDown,
  CheckCircle2,
  GitBranch,
  Clock3,
  ArrowUpRight,
  Target,
  Lightbulb,
  RefreshCw,
  CalendarDays,
  FolderPlus,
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
  Resources,
  course,
  Exercise,
} from './common';

function localAdvice(d, test) {
  const history = d.analysis.tracks;
  const strong = test
    ? test.breakdown.filter((b) => b.correct === b.total && b.total > 0).map((b) => b.topic)
    : history.filter((t) => t.score >= 80).map((t) => t.track);
  const missed = test
    ? test.breakdown.filter((b) => b.correct < b.total).map((b) => b.topic)
    : history.flatMap((t) => t.gaps);
  const weakest = history.slice().sort((a, b) => a.score - b.score)[0];
  const area = test
    ? test.review?.find((x) => !x.correct)?.track || test.review?.[0]?.track || course(test)
    : weakest?.track || d.analysis.pending[0] || d.paths[d.goal].tracks[0];
  const t = d.courses[area] || d.courses[d.paths[d.goal].tracks[0]];
  const problem = unique(missed).slice(0, 3).join(', ');
  const prior =
    test &&
    d.history.find(
      (x) => course(x) === course(test) && Date.parse(x.createdAt) < Date.parse(test.createdAt),
    );
  const trend = prior ? ' Your previous result in this category was ' + percent(prior) + '%.' : '';
  const format =
    test?.short == null
      ? ''
      : test.mcq > test.short
        ? ' Your typed recall score was lower than your multiple-choice score. Practise without options.'
        : test.short > test.mcq
          ? ' Your typed recall was stronger. Compare similar options carefully.'
          : ' Your two question formats scored equally.';
  return {
    summary: test
      ? 'You answered ' + test.score + ' of ' + test.total + ' correctly.' + trend + format
      : history.length
        ? 'You have tried ' +
          history.length +
          ' courses. Your latest scores cover ' +
          d.analysis.coverage +
          '% of the courses on your ' +
          d.goal +
          ' path.'
        : 'Start with a short test in ' + t.name + ' to get a baseline.',
    strength: strong.length
      ? 'You scored well in ' +
        unique(strong).slice(0, 3).join(', ') +
        '. Try using one of these skills in a small project.'
      : 'There is not enough consistent evidence yet to highlight a strength.',
    gap: problem
      ? 'Revisit ' + problem + '. Write one example and one counterexample for each.'
      : test
        ? 'Try the same concepts in a new context to check retention.'
        : d.analysis.pending.length
          ? 'Still untested on your path — ' + d.analysis.pending.join(', ') + '.'
          : 'Apply your skills to a project and document a tradeoff.',
    actions: [
      'Review ' +
        (problem || t.name) +
        ' using the linked material. Close the page and write three facts from memory.',
      t.exercise,
      'Take a fresh ' + t.name + ' test. Aim for 8/10 and explain every correction.',
    ],
  };
}
function Panel({ data, compare = false }) {
  return (
    <>
      <p className="lSummary">{data.summary}</p>
      <div className="lPair notes">
        <div>
          <h3>{compare ? 'What carries over' : 'Strengths'}</h3>
          <p>{data.strength}</p>
        </div>
        <div>
          <h3>{compare ? 'What changes' : 'Practice focus'}</h3>
          <p>{data.gap}</p>
        </div>
      </div>
      <h3>{compare ? 'Try both before choosing' : 'Your seven-day plan'}</h3>
      <div className="lAdvice">
        {data.actions.map((item, i) => (
          <div key={i}>
            <b>{(compare ? ['Try', 'Measure', 'Decide'] : ['Days 1–2', 'Days 3–5', 'Days 6–7'])[i]}</b>
            <span>{item}</span>
          </div>
        ))}
      </div>
    </>
  );
}
export function Coach({ attempt }) {
  const { d, req } = useWork();
  const [ai, set] = useState(attempt?.feedback || null),
    [busy, wait] = useState(false);
  const guided = localAdvice(d, attempt);
  async function ask() {
    wait(true);
    try {
      set(await req('/ai/advice', { method: 'POST', body: { attempt: attempt?._id } }));
    } catch (e) {
      set({ reason: e.message });
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (attempt && d.ai && !attempt.feedback) ask();
  }, [attempt?._id]);
  const real = ai?.mode === 'gemini';
  return (
    <section className="lCard mentor">
      <div className="lRow">
        <h2>
          <Sparkles size={20} />
          {real ? 'Gemini feedback' : 'Learning review'}
        </h2>
        {busy ? (
          <span className="lTag">Analysing…</span>
        ) : d.ai && !real ? (
          <Btn kind="line" onClick={ask} icon={Sparkles}>
            {ai?.reason ? 'Retry AI' : 'AI analysis'}
          </Btn>
        ) : (
          <span className="lTag">{real ? 'AI analysis' : 'Score-based'}</span>
        )}
      </div>
      {ai?.reason && <p>{ai.reason} Showing the built-in review.</p>}
      <Panel data={real ? ai : guided} />
    </section>
  );
}
function Evidence() {
  const { d, go } = useWork();
  const tests = d.history
    .filter((t) => t.mcq != null && t.short != null)
    .slice(0, 8)
    .reverse();
  if (!tests.length) return null;
  const rate = (k) => Math.round((tests.reduce((s, t) => s + t[k], 0) * 100) / (tests.length * 5));
  const mcq = rate('mcq'),
    short = rate('short');
  return (
    <section className="lCard">
      <div className="lRow">
        <h2>Recognition vs recall</h2>
        <small>
          {tests.length} recent mixed {tests.length === 1 ? 'test' : 'tests'} · oldest first
        </small>
      </div>
      <div className="lPair evidence">
        <div>
          {[
            ['MCQ accuracy', mcq],
            ['Short-answer accuracy', short],
          ].map(([k, v]) => (
            <div key={k} className="skillBar">
              <div className="lRow">
                <b>{k}</b>
                <strong>{v}%</strong>
              </div>
              <Meter n={v} />
            </div>
          ))}
        </div>
        <div className="attemptBars">
          {tests.map((t, i) => (
            <button
              key={t._id}
              onClick={() => go('result', t._id)}
              title={course(t) + ' · ' + when(t.createdAt) + ' · ' + percent(t) + '%'}
              aria-label={'Review ' + course(t) + ' on ' + when(t.createdAt) + ' at ' + percent(t) + '%'}
            >
              <b>{percent(t)}%</b>
              <i style={{ height: 4 + percent(t) * 0.82 + 'px' }} />
              <small>{i + 1}</small>
            </button>
          ))}
        </div>
      </div>
      <p>
        {mcq - short >= 20
          ? 'You recognise more answers than you can recall. Close the options and type the term from memory.'
          : short - mcq >= 20
            ? 'Review the wrong options in your latest test and identify how each one differs.'
            : 'Practise both formats, then compare your next result with these scores.'}{' '}
        Select a bar to review a test.
      </p>
    </section>
  );
}
export function Analysis() {
  const { d, go } = useWork();
  const records = [...d.analysis.tracks].sort((a, b) => a.score - b.score);
  const weekly = d.history.find((t) => t.weekly);
  const target = unique([
    ...records.filter((t) => t.score < 80).map((t) => t.track),
    ...d.analysis.pending,
    ...records.map((t) => t.track),
  ]).slice(0, 3);
  return (
    <>
      <Heading
        title="Skill analysis"
        text="See your latest scores by course, what changed and where to practise next."
      >
        <Btn onClick={() => go('assessments')}>
          Take a test <ArrowRight size={15} />
        </Btn>
      </Heading>
      <div className="lCols">
        <section className="lCard">
          <h2>Course results</h2>
          {records.length ? (
            records.map((t) => (
              <div className="skillBar" key={t.track}>
                <div className="lRow">
                  <b>{t.track}</b>
                  <span>
                    {t.previous != null && <small>Previous {t.previous}%</small>}
                    <strong>{t.score}%</strong>
                  </span>
                </div>
                <Meter n={t.score} />
                <small>
                  {t.gaps.length ? 'Review ' + t.gaps.join(', ') : 'All topics correct in this set'}
                </small>
              </div>
            ))
          ) : (
            <p>No single-course results yet. Take a test to see your strengths and gaps.</p>
          )}
        </section>
        <section className="lCard">
          <h2>Roadmap coverage</h2>
          <h1 className="lMetric">{d.analysis.coverage}%</h1>
          <Meter n={d.analysis.coverage} />
          <p>Share of courses tested for {d.goal}. This measures practice coverage, not job readiness.</p>
          {d.analysis.pending.length > 0 && (
            <>
              <h3>Still to try</h3>
              <div className="lChips">
                {d.analysis.pending.map((t) => (
                  <button key={t} onClick={() => go('quiz', t)}>
                    {t}
                    <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
            </>
          )}
          {weekly && (
            <>
              <h3>Latest weekly revision</h3>
              <Past list={[weekly]} />
            </>
          )}
        </section>
      </div>
      <Evidence />
      <Coach />
      <section className="lCard">
        <h2>Recommended practice</h2>
        {target.map((t) => (
          <div className="focusBox" key={t}>
            <Exercise track={t} />
          </div>
        ))}
      </section>
      <section className="lCard">
        <h2>Review a test</h2>
        <Past list={d.history} />
      </section>
    </>
  );
}

export function Roadmap() {
  const { d, go, save, busy } = useWork();
  const path = d.paths[d.goal],
    steps = [...path.tracks, 'Capstone'];
  const done = (track) => d.milestones.includes(d.goal + '/' + track);
  const next = steps.find((t) => !done(t));
  const [expanded, setExpanded] = useState(next || steps[0]);
  const n = steps.filter(done).length;
  const hours = Number(localStorage.getItem('hours-' + d.profile.id) || 6);
  const [pace, setPace] = useState(hours);
  const left = steps.reduce((n, t) => n + (done(t) ? 0 : d.courses[t]?.hours || 12), 0);
  async function toggle(t) {
    const ok = await save(
      '/milestones',
      'POST',
      { track: t, done: !done(t) },
      done(t) ? 'Step reopened' : 'Milestone recorded',
    );
    if (ok && !done(t)) setExpanded(steps.find((s) => s !== t && !done(s)) || t);
  }
  return (
    <>
      <Heading
        title="Career roadmap"
        text="Study in sequence, build something at each step and mark it complete."
      />
      <div className="lCard pathLead">
        <div className="lRow">
          <div>
            <div className="lOver">Your goal</div>
            <h2>{d.goal}</h2>
          </div>
          <Btn kind="line" onClick={() => go('compare', 'career')}>
            Compare paths <ArrowLeftRight size={16} />
          </Btn>
        </div>
        <p>{path.summary}</p>
        <Meter n={progress(n, steps.length)} />
        <div className="lRow">
          <b>
            {n} of {steps.length} complete
          </b>
          <label className="pace">
            {left ? '~' + Math.ceil(left / pace) + ' weeks left at' : 'Plan complete'}{' '}
            <select
              aria-label="Weekly study hours"
              value={pace}
              onChange={(e) => {
                setPace(+e.target.value);
                localStorage.setItem('hours-' + d.profile.id, e.target.value);
              }}
            >
              {[3, 6, 9, 12, 15].map((h) => (
                <option key={h} value={h}>
                  {h} h/week
                </option>
              ))}
            </select>
          </label>
        </div>
        <small>
          Study times are planning estimates for these exercises. Adjust the pace to match your week.
        </small>
      </div>
      <div className="roadSteps">
        {steps.map((t, i) => {
          const study = d.courses[t],
            test = recent(d, t);
          return (
            <section className={'lCard roadStep ' + (expanded === t ? 'isOpen' : '')} key={t}>
              <button
                className="stepHead"
                onClick={() => setExpanded(expanded === t ? '' : t)}
                aria-expanded={expanded === t}
              >
                <span className={'stepNo ' + (done(t) ? 'isDone' : '')}>
                  {done(t) ? <Check size={17} /> : i + 1}
                </span>
                <span>
                  <b>{study ? t : 'Build your portfolio project'}</b>
                  <small>{study ? study.skills.join(' · ') : path.project}</small>
                </span>
                {next === t && <span className="lTag">Next step</span>}
                <small>{study?.hours || 12} h</small>
                <ChevronDown size={17} />
              </button>
              {expanded === t && (
                <div className="stepDetail">
                  {study ? (
                    <>
                      <p>{study.summary}</p>
                      <div className="lTip">
                        {test
                          ? 'Latest result ' +
                            test.score +
                            '%. ' +
                            (test.gaps.length
                              ? 'Review ' + test.gaps.join(', ') + '.'
                              : 'Try the practical exercise next.')
                          : 'Start with a baseline test, then work through the linked lesson.'}
                      </div>
                      <h3>Practical checkpoint</h3>
                      <Exercise track={t} />
                    </>
                  ) : (
                    <>
                      <p>{path.project}. Include a README, a working demo and test cases.</p>
                      <Btn icon={FolderPlus} onClick={() => go('projects', 'capstone')}>
                        Plan this project
                      </Btn>
                    </>
                  )}
                  <Btn kind="link" icon={CheckCircle2} onClick={() => toggle(t)} disabled={busy}>
                    {done(t) ? 'Mark incomplete' : 'Mark complete'}
                  </Btn>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

export function Compare() {
  const { arg, d, go, save, busy, req } = useWork();
  const [kind, change] = useState(arg === 'career' ? 'career' : 'course');
  const [left, setLeft] = useState(
    kind === 'career'
      ? d.goal
      : d.profile.currentCourse ||
          d.history.find((x) => !x.weekly && d.courses[x.category])?.category ||
          'Software Engineering',
  );
  const [right, setRight] = useState(
    kind === 'career'
      ? d.goal === 'Data Analyst'
        ? 'Backend Developer'
        : 'Data Analyst'
      : left === 'Data Analysis'
        ? 'Web Development'
        : 'Data Analysis',
  );
  const [ai, set] = useState(null),
    [loading, wait] = useState(false);
  const career = kind === 'career',
    catalog = career ? d.paths : d.courses;
  const menu = Object.keys(catalog);
  const a = catalog[left],
    b = catalog[right];
  const skills = (o) => (career ? o.tracks : o.skills);
  const overlap = skills(a).filter((x) => skills(b).includes(x)),
    extra = skills(b).filter((x) => !skills(a).includes(x));
  const tested = (o) =>
    career
      ? o.tracks.filter((x) => recent(d, x)).length + ' / ' + o.tracks.length + ' courses attempted'
      : recent(d, o.name)?.score != null
        ? recent(d, o.name).score + '% latest score'
        : 'No attempts';
  function switchKind(k) {
    if (k === kind) return;
    const one =
      k === 'career'
        ? d.goal
        : d.profile.currentCourse ||
          d.history.find((x) => !x.weekly && d.courses[x.category])?.category ||
          'Software Engineering';
    change(k);
    setLeft(one);
    setRight(
      k === 'career'
        ? one === 'Data Analyst'
          ? 'Backend Developer'
          : 'Data Analyst'
        : one === 'Data Analysis'
          ? 'Java'
          : 'Data Analysis',
    );
    set(null);
  }
  async function ask() {
    wait(true);
    try {
      set(await req('/ai/compare', { method: 'POST', body: { kind, left, right } }));
    } catch (e) {
      set({ reason: e.message });
    } finally {
      wait(false);
    }
  }
  const guided = {
    summary:
      'In ' +
      left +
      ', you will ' +
      a.summary[0].toLowerCase() +
      a.summary.slice(1) +
      ' In ' +
      right +
      ', you will ' +
      b.summary[0].toLowerCase() +
      b.summary.slice(1),
    strength: overlap.length
      ? 'Both include ' + overlap.join(', ') + '. Try using the same examples in both settings.'
      : 'The listed topics differ. Use a small project to compare what the day-to-day work feels like.',
    gap:
      (extra.length ? 'New material in ' + right + ' includes ' + extra.join(', ') + '. ' : '') +
      'Allow about ' +
      b.hours +
      ' hours for the suggested exercises.',
    actions: [
      'Spend 30 minutes on the first exercise for each option.',
      'Rate your interest, difficulty and desire to try another task from 1 to 5.',
      'Choose a one-week trial of the option you want to explore further. Check your results again after a fresh test.',
    ],
  };
  return (
    <>
      <Heading
        title="Compare courses"
        text="Explore a different subject or compare two career paths before changing your goal."
      />
      <div className="lFilters">
        <div className="lSegment">
          {['course', 'career'].map((k) => (
            <button disabled={loading} key={k} aria-pressed={kind === k} onClick={() => switchKind(k)}>
              {k === 'career' ? 'Career paths' : 'Courses'}
            </button>
          ))}
        </div>
        <div className="lInline">
          <Btn
            kind="line"
            icon={ArrowLeftRight}
            onClick={() => {
              setLeft(right);
              setRight(left);
              set(null);
            }}
            disabled={loading}
          >
            Swap
          </Btn>
          <Btn icon={Sparkles} onClick={ask} disabled={loading || !d.ai}>
            {loading ? 'Comparing…' : 'Compare with AI'}
          </Btn>
        </div>
      </div>
      <div className="lPair comparePair">
        {[a, b].map((o, i) => (
          <section key={i} className="lCard">
            <label>
              {i ? 'Compare with' : career ? 'Your career path' : 'Your course'}
              <select
                disabled={loading}
                value={o.name}
                onChange={(e) => {
                  set(null);
                  (i ? setRight : setLeft)(e.target.value);
                }}
              >
                {menu.map((t) => (
                  <option key={t} disabled={t === (i ? left : right)}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <p>{o.summary}</p>
            <div className="lCompareStats">
              <b>{o.hours} h estimate</b>
              <b>{tested(o)}</b>
            </div>
            <h3>{career ? 'Roadmap' : 'Core skills'}</h3>
            <div className="lChips">
              {skills(o).map((t) => (
                <span key={t} className={overlap.includes(t) ? 'shared' : ''}>
                  {t}
                </span>
              ))}
            </div>
            <h3>Sample project</h3>
            <p>{o.exercise || o.project}</p>
            <Resources tracks={career ? o.tracks.slice(0, 2) : [o.name]} />
            {career ? (
              <Btn
                kind="line"
                disabled={busy || loading}
                onClick={async () => {
                  if (
                    o.name === d.goal ||
                    (await save('/me', 'PATCH', { goal: o.name }, 'Career goal changed'))
                  )
                    go('roadmap');
                }}
              >
                {o.name === d.goal ? 'Open roadmap' : 'Set as my goal'} <ArrowRight size={16} />
              </Btn>
            ) : (
              <Btn kind="line" onClick={() => go('quiz', o.name)}>
                Try {o.name}
                <ArrowRight size={16} />
              </Btn>
            )}
          </section>
        ))}
      </div>
      <section className="lCard mentor">
        <h2>
          <ArrowLeftRight size={18} />
          {ai?.mode === 'gemini' ? 'Gemini comparison' : 'Side-by-side review'}
        </h2>
        {!d.ai && <small>Gemini is not configured. This comparison uses the course catalogue.</small>}
        {ai?.reason && <p>{ai.reason} The catalogue comparison is available below.</p>}
        <Panel compare data={ai?.mode === 'gemini' ? ai : guided} />
      </section>
    </>
  );
}
