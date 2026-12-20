import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import api, { errorMessage } from '../api';
import {
  formatDueDate,
  getDueState,
  PriorityBadge,
  relativeTime,
  StatusBadge,
} from '../components/ui';
import {
  getFocusSessions,
  getTaskChecklist,
  getTodayFocusStats,
  recordFocusSession,
  saveTaskChecklist,
} from '../utils/focusStorage';
import { rankTasksForToday } from '../utils/intelligenceEngine';

const TIMER_MODES = {
  FOCUS: { label: 'Focus', minutes: 25 },
  SHORT: { label: 'Short Break', minutes: 5 },
  LONG: { label: 'Long Break', minutes: 15 },
};

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function FocusMode() {
  const { taskId } = useParams();
  const navigate = useNavigate();

  const [tasks, setTasks] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(taskId ? Number(taskId) : null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [completing, setCompleting] = useState(false);

  // Timer state
  const [mode, setMode] = useState('FOCUS');
  const [secondsLeft, setSecondsLeft] = useState(TIMER_MODES.FOCUS.minutes * 60);
  const [running, setRunning] = useState(false);

  // Checklist & Sessions (persisted in localStorage)
  const [checklist, setChecklist] = useState([]);
  const [newItemText, setNewItemText] = useState('');
  const [sessions, setSessions] = useState(() => getFocusSessions());

  const loadTasks = useCallback(async () => {
    setError('');
    try {
      const pRes = await api.get('/projects');
      const projectList = pRes.data.projects || [];
      const all = (
        await Promise.all(
          projectList.map(async (p) => {
            try {
              const tRes = await api.get(`/projects/${p.id}/tasks`, {
                params: { limit: 100 },
              });
              return (tRes.data.tasks || []).map((t) => ({
                ...t,
                projectName: p.name,
              }));
            } catch {
              return [];
            }
          })
        )
      ).flat();

      const ranked = rankTasksForToday(all);
      setTasks(ranked);

      if (taskId) {
        setSelectedTaskId(Number(taskId));
      } else if (ranked.length > 0) {
        setSelectedTaskId((cur) => cur || ranked[0].id);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [taskId]);

  useEffect(() => {
    loadTasks();
  }, [loadTasks]);

  const activeTask = useMemo(
    () => tasks.find((t) => t.id === selectedTaskId) || null,
    [tasks, selectedTaskId]
  );

  // Sync checklist when active task changes
  useEffect(() => {
    if (activeTask) {
      setChecklist(getTaskChecklist(activeTask.id));
    } else {
      setChecklist([]);
    }
  }, [activeTask]);

  // Countdown tick
  useEffect(() => {
    if (!running) return undefined;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          setRunning(false);
          const updated = recordFocusSession({
            taskId: activeTask?.id || null,
            taskTitle: activeTask?.title || 'General Focus',
            durationMinutes: TIMER_MODES[mode].minutes,
            mode,
          });
          setSessions(updated);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [running, mode, activeTask]);

  function switchMode(nextMode) {
    setRunning(false);
    setMode(nextMode);
    setSecondsLeft(TIMER_MODES[nextMode].minutes * 60);
  }

  function resetTimer() {
    setRunning(false);
    setSecondsLeft(TIMER_MODES[mode].minutes * 60);
  }

  function handleSelectTask(idVal) {
    const num = Number(idVal);
    setSelectedTaskId(num);
    navigate(`/focus/${num}`, { replace: true });
  }

  function addChecklistItem(e) {
    e.preventDefault();
    if (!newItemText.trim() || !activeTask) return;
    const next = [
      ...checklist,
      { id: `${Date.now()}`, text: newItemText.trim(), done: false },
    ];
    setChecklist(next);
    saveTaskChecklist(activeTask.id, next);
    setNewItemText('');
  }

  function toggleChecklistItem(itemId) {
    if (!activeTask) return;
    const next = checklist.map((i) =>
      i.id === itemId ? { ...i, done: !i.done } : i
    );
    setChecklist(next);
    saveTaskChecklist(activeTask.id, next);
  }

  function removeChecklistItem(itemId) {
    if (!activeTask) return;
    const next = checklist.filter((i) => i.id !== itemId);
    setChecklist(next);
    saveTaskChecklist(activeTask.id, next);
  }

  async function markCompleted() {
    if (!activeTask) return;
    setError('');
    setCompleting(true);
    try {
      await api.patch(`/tasks/${activeTask.id}`, { status: 'DONE' });
      const remaining = tasks.filter((t) => t.id !== activeTask.id);
      setTasks(remaining);
      setRunning(false);
      if (remaining.length > 0) {
        handleSelectTask(remaining[0].id);
      } else {
        setSelectedTaskId(null);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCompleting(false);
    }
  }

  const focusStats = useMemo(() => getTodayFocusStats(sessions), [sessions]);
  const totalSeconds = TIMER_MODES[mode].minutes * 60;
  const pct = totalSeconds > 0 ? ((totalSeconds - secondsLeft) / totalSeconds) * 100 : 0;
  const ringRadius = 92;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc - (pct / 100) * ringCirc;

  const doneCheckCount = checklist.filter((c) => c.done).length;

  return (
    <div className="focus-page">
      <div className="page-header" style={{ marginBottom: '20px' }}>
        <div>
          <Link to="/intelligence" className="breadcrumb" style={{ marginBottom: '6px' }}>
            <ArrowLeft size={13} />
            <span>Back to Intelligence</span>
          </Link>
          <h1 className="page-title">Focus Mode</h1>
          <p className="page-subtitle">
            One active task at a time. Stay distraction-free and log your focus sessions.
          </p>
        </div>

        <div className="page-actions">
          {tasks.length > 0 && (
            <select
              className="select toolbar-select"
              style={{ minWidth: '240px', maxWidth: '340px' }}
              value={selectedTaskId || ''}
              onChange={(e) => handleSelectTask(e.target.value)}
              aria-label="Select focus task"
            >
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  TF-{t.id}: {t.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="focus-grid">
          <div className="surface-card" style={{ padding: '40px' }}>
            <div className="skeleton" style={{ height: 220, width: 220, borderRadius: '50%', margin: '0 auto' }} />
          </div>
          <div className="surface-card" style={{ padding: '28px' }}>
            <div className="skeleton" style={{ height: 26, width: '60%', marginBottom: 14 }} />
            <div className="skeleton" style={{ height: 90, width: '100%' }} />
          </div>
        </div>
      ) : (
        <div className="focus-grid">
          {/* LEFT: POMODORO TIMER */}
          <section className="surface-card focus-timer-card">
            <div className="focus-mode-switch" role="tablist" aria-label="Timer mode">
              {Object.entries(TIMER_MODES).map(([key, cfg]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={mode === key}
                  className={`focus-mode-btn ${mode === key ? 'active' : ''}`}
                  onClick={() => switchMode(key)}
                >
                  {cfg.label}
                </button>
              ))}
            </div>

            <div className="focus-ring-wrap">
              <svg width="220" height="220" viewBox="0 0 220 220">
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.06)"
                  strokeWidth="10"
                />
                <circle
                  cx="110"
                  cy="110"
                  r={ringRadius}
                  fill="none"
                  stroke={mode === 'FOCUS' ? '#7C6CF2' : '#43C59E'}
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCirc}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 110 110)"
                  style={{ transition: 'stroke-dashoffset 450ms linear' }}
                />
              </svg>
              <div className="focus-clock-center">
                <div className="focus-clock">{formatClock(secondsLeft)}</div>
                <div className="focus-clock-label">
                  {running ? 'Running' : secondsLeft === 0 ? 'Session complete' : 'Paused'}
                </div>
              </div>
            </div>

            <div className="focus-timer-controls">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={() => {
                  if (secondsLeft === 0) setSecondsLeft(totalSeconds);
                  setRunning((r) => !r);
                }}
              >
                {running ? <Pause size={17} /> : <Play size={17} />}
                <span>
                  {running ? 'Pause' : secondsLeft === totalSeconds || secondsLeft === 0 ? 'Start' : 'Resume'}
                </span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-lg"
                onClick={resetTimer}
                aria-label="Reset timer"
              >
                <RotateCcw size={16} />
                <span>Reset</span>
              </button>
            </div>

            <div className="focus-stats-row">
              <div className="focus-stat">
                <span className="focus-stat-val">{focusStats.sessionsToday}</span>
                <span className="focus-stat-lbl">Sessions today</span>
              </div>
              <div className="focus-stat">
                <span className="focus-stat-val">{focusStats.minutesToday}m</span>
                <span className="focus-stat-lbl">Focus time today</span>
              </div>
            </div>
          </section>

          {/* RIGHT: ACTIVE TASK & CHECKLIST */}
          <div className="intel-stack">
            {!activeTask ? (
              <div className="surface-card empty-state">
                <div className="empty-state-icon">
                  <CheckCircle2 size={22} />
                </div>
                <p className="empty-state-title">No active task selected</p>
                <p className="empty-state-desc">
                  All tasks are complete, or you can still use the Pomodoro timer for general focus work.
                </p>
                <Link to="/" className="btn btn-secondary btn-sm" style={{ marginTop: 8 }}>
                  Go to Dashboard
                </Link>
              </div>
            ) : (
              <section className="surface-card focus-task-card">
                <div className="focus-task-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="task-key">TF-{activeTask.id}</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {activeTask.projectName}
                    </span>
                    <PriorityBadge priority={activeTask.priority} />
                    <StatusBadge status={activeTask.status} />
                    {activeTask.dueDate && (
                      <span className={`due-pill ${getDueState(activeTask.dueDate, activeTask.status)}`}>
                        {formatDueDate(activeTask.dueDate)}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={markCompleted}
                    disabled={completing}
                  >
                    <Check size={14} />
                    <span>{completing ? 'Completing…' : 'Mark Completed'}</span>
                  </button>
                </div>

                <h2 className="focus-task-title">{activeTask.title}</h2>

                {activeTask.explanation && (
                  <p className="focus-task-why">{activeTask.explanation}</p>
                )}

                <div className="focus-desc-box">
                  {activeTask.description || 'No description added for this task yet.'}
                </div>

                {/* CHECKLIST */}
                <div style={{ marginTop: '18px' }}>
                  <div className="section-card-header" style={{ padding: '0 0 10px', borderBottom: '1px solid var(--border-subtle)' }}>
                    <h3 className="section-card-title">
                      <Timer size={14} color="var(--accent)" />
                      <span>Execution Checklist</span>
                    </h3>
                    <span className="kanban-col-count">
                      {doneCheckCount}/{checklist.length}
                    </span>
                  </div>

                  <form
                    onSubmit={addChecklistItem}
                    style={{ display: 'flex', gap: '8px', marginTop: '12px' }}
                  >
                    <input
                      className="input"
                      placeholder="Break this task into a small step…"
                      value={newItemText}
                      onChange={(e) => setNewItemText(e.target.value)}
                    />
                    <button
                      type="submit"
                      className="btn btn-secondary"
                      disabled={!newItemText.trim()}
                    >
                      <Plus size={15} />
                      <span>Add</span>
                    </button>
                  </form>

                  <div className="checklist-items">
                    {checklist.length === 0 ? (
                      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '10px' }}>
                        No steps yet. Add checklist items to stay focused.
                      </p>
                    ) : (
                      checklist.map((item) => (
                        <div key={item.id} className="checklist-row">
                          <button
                            type="button"
                            className="checklist-toggle"
                            onClick={() => toggleChecklistItem(item.id)}
                          >
                            {item.done ? (
                              <CheckCircle2 size={16} color="var(--status-done)" />
                            ) : (
                              <Circle size={16} color="var(--text-muted)" />
                            )}
                            <span className={item.done ? 'done' : ''}>{item.text}</span>
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            style={{ width: 26, height: 26 }}
                            onClick={() => removeChecklistItem(item.id)}
                            aria-label="Remove checklist item"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* RECENT SESSIONS */}
            <section className="surface-card section-card">
              <div className="section-card-header">
                <h3 className="section-card-title">Recent Focus Sessions</h3>
              </div>
              <div className="section-card-body">
                {focusStats.recent.length === 0 ? (
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Complete a timer session to record your focus history.
                  </p>
                ) : (
                  <div className="clean-list">
                    {focusStats.recent.map((s) => (
                      <div key={s.id} className="clean-list-row">
                        <div className="row-text" style={{ minWidth: 0 }}>
                          <div className="row-title">{s.taskTitle}</div>
                          <div className="row-meta">
                            <span>{s.mode === 'FOCUS' ? 'Focus' : 'Break'}</span>
                            <span>·</span>
                            <span>{relativeTime(s.completedAt)}</span>
                          </div>
                        </div>
                        <span className="est-pill">{s.durationMinutes}m</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
