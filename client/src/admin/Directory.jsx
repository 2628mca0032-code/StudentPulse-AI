import React, { useState, useEffect } from 'react';
import {
  Search,
  Download,
  ArrowRight,
  Eye,
  SquarePen,
  Trash2,
  RotateCcw,
  ChevronRight,
  X,
} from 'lucide-react';
import {
  date,
  count,
  pct,
  Status,
  Identity,
  IconBtn,
  Pager,
  Loading,
  Empty,
  useLoad,
  params,
} from './shared';

function StudentRows({ items, trash, open, home }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Student</th>
          <th>Career goal</th>
          {!home && !trash && <th>Joined</th>}
          <th>Assessments</th>
          <th>Projects</th>
          <th>{trash ? 'Deleted on' : 'Status'}</th>
          <th>Actions</th>
        </tr>
      </thead>
      <tbody>
        {items.map((s) => (
          <tr key={s._id}>
            <td>
              <Identity person={s} onClick={trash ? null : () => open('view', s)} />
            </td>
            <td data-col="Career goal">{s.goal || 'Not selected'}</td>
            {!home && !trash && <td data-col="Joined">{date(s.createdAt)}</td>}
            <td data-col="Assessments">{count(s.attempts)}</td>
            <td data-col="Projects">{count(s.projects)}</td>
            <td data-col={trash ? 'Deleted on' : 'Status'}>
              {trash ? date(s.deletedAt) : <Status person={s} />}
            </td>
            <td>
              <div className="rowBtns">
                {trash ? (
                  <>
                    <button className="textBtn" disabled={s.purging} onClick={() => open('restore', s)}>
                      <RotateCcw size={15} /> Restore
                    </button>
                    <IconBtn
                      icon={Trash2}
                      label={'Permanently delete ' + s.name}
                      className="ic danger"
                      onClick={() => open('permanent', s)}
                    />
                  </>
                ) : (
                  <>
                    <IconBtn icon={Eye} label={'View ' + s.name} onClick={() => open('view', s)} />
                    <IconBtn icon={SquarePen} label={'Edit ' + s.name} onClick={() => open('edit', s)} />
                    <IconBtn
                      className="ic danger"
                      icon={Trash2}
                      label={'Delete ' + s.name}
                      onClick={() => open('delete', s)}
                    />
                  </>
                )}
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Records({ items, quiz, open }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Student</th>
          <th>{quiz ? 'Assessment' : 'Project'}</th>
          {quiz && <th>Score</th>}
          <th>{quiz ? 'Result' : 'Status'}</th>
          <th>{quiz ? 'Submitted' : 'Created'}</th>
          <th>Details</th>
        </tr>
      </thead>
      <tbody>
        {items.map((record) => {
          const owner = record.owner;
          const view = () => open('view', owner, quiz ? 'Assessments' : 'Projects');
          return (
            <tr key={record._id}>
              <td>
                <Identity person={owner} onClick={view} />
              </td>
              <td data-col={quiz ? 'Assessment' : 'Project'}>
                <b>{quiz ? record.category || record.topic : record.title}</b>
              </td>
              {quiz && (
                <td data-col="Score">
                  {record.score} / {record.total}
                </td>
              )}
              <td data-col={quiz ? 'Result' : 'Status'}>
                {quiz ? (
                  <strong>
                    {pct(record.total ? Math.round((100 * record.score) / record.total) : null)}
                  </strong>
                ) : (
                  <span
                    className={
                      'pill ' +
                      (record.status === 'Completed'
                        ? 'green'
                        : record.status === 'Planned'
                          ? 'grey'
                          : 'blue')
                    }
                  >
                    {record.status}
                  </span>
                )}
              </td>
              <td data-col="Date">{date(record.createdAt)}</td>
              <td>
                <button className="textBtn" onClick={() => open(quiz ? 'attempt' : 'project', record)}>
                  View <ChevronRight size={14} />
                </button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
function Log({ items }) {
  return (
    <table>
      <thead>
        <tr>
          <th>Student</th>
          <th>Action</th>
          <th>Administrator</th>
          <th>When</th>
        </tr>
      </thead>
      <tbody>
        {items.map((r) => (
          <tr key={r._id}>
            <td>{r.target ? <Identity person={r.target} /> : <b>Deleted student</b>}</td>
            <td data-col="Action">
              {r.action}
              {!!r.fields?.length && <small>{r.fields.join(', ')}</small>}
            </td>
            <td data-col="Administrator">{r.actor?.name || 'Former administrator'}</td>
            <td data-col="When">{date(r.createdAt, true)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Directory({ page, req, stats, version, open, go }) {
  const [filter, setFilter] = useState({ q: '', status: '', goal: '', page: 1, sort: '' });
  const [text, setText] = useState(''),
    [exporting, setExporting] = useState(false),
    [exportError, setExportError] = useState('');
  const home = page === 'dashboard',
    students = page === 'students',
    trash = page === 'trash',
    log = page === 'activity',
    quiz = page === 'assessments',
    project = page === 'projects';
  const route = home || trash ? 'students' : page;
  const update = (changes) => setFilter((old) => ({ ...old, ...changes, page: 1 }));
  const filters = params({ ...filter, limit: home ? 5 : 10, trash: trash ? '1' : '' });
  const { data, error } = useLoad(req, route + '?' + filters, version);
  useEffect(() => {
    if (text === filter.q) return;
    const t = setTimeout(() => update({ q: text }), 220);
    return () => clearTimeout(t);
  }, [text, filter.q]);
  useEffect(() => {
    if (data && data.page > 1 && !data.items.length)
      setFilter((old) => ({ ...old, page: Math.max(1, Math.ceil(data.total / data.limit)) }));
  }, [data]);
  async function download() {
    setExporting(true);
    setExportError('');
    try {
      const blob = await req('/admin/export?' + params({ ...filter, q: text }), { download: true });
      const url = URL.createObjectURL(blob),
        link = document.createElement('a');
      link.href = url;
      link.download = 'StudentPulse-students-' + new Date().toISOString().slice(0, 10) + '.csv';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (e) {
      setExportError(e.message);
    } finally {
      setExporting(false);
    }
  }
  const filtered = filter.q || filter.goal || filter.status;
  return (
    <section className="surface lists">
      {home ? (
        <div className="listTop">
          <h2>Recent students</h2>
          <button className="textBtn" onClick={() => go('students')}>
            View all students <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        !log && (
          <div className="toolbar">
            <label className="search">
              <Search size={17} />
              <input
                aria-label="Search"
                placeholder={
                  quiz
                    ? 'Search by student or assessment'
                    : project
                      ? 'Search by student or project'
                      : 'Search name, email or skill'
                }
                maxLength={100}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              {text && <IconBtn icon={X} label="Clear search" onClick={() => setText('')} />}
            </label>
            {students && (
              <select
                aria-label="Career goal"
                value={filter.goal}
                onChange={(e) => update({ goal: e.target.value })}
              >
                <option value="">All career goals</option>
                {stats.goals.map((g) => (
                  <option key={g}>{g}</option>
                ))}
                <option value="none">Not selected</option>
              </select>
            )}
            {(students || project) && (
              <select
                aria-label="Status"
                value={filter.status}
                onChange={(e) => update({ status: e.target.value })}
              >
                <option value="">All statuses</option>
                {students ? (
                  <>
                    <option value="active">Active</option>
                    <option value="suspended">Suspended</option>
                  </>
                ) : (
                  ['Planned', 'In Progress', 'Completed'].map((s) => <option key={s}>{s}</option>)
                )}
              </select>
            )}
            {students && (
              <>
                <select
                  aria-label="Sort students"
                  value={filter.sort}
                  onChange={(e) => update({ sort: e.target.value })}
                >
                  <option value="">Newest first</option>
                  <option value="name">Name A–Z</option>
                </select>
                <button className="btn" disabled={exporting} onClick={download}>
                  <Download size={16} />
                  {exporting ? 'Exporting…' : 'Export CSV'}
                </button>
              </>
            )}
          </div>
        )
      )}
      {exportError && (
        <div className="error" role="alert">
          {exportError}
        </div>
      )}
      {!data ? (
        <Loading error={error} />
      ) : !data.items.length ? (
        <Empty
          text={
            filtered
              ? 'No matches. Try a different search or filter.'
              : trash
                ? 'Trash is empty.'
                : log
                  ? 'No changes recorded yet.'
                  : quiz
                    ? 'No assessment attempts yet.'
                    : project
                      ? 'No projects yet.'
                      : 'No students yet. Add a student to get started.'
          }
        />
      ) : (
        <>
          <div className="tableWrap">
            {log ? (
              <Log items={data.items} />
            ) : quiz || project ? (
              <Records items={data.items} quiz={quiz} open={open} />
            ) : (
              <StudentRows items={data.items} trash={trash} open={open} home={home} />
            )}
          </div>
          {!home && <Pager data={data} onChange={(p) => setFilter({ ...filter, page: p })} />}
        </>
      )}
    </section>
  );
}
