import React, { useState, useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronRight,
  CheckCircle2,
  RefreshCw,
  XCircle,
  ClipboardCheck,
  CalendarDays,
  Plus,
  Sparkles,
  Trash2,
  Clock3,
  BookMarked,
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
} from './common';
import { Coach } from './Guidance';

export function Assessments() {
  const { d, go } = useWork();
  const [filter, setFilter] = useState('All courses'),
    [ai, setAi] = useState(false);
  const tracks = Object.keys(d.courses).filter(
    (t) =>
      filter === 'All courses' ||
      (filter === 'My roadmap' ? d.paths[d.goal].tracks.includes(t) : !recent(d, t)),
  );
  return (
    <>
      <Heading
        title="Assessments"
        text="Every set has 5 multiple-choice questions and 5 typed short answers. Each answer is worth 1 mark."
      />
      <div className="lFilters">
        <div className="lSegment">
          {['All courses', 'My roadmap', 'Not attempted'].map((t) => (
            <button key={t} aria-pressed={filter === t} onClick={() => setFilter(t)}>
              {t}
            </button>
          ))}
        </div>
        {d.ai && (
          <label className="lOpt">
            <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} />
            <Sparkles size={16} /> AI question sets
          </label>
        )}
      </div>
      <div className="lGrid">
        {tracks.map((t) => {
          const last = recent(d, t);
          return (
            <section key={t} className="lCard courseBox">
              <div className="lRow">
                <Tile track={t} />
                {last ? (
                  <span className="lTag">Latest {last.score}%</span>
                ) : (
                  d.paths[d.goal].tracks.includes(t) && <span className="lTag">On your path</span>
                )}
              </div>
              <h2>{t}</h2>
              <p>{d.courses[t].topics.join(' · ')}</p>
              <div className="lRow">
                <small>10 questions</small>
                <Btn kind="link" onClick={() => go('quiz', (ai ? 'ai:' : '') + t)}>
                  {last ? 'Try again' : 'Start test'} <ArrowRight size={16} />
                </Btn>
              </div>
            </section>
          );
        })}
      </div>
      {!tracks.length && (
        <section className="lCard">
          You have attempted every course. Use All courses to practise again.
        </section>
      )}
      <section className="lCard">
        <h2>Test history</h2>
        <Past list={d.history} />
      </section>
    </>
  );
}
export function Weekly() {
  const { d, save, go, busy } = useWork();
  const { week } = d;
  const [track, setTrack] = useState(week.tracks[0] || d.paths[d.goal].tracks[0]),
    [topic, setTopic] = useState('');
  const [selected, setSelected] = useState(week.tracks);
  const [ai, setAi] = useState(false);
  const due = d.today >= week.due;
  async function log() {
    const ok = await save('/study', 'POST', { track, topic }, 'Study entry saved');
    if (ok) setSelected(unique([...selected, track]));
  }
  async function remove(note) {
    const ok = await save('/study/' + note._id, 'DELETE', {}, 'Entry removed');
    if (
      ok &&
      week.notes.filter((n) => n.track === note.track).length === 1 &&
      !d.history.some(
        (h) => !h.weekly && course(h) === note.track && Date.now() - Date.parse(h.createdAt) < 604800000,
      )
    )
      setSelected(selected.filter((t) => t !== note.track));
  }
  return (
    <>
      <Heading title="Weekly check-in" text="Revise what you studied over the last seven days." />
      <div className="lCols weeklyCols">
        <section className="lCard">
          <div className="lRow">
            <h2>Quick revision</h2>
            <span className="lTag">{due ? 'Due now' : 'Due ' + when(week.due)}</span>
          </div>
          <p>
            5 MCQs and 5 short answers. Your recent practice, study log and completed roadmap steps
            preselect courses. Adjust the mix before you start.
          </p>
          <div className="lChips">
            {Object.keys(d.courses).map((t) => (
              <button
                key={t}
                aria-pressed={selected.includes(t)}
                onClick={() =>
                  setSelected(selected.includes(t) ? selected.filter((x) => x !== t) : [...selected, t])
                }
              >
                {selected.includes(t) && <Check size={14} />}
                {t}
              </button>
            ))}
          </div>
          <small>
            {selected.length
              ? selected.length + ' selected · 10 questions in total'
              : 'Select at least one course or add a study entry.'}
          </small>
          {d.ai && (
            <label className="lOpt">
              <input type="checkbox" checked={ai} onChange={(e) => setAi(e.target.checked)} />
              <Sparkles size={16} /> AI question set
            </label>
          )}
          <Btn
            kind="full"
            disabled={!selected.length || busy}
            onClick={() => go('quiz', (ai ? 'ai:' : '') + 'week:' + selected.join('|'))}
          >
            Start weekly test <ArrowRight size={16} />
          </Btn>
          <small>
            {week.last ? 'Last weekly test on ' + when(week.last, true) + '. ' : ''}Only a weekly test
            resets your reminder.
          </small>
        </section>
        <section className="lCard">
          <h2>
            <BookMarked size={18} /> What did you study?
          </h2>
          <p>Log a course or a specific topic to prioritise it in revision.</p>
          <div className="lForm">
            <label>
              Course
              <select
                value={track}
                onChange={(e) => {
                  setTrack(e.target.value);
                  setTopic('');
                }}
              >
                {Object.keys(d.courses).map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <label>
              Topic
              <select value={topic} onChange={(e) => setTopic(e.target.value)}>
                <option value="">Whole course</option>
                {d.courses[track].topics.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <Btn icon={Plus} kind="line" onClick={log} disabled={busy}>
              Log study
            </Btn>
          </div>
          <div className="lLog">
            {week.notes.map((n) => (
              <div className="lRow" key={n._id}>
                <span>
                  <b>{n.track}</b>
                  <small>
                    {n.topic || 'Whole course'} · {when(n.at)}
                  </small>
                </span>
                <Btn
                  kind="icon"
                  icon={Trash2}
                  aria-label="Remove entry"
                  disabled={busy}
                  onClick={() => remove(n)}
                />
              </div>
            ))}
          </div>
        </section>
      </div>
      <section className="lCard">
        <h2>Weekly test history</h2>
        <Past list={d.history.filter((t) => t.weekly)} />
      </section>
    </>
  );
}

export function Quiz() {
  const { d, req, go, refresh, arg, report, clearError } = useWork();
  const [quiz, setQuiz] = useState(null),
    [answers, setAnswers] = useState({}),
    [index, setIndex] = useState(0),
    [busy, setBusy] = useState(false),
    [retry, setRetry] = useState(0),
    [problem, setProblem] = useState('');
  const ai = arg.startsWith('ai:'),
    name = arg.replace(/^ai:/, ''),
    weekly = name.startsWith('week:');
  const back = weekly ? 'weekly' : 'assessments';
  const done = Object.values(answers).filter((v) => String(v).trim()).length;
  useEffect(() => {
    let valid = true;
    setQuiz(null);
    setIndex(0);
    setAnswers({});
    setProblem('');
    clearError();
    req('/quizzes', {
      method: 'POST',
      body: {
        weekly,
        track: weekly ? undefined : name,
        tracks: weekly ? name.slice(5).split('|') : undefined,
        generate: ai,
      },
    })
      .then((q) => {
        if (valid) setQuiz(q);
      })
      .catch((e) => {
        if (valid) setProblem(e.message);
      });
    return () => {
      valid = false;
    };
  }, [retry, arg]);
  useEffect(() => {
    function before(e) {
      if (done && !busy) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    window.addEventListener('beforeunload', before);
    return () => window.removeEventListener('beforeunload', before);
  }, [done, busy]);
  const discard = () => !done || confirm('Discard your current answers?');
  async function submit() {
    setBusy(true);
    clearError();
    try {
      const result = await req('/assessments', {
        method: 'POST',
        body: { quizId: quiz.id, answers: quiz.questions.map((_, i) => answers[i]) },
      });
      go('result', result._id, true);
      refresh().catch(report);
    } catch (e) {
      setBusy(false);
      report(e);
    }
  }
  if (!quiz)
    return (
      <section className="lCard">
        <p>{problem || (ai ? 'Preparing your AI question set…' : 'Preparing a new set…')}</p>
        {problem && (
          <Btn kind="line" onClick={() => go(back)}>
            Back to practice
          </Btn>
        )}
      </section>
    );
  const q = quiz.questions[index];
  const choose = (value) => setAnswers((old) => ({ ...old, [index]: value }));
  return (
    <>
      <Heading
        title={weekly ? 'Weekly revision' : name + ' assessment'}
        text={
          quiz.source === 'gemini'
            ? 'Gemini question set · Verify unexpected results with the course material.'
            : 'Rotating question bank · Refreshing starts a fresh set.'
        }
      >
        <Btn
          kind="line"
          icon={RefreshCw}
          disabled={busy}
          onClick={() => {
            if (discard()) setRetry((n) => n + 1);
          }}
        >
          New set
        </Btn>
      </Heading>
      {quiz.message && <p className="lAlert">{quiz.message}</p>}
      <div className="testLayout">
        <section className="lCard testQ">
          <div className="lRow">
            <span className="lTag">{q.kind === 'mcq' ? 'Multiple choice' : 'Short answer'}</span>
            <small>{index + 1} of 10 · 1 mark</small>
          </div>
          <div className="lOver">
            {q.track} / {q.topic}
          </div>
          <h2>{q.q}</h2>
          {q.kind === 'mcq' ? (
            <div className="lOptions">
              {q.options.map((op, i) => (
                <button
                  key={op}
                  aria-pressed={answers[index] === i}
                  disabled={busy}
                  onClick={() => choose(i)}
                >
                  <span>{'ABCD'[i]}</span>
                  {op}
                  {answers[index] === i && <Check size={18} />}
                </button>
              ))}
            </div>
          ) : (
            <label className="lWrite">
              Your answer
              <input
                key={index}
                disabled={busy}
                value={answers[index] ?? ''}
                onChange={(e) => choose(e.target.value)}
                autoComplete="off"
                maxLength={180}
                placeholder="Type your answer here"
              />
              <small>
                Enter just the term, command or value. Matching ignores case and common formatting.
              </small>
            </label>
          )}
          <div className="lRow lFoot">
            <Btn
              kind="line"
              icon={ArrowLeft}
              onClick={() => setIndex(index - 1)}
              disabled={busy || index === 0}
            >
              Back
            </Btn>
            {index < 9 ? (
              <Btn disabled={busy} onClick={() => setIndex(index + 1)}>
                Next question <ArrowRight size={16} />
              </Btn>
            ) : (
              <Btn disabled={busy || done !== 10} onClick={submit}>
                {busy ? 'Saving…' : 'Submit test'}
              </Btn>
            )}
          </div>
        </section>
        <section className="lCard quizNav">
          <h2>Your progress</h2>
          <p>{done} of 10 answered</p>
          <Meter n={done * 10} />
          <div className="lNumbers">
            {quiz.questions.map((_, i) => (
              <button
                key={i}
                className={i === index ? 'current' : String(answers[i] ?? '').trim() ? 'filled' : ''}
                onClick={() => setIndex(i)}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <small>
            1–5 · MCQs
            <br />
            6–10 · Short answers
          </small>
          {done === 10 && index !== 9 && (
            <Btn kind="full" disabled={busy} onClick={submit}>
              Submit test
            </Btn>
          )}
          <Btn
            kind="link"
            disabled={busy}
            onClick={() => {
              if (discard()) go(back);
            }}
          >
            Leave test
          </Btn>
        </section>
      </div>
    </>
  );
}

export function Result() {
  const { d, req, arg, go } = useWork();
  const [t, set] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    req('/assessments/' + encodeURIComponent(arg))
      .then(set)
      .catch((e) => setError(e.message));
  }, [arg]);
  if (!t) return <div className="lCard">{error || 'Loading your results…'}</div>;
  const tracks = unique(t.review?.length ? t.review.map((x) => x.track) : [course(t)]);
  const missed = unique((t.review || []).filter((x) => !x.correct).map((x) => x.track));
  return (
    <>
      <Heading
        title={course(t) + ' review'}
        text={
          when(t.createdAt, true) +
          ' · ' +
          (t.source === 'gemini' ? 'AI question set' : t.source ? 'Practice set' : 'Earlier assessment')
        }
      >
        <Btn onClick={() => go('quiz', t.weekly ? 'week:' + tracks.join('|') : course(t))} icon={RefreshCw}>
          Take a new set
        </Btn>
      </Heading>
      <section className="lCard resultHero">
        <div className="scoreRing" style={{ '--value': percent(t) + '%' }}>
          <strong>{percent(t)}%</strong>
        </div>
        <div>
          <h2>
            {t.score} of {t.total} correct
          </h2>
          <p>
            {percent(t) >= 80
              ? 'Strong result on this set. Try applying it in a project.'
              : percent(t) >= 60
                ? 'Good start. Review the missed concepts before your next set.'
                : 'Revisit the fundamentals below and try a new set.'}
          </p>
          {t.mcq != null && (
            <div className="lInline">
              <span className="lTag">MCQ {t.mcq}/5</span>
              <span className="lTag">Short answers {t.short}/5</span>
            </div>
          )}
        </div>
      </section>
      <Coach attempt={t} />
      <section className="lCard">
        <h2>Study next</h2>
        <Resources tracks={missed.length ? missed : tracks} />
      </section>
      <section className="lCard">
        <h2>Question review</h2>
        {t.review?.length
          ? t.review.map((x, i) => (
              <details key={i} open={!x.correct} className="reviewLine">
                <summary>
                  {x.correct ? <CheckCircle2 size={18} /> : <XCircle className="red" size={18} />}
                  <span>
                    {i + 1}. {x.q}
                  </span>
                  <ChevronRight size={15} />
                </summary>
                <div>
                  <small>
                    {x.track} / {x.topic}
                  </small>
                  <p>
                    Your answer — <b>{x.supplied}</b>
                  </p>
                  {!x.correct && (
                    <p>
                      Correct answer — <b>{x.answer}</b>
                    </p>
                  )}
                  {x.why && <p>{x.why}</p>}
                </div>
              </details>
            ))
          : t.breakdown.map((b, i) => (
              <div className="lRow lSimple" key={i}>
                {b.topic}
                <b>
                  {b.correct}/{b.total}
                </b>
              </div>
            ))}
      </section>
    </>
  );
}
