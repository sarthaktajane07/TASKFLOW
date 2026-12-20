import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  CircleDashed,
  Clock,
  FolderKanban,
  ListChecks,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import api, { errorMessage } from '../api';
import {
  formatDueDate,
  getDueState,
  HealthBadge,
  PriorityBadge,
  projectColor,
  relativeTime,
  StatusBadge,
} from '../components/ui';
import { computeProjectHealth } from '../utils/intelligenceEngine';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Dashboard({ onProjectsChanged }) {
  const { user } = useAuth();
  const [projects, setProjects] = useState([]);
  const [tasksByProject, setTasksByProject] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const res = await api.get('/projects');
      const projectList = res.data.projects || [];
      setProjects(projectList);

      const entries = await Promise.all(
        projectList.map(async (p) => {
          try {
            const tRes = await api.get(`/projects/${p.id}/tasks`, { params: { limit: 100 } });
            return [p.id, tRes.data.tasks || []];
          } catch {
            return [p.id, []];
          }
        })
      );
      setTasksByProject(Object.fromEntries(entries));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleCreateProject(e) {
    e.preventDefault();
    if (!projectName.trim()) return;
    setError('');
    setCreating(true);
    try {
      await api.post('/projects', { name: projectName.trim() });
      setProjectName('');
      setShowCreate(false);
      await loadData();
      if (onProjectsChanged) onProjectsChanged();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setCreating(false);
    }
  }

  const allTasks = useMemo(() => {
    const projectMap = Object.fromEntries(projects.map((p) => [p.id, p]));
    return Object.entries(tasksByProject).flatMap(([pid, list]) =>
      list.map((t) => ({
        ...t,
        projectName: projectMap[pid]?.name || `Project ${pid}`,
      }))
    );
  }, [projects, tasksByProject]);

  const stats = useMemo(() => {
    const total = allTasks.length;
    const completed = allTasks.filter((t) => t.status === 'DONE').length;
    const inProgress = allTasks.filter((t) => t.status === 'IN_PROGRESS').length;
    const review = allTasks.filter((t) => t.status === 'REVIEW').length;
    const pending = allTasks.filter((t) => t.status === 'TODO').length;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, review, pending, completionRate };
  }, [allTasks]);

  const recentActivity = useMemo(() => {
    return [...allTasks]
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .slice(0, 6);
  }, [allTasks]);

  const upcomingDeadlines = useMemo(() => {
    return [...allTasks]
      .filter((t) => t.dueDate && t.status !== 'DONE')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 6);
  }, [allTasks]);

  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'there';

  return (
    <div>
      {/* HEADER */}
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {getGreeting()}, {firstName}
          </h1>
          <p className="page-subtitle">
            Here is an overview of your projects, task progress, and upcoming deadlines.
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreate(true)}
          >
            <Plus size={16} />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {/* KPI CARDS */}
      <section className="kpi-grid" aria-label="Task statistics">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="surface-card kpi-card">
              <div className="skeleton" style={{ height: 14, width: '52%' }} />
              <div className="skeleton" style={{ height: 32, width: '36%' }} />
              <div className="skeleton" style={{ height: 12, width: '68%' }} />
            </div>
          ))
        ) : (
          <>
            <div className="surface-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Total Tasks</span>
                <span
                  className="kpi-icon"
                  style={{ background: 'var(--accent-soft)', color: '#a99ff8' }}
                >
                  <ListChecks size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.total}</div>
              <div className="kpi-hint">
                Across {projects.length} {projects.length === 1 ? 'project' : 'projects'}
              </div>
            </div>

            <div className="surface-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Completed</span>
                <span
                  className="kpi-icon"
                  style={{ background: 'var(--status-done-bg)', color: 'var(--status-done)' }}
                >
                  <CheckCircle2 size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.completed}</div>
              <div className="kpi-hint">{stats.completionRate}% completion rate</div>
            </div>

            <div className="surface-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">In Progress</span>
                <span
                  className="kpi-icon"
                  style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress)' }}
                >
                  <Clock size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.inProgress + stats.review}</div>
              <div className="kpi-hint">
                {stats.inProgress} active · {stats.review} in review
              </div>
            </div>

            <div className="surface-card kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">Pending</span>
                <span
                  className="kpi-icon"
                  style={{ background: 'var(--status-todo-bg)', color: 'var(--status-todo)' }}
                >
                  <CircleDashed size={15} />
                </span>
              </div>
              <div className="kpi-value">{stats.pending}</div>
              <div className="kpi-hint">Waiting in To Do</div>
            </div>
          </>
        )}
      </section>

      {/* PROGRESS INDICATOR */}
      {!loading && stats.total > 0 && (
        <section className="surface-card progress-overview-card" aria-label="Overall progress">
          <div className="progress-header">
            <span className="progress-title">Overall Task Distribution</span>
            <span className="progress-percent">
              {stats.completed} / {stats.total} done ({stats.completionRate}%)
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-seg"
              style={{
                width: `${(stats.completed / stats.total) * 100}%`,
                background: 'var(--status-done)',
              }}
            />
            <div
              className="progress-seg"
              style={{
                width: `${(stats.review / stats.total) * 100}%`,
                background: 'var(--status-review)',
              }}
            />
            <div
              className="progress-seg"
              style={{
                width: `${(stats.inProgress / stats.total) * 100}%`,
                background: 'var(--status-progress)',
              }}
            />
            <div
              className="progress-seg"
              style={{
                width: `${(stats.pending / stats.total) * 100}%`,
                background: 'rgba(146, 152, 168, 0.35)',
              }}
            />
          </div>
          <div className="progress-legend">
            <span className="legend-item">
              <span className="status-dot status-dot-DONE" />
              Completed ({stats.completed})
            </span>
            <span className="legend-item">
              <span className="status-dot status-dot-REVIEW" />
              Review ({stats.review})
            </span>
            <span className="legend-item">
              <span className="status-dot status-dot-IN_PROGRESS" />
              In Progress ({stats.inProgress})
            </span>
            <span className="legend-item">
              <span className="status-dot status-dot-TODO" />
              To Do ({stats.pending})
            </span>
          </div>
        </section>
      )}

      {/* RECENT ACTIVITY & UPCOMING DEADLINES */}
      <section className="dashboard-grid">
        <div className="surface-card section-card">
          <div className="section-card-header">
            <h2 className="section-card-title">
              <Activity size={15} color="var(--accent)" />
              <span>Recent Activity</span>
            </h2>
          </div>
          <div className="section-card-body">
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 40, width: '100%' }} />
                ))}
              </div>
            ) : recentActivity.length === 0 ? (
              <div className="empty-state" style={{ padding: '26px 12px' }}>
                <div className="empty-state-icon">
                  <Activity size={18} />
                </div>
                <p className="empty-state-title">No recent task activity</p>
                <p className="empty-state-desc">
                  Create a project and add tasks to track updates here.
                </p>
              </div>
            ) : (
              <div className="clean-list">
                {recentActivity.map((t) => (
                  <Link
                    key={t.id}
                    to={`/projects/${t.projectId}`}
                    className="clean-list-row"
                  >
                    <div className="row-main">
                      <span className={`status-dot status-dot-${t.status}`} />
                      <div className="row-text">
                        <div className="row-title">{t.title}</div>
                        <div className="row-meta">
                          <span>{t.projectName}</span>
                          <span>·</span>
                          <span>Updated {relativeTime(t.updatedAt || t.createdAt)}</span>
                        </div>
                      </div>
                    </div>
                    <StatusBadge status={t.status} />
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="surface-card section-card">
          <div className="section-card-header">
            <h2 className="section-card-title">
              <CalendarClock size={15} color="var(--prio-med)" />
              <span>Upcoming Deadlines</span>
            </h2>
          </div>
          <div className="section-card-body">
            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="skeleton" style={{ height: 40, width: '100%' }} />
                ))}
              </div>
            ) : upcomingDeadlines.length === 0 ? (
              <div className="empty-state" style={{ padding: '26px 12px' }}>
                <div className="empty-state-icon">
                  <CalendarClock size={18} />
                </div>
                <p className="empty-state-title">No upcoming deadlines</p>
                <p className="empty-state-desc">
                  Add due dates to tasks on any board to keep track of schedules here.
                </p>
              </div>
            ) : (
              <div className="clean-list">
                {upcomingDeadlines.map((t) => {
                  const dueState = getDueState(t.dueDate, t.status);
                  return (
                    <Link
                      key={t.id}
                      to={`/projects/${t.projectId}`}
                      className="clean-list-row"
                    >
                      <div className="row-main">
                        <div className="row-text">
                          <div className="row-title">{t.title}</div>
                          <div className="row-meta">
                            <span>{t.projectName}</span>
                            <PriorityBadge priority={t.priority} />
                          </div>
                        </div>
                      </div>
                      <span className={`due-pill ${dueState}`}>
                        {formatDueDate(t.dueDate)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PROJECTS OVERVIEW */}
      <section id="projects" aria-label="Projects overview">
        <div className="projects-section-header">
          <h2 className="projects-section-title">Projects Overview</h2>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setShowCreate(true)}
          >
            <Plus size={14} />
            <span>Create Project</span>
          </button>
        </div>

        {loading ? (
          <div className="projects-grid">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="surface-card project-card">
                <div className="skeleton" style={{ height: 34, width: '60%' }} />
                <div className="skeleton" style={{ height: 8, width: '100%' }} />
                <div className="skeleton" style={{ height: 14, width: '40%' }} />
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="surface-card">
            <div className="empty-state">
              <div className="empty-state-icon">
                <FolderKanban size={20} />
              </div>
              <p className="empty-state-title">No projects yet</p>
              <p className="empty-state-desc">
                Create your first project to start organizing tasks on a Kanban board.
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                style={{ marginTop: '6px' }}
                onClick={() => setShowCreate(true)}
              >
                <Plus size={14} />
                <span>Create Project</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="projects-grid">
            {projects.map((p) => {
              const pTasks = tasksByProject[p.id] || [];
              const pDone = pTasks.filter((t) => t.status === 'DONE').length;
              const pPct = pTasks.length > 0 ? Math.round((pDone / pTasks.length) * 100) : 0;
              const health = computeProjectHealth(p, pTasks);
              return (
                <Link
                  key={p.id}
                  to={`/projects/${p.id}`}
                  className="surface-card project-card"
                >
                  <div className="project-card-top">
                    <div className="project-card-id">
                      <span
                        className="project-icon-square"
                        style={{ background: projectColor(p.id) }}
                      >
                        {p.name.charAt(0).toUpperCase()}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div className="project-card-name">{p.name}</div>
                        <div className="project-card-key">PROJ-{p.id}</div>
                      </div>
                    </div>
                    <HealthBadge healthKey={health.key} label={health.status} />
                  </div>

                  <div className="project-progress-wrap">
                    <div className="project-progress-meta">
                      <span>
                        {pDone} of {pTasks.length} completed
                      </span>
                      <span style={{ fontFamily: 'var(--font-mono)' }}>{pPct}%</span>
                    </div>
                    <div className="progress-track" style={{ height: 5 }}>
                      <div
                        className="progress-seg"
                        style={{ width: `${pPct}%`, background: 'var(--accent)' }}
                      />
                    </div>
                  </div>

                  <div className="project-card-footer">
                    <span>
                      {p.createdAt
                        ? `Created ${new Date(p.createdAt).toLocaleDateString()}`
                        : 'Active'}
                    </span>
                    <span className="project-open-link">
                      <span>Open board</span>
                      <ArrowRight size={13} />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* CREATE PROJECT MODAL */}
      {showCreate && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCreate(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Create project"
        >
          <div
            className="modal-panel"
            style={{ maxWidth: '440px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <FolderKanban size={17} color="var(--accent)" />
                <h2 className="modal-title">Create New Project</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="modal-body">
                <div className="field">
                  <label className="field-label" htmlFor="new-project-name">
                    Project Name
                  </label>
                  <input
                    id="new-project-name"
                    className="input"
                    autoFocus
                    placeholder="e.g. Product Launch Q1"
                    value={projectName}
                    onChange={(e) => setProjectName(e.target.value)}
                    required
                    maxLength={100}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowCreate(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={creating || !projectName.trim()}
                >
                  {creating ? 'Creating…' : 'Create Project'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
