import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Clock,
  Gauge,
  HeartPulse,
  ListOrdered,
  Play,
  Radar,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  Timer,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import api, { errorMessage } from '../api';
import {
  CompletedOverTimeChart,
  PlannedVsCompletedChart,
  PriorityDonutChart,
  WeeklyTrendChart,
} from '../components/AnalyticsCharts';
import {
  formatDueDate,
  getDueState,
  HealthBadge,
  PriorityBadge,
  projectColor,
  StatusBadge,
} from '../components/ui';
import {
  buildDailySummary,
  computeAnalytics,
  computeProjectHealth,
  detectBlockers,
  formatDurationHours,
  rankTasksForToday,
} from '../utils/intelligenceEngine';

const TABS = [
  { key: 'overview', label: 'Overview', icon: Sparkles },
  { key: 'planner', label: 'Daily Planner', icon: ListOrdered },
  { key: 'blockers', label: 'Blocker Radar', icon: Radar },
  { key: 'analytics', label: 'Analytics', icon: BarChart3 },
  { key: 'health', label: 'Project Health', icon: HeartPulse },
];

export default function Intelligence() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [projects, setProjects] = useState([]);
  const [tasksByProject, setTasksByProject] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      const res = await api.get('/projects');
      const projectList = res.data.projects || [];
      setProjects(projectList);

      const entries = await Promise.all(
        projectList.map(async (p) => {
          try {
            const tRes = await api.get(`/projects/${p.id}/tasks`, {
              params: { limit: 100 },
            });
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

  const allTasks = useMemo(() => {
    const projectMap = Object.fromEntries(projects.map((p) => [p.id, p]));
    return Object.entries(tasksByProject).flatMap(([pid, list]) =>
      list.map((t) => ({
        ...t,
        projectName: projectMap[pid]?.name || `Project ${pid}`,
      }))
    );
  }, [projects, tasksByProject]);

  const healthByProject = useMemo(() => {
    const map = {};
    for (const p of projects) {
      map[p.id] = computeProjectHealth(p, tasksByProject[p.id] || []);
    }
    return map;
  }, [projects, tasksByProject]);

  const rankedTasks = useMemo(() => rankTasksForToday(allTasks), [allTasks]);
  const blockers = useMemo(
    () => detectBlockers(allTasks, projects, healthByProject),
    [allTasks, projects, healthByProject]
  );
  const summary = useMemo(
    () => buildDailySummary(user, allTasks, projects, healthByProject),
    [user, allTasks, projects, healthByProject]
  );
  const analytics = useMemo(
    () => computeAnalytics(allTasks, projects),
    [allTasks, projects]
  );

  const upcomingDeadlines = useMemo(() => {
    return allTasks
      .filter((t) => t.dueDate && t.status !== 'DONE')
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 6);
  }, [allTasks]);

  const priorityRecommendations = useMemo(() => {
    return {
      HIGH: rankedTasks.filter((t) => t.priority === 'HIGH').slice(0, 4),
      MEDIUM: rankedTasks.filter((t) => t.priority === 'MEDIUM').slice(0, 4),
      LOW: rankedTasks.filter((t) => t.priority === 'LOW').slice(0, 4),
    };
  }, [rankedTasks]);

  return (
    <div>
      {/* HEADER */}
      <div className="page-header" style={{ marginBottom: '18px' }}>
        <div>
          <div className="intel-eyebrow">
            <Sparkles size={13} />
            <span>TASKFLOW Intelligence</span>
            <span className="intel-engine-pill">Rule-Based Engine</span>
          </div>
          <h1 className="page-title">{summary.greeting}</h1>
          <p className="page-subtitle" style={{ maxWidth: '680px' }}>
            {summary.headline}
          </p>
        </div>
        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'spin' : ''} />
            <span>Refresh</span>
          </button>
          <Link to="/focus" className="btn btn-primary">
            <Play size={14} />
            <span>Focus Mode</span>
          </Link>
        </div>
      </div>

      {/* TABS */}
      <div className="intel-tabs" role="tablist" aria-label="Intelligence sections">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`intel-tab ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.key)}
            >
              <Icon size={14} />
              <span>{tab.label}</span>
              {tab.key === 'blockers' && blockers.totalAlerts > 0 && (
                <span className="intel-tab-badge">{blockers.totalAlerts}</span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="kpi-grid">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="surface-card kpi-card">
              <div className="skeleton" style={{ height: 14, width: '50%' }} />
              <div className="skeleton" style={{ height: 30, width: '35%' }} />
              <div className="skeleton" style={{ height: 12, width: '70%' }} />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* ===================== OVERVIEW TAB ===================== */}
          {activeTab === 'overview' && (
            <div className="intel-stack">
              <section className="kpi-grid">
                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Remaining Workload</span>
                    <span className="kpi-icon" style={{ background: 'var(--accent-soft)', color: '#a99ff8' }}>
                      <Timer size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">~{summary.workload.totalHours}h</div>
                  <div className="kpi-hint">
                    Estimated across {summary.workload.activeCount} open task{summary.workload.activeCount === 1 ? '' : 's'}
                  </div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Overdue Alerts</span>
                    <span className="kpi-icon" style={{ background: 'var(--danger-bg)', color: 'var(--danger)' }}>
                      <AlertTriangle size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">{summary.overdueCount}</div>
                  <div className="kpi-hint">
                    {summary.dueTodayCount} due today
                  </div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Active Blockers</span>
                    <span className="kpi-icon" style={{ background: 'var(--prio-med-bg)', color: 'var(--prio-med)' }}>
                      <ShieldAlert size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">{blockers.totalAlerts}</div>
                  <div className="kpi-hint">
                    {blockers.stalled.length} stalled · {blockers.atRiskProjects.length} projects at risk
                  </div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Completion Rate</span>
                    <span className="kpi-icon" style={{ background: 'var(--status-done-bg)', color: 'var(--status-done)' }}>
                      <CheckCircle2 size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">{analytics.completionRate}%</div>
                  <div className="kpi-hint">
                    {analytics.completedCount} of {analytics.totalTasks} tasks done
                  </div>
                </div>
              </section>

              {/* Recommended Tasks + Deadlines */}
              <div className="dashboard-grid">
                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">
                      <Target size={15} color="var(--accent)" />
                      <span>Recommended for Today</span>
                    </h2>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActiveTab('planner')}
                    >
                      <span>View planner</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="section-card-body">
                    {rankedTasks.length === 0 ? (
                      <div className="empty-state" style={{ padding: '24px 12px' }}>
                        <p className="empty-state-title">Nothing urgent queued</p>
                        <p className="empty-state-desc">
                          All tasks are completed or no tasks exist yet.
                        </p>
                      </div>
                    ) : (
                      <div className="planner-compact-list">
                        {rankedTasks.slice(0, 5).map((t, idx) => (
                          <div key={t.id} className="planner-compact-item">
                            <div className="planner-rank">{idx + 1}</div>
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div className="row-title">{t.title}</div>
                              <div className="planner-reason">{t.explanation}</div>
                              <div className="planner-meta-row">
                                <span>{t.projectName}</span>
                                <PriorityBadge priority={t.priority} />
                                <span className="est-pill">~{t.estimatedHours}h</span>
                              </div>
                            </div>
                            <Link
                              to={`/focus/${t.id}`}
                              className="btn btn-secondary btn-sm"
                              title="Open in Focus Mode"
                            >
                              <Play size={12} />
                              <span>Focus</span>
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">
                      <CalendarClock size={15} color="var(--prio-med)" />
                      <span>Deadlines & Overdue</span>
                    </h2>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setActiveTab('blockers')}
                    >
                      <span>Blocker radar</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                  <div className="section-card-body">
                    {upcomingDeadlines.length === 0 ? (
                      <div className="empty-state" style={{ padding: '24px 12px' }}>
                        <p className="empty-state-title">No deadlines set</p>
                        <p className="empty-state-desc">
                          Add due dates to tasks to enable deadline risk tracking.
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
                                    <StatusBadge status={t.status} />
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
                </section>
              </div>

              {/* Priority-based Recommendations */}
              <section>
                <div className="projects-section-header">
                  <h2 className="projects-section-title">Priority-Based Recommendations</h2>
                </div>
                <div className="priority-lanes-grid">
                  {['HIGH', 'MEDIUM', 'LOW'].map((prio) => (
                    <div key={prio} className="surface-card section-card">
                      <div className="section-card-header">
                        <PriorityBadge priority={prio} />
                        <span className="kanban-col-count">
                          {rankedTasks.filter((t) => t.priority === prio).length}
                        </span>
                      </div>
                      <div className="section-card-body">
                        {priorityRecommendations[prio].length === 0 ? (
                          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                            No open {prio.toLowerCase()} priority tasks.
                          </p>
                        ) : (
                          <div className="clean-list">
                            {priorityRecommendations[prio].map((t) => (
                              <Link
                                key={t.id}
                                to={`/focus/${t.id}`}
                                className="clean-list-row"
                              >
                                <div className="row-text" style={{ minWidth: 0 }}>
                                  <div className="row-title">{t.title}</div>
                                  <div className="row-meta">
                                    <span>{t.projectName}</span>
                                    <span>· ~{t.estimatedHours}h</span>
                                  </div>
                                </div>
                                <span className="score-pill">{t.score}</span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Project Health Preview */}
              <section>
                <div className="projects-section-header">
                  <h2 className="projects-section-title">Project Health</h2>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setActiveTab('health')}
                  >
                    <span>Detailed report</span>
                    <ArrowRight size={13} />
                  </button>
                </div>
                {projects.length === 0 ? (
                  <div className="surface-card empty-state">
                    <p className="empty-state-title">No projects to monitor</p>
                  </div>
                ) : (
                  <div className="projects-grid">
                    {projects.map((p) => {
                      const h = healthByProject[p.id];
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
                                <div className="project-card-key">{h.completionRate}% complete</div>
                              </div>
                            </div>
                            <HealthBadge healthKey={h.key} label={h.status} score={h.score} />
                          </div>
                          <p className="health-reason-text">{h.reasons[0]}</p>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}

          {/* ===================== SMART DAILY PLANNER TAB ===================== */}
          {activeTab === 'planner' && (
            <div className="intel-stack">
              <div className="surface-card intel-callout">
                <div>
                  <h2 className="section-card-title" style={{ marginBottom: '4px' }}>
                    <ListOrdered size={16} color="var(--accent)" />
                    <span>Smart Daily Planner</span>
                  </h2>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    Tasks are ranked transparently using real data: <strong>priority</strong> (8–35 pts),{' '}
                    <strong>due date urgency</strong> (5–50 pts), <strong>workflow momentum</strong> (14–18 pts),
                    and <strong>staleness</strong> (10 pts). Ready for future AI ranking integration.
                  </p>
                </div>
                <span className="est-pill-lg">
                  ~{summary.workload.totalHours}h total remaining
                </span>
              </div>

              {rankedTasks.length === 0 ? (
                <div className="surface-card empty-state">
                  <div className="empty-state-icon">
                    <CheckCircle2 size={20} />
                  </div>
                  <p className="empty-state-title">Your daily plan is clear</p>
                  <p className="empty-state-desc">
                    There are no incomplete tasks across your projects right now.
                  </p>
                </div>
              ) : (
                <div className="planner-full-list">
                  {rankedTasks.map((t, idx) => {
                    const dueState = getDueState(t.dueDate, t.status);
                    return (
                      <article key={t.id} className="surface-card planner-card">
                        <div className="planner-card-left">
                          <div className="planner-rank-lg">{idx + 1}</div>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="planner-card-head">
                              <span className="task-key">TF-{t.id}</span>
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.76rem' }}>
                                {t.projectName}
                              </span>
                              <PriorityBadge priority={t.priority} />
                              <StatusBadge status={t.status} />
                              {t.dueDate && (
                                <span className={`due-pill ${dueState}`}>
                                  {formatDueDate(t.dueDate)}
                                </span>
                              )}
                            </div>
                            <h3 className="planner-card-title">{t.title}</h3>
                            <p className="planner-card-reason">{t.explanation}</p>
                            <div className="score-breakdown">
                              {t.breakdown.map((b, bi) => (
                                <span key={bi} className="breakdown-chip">
                                  {b.factor} <strong>+{b.points}</strong>
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="planner-card-right">
                          <div className="planner-score-box">
                            <span className="planner-score-num">{t.score}</span>
                            <span className="planner-score-lbl">score</span>
                          </div>
                          <div className="planner-card-actions">
                            <Link to={`/focus/${t.id}`} className="btn btn-primary btn-sm">
                              <Play size={12} />
                              <span>Focus</span>
                            </Link>
                            <Link to={`/projects/${t.projectId}`} className="btn btn-ghost btn-sm">
                              <span>Board</span>
                            </Link>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ===================== BLOCKER RADAR TAB ===================== */}
          {activeTab === 'blockers' && (
            <div className="intel-stack">
              <div className="surface-card intel-callout">
                <div>
                  <h2 className="section-card-title" style={{ marginBottom: '4px' }}>
                    <Radar size={16} color="var(--danger)" />
                    <span>Blocker Radar</span>
                  </h2>
                  <p style={{ fontSize: '0.83rem', color: 'var(--text-secondary)' }}>
                    Automatically flags overdue items, deadlines within 3 days, stalled or unassigned high-priority
                    tasks, and at-risk projects with practical suggestions.
                  </p>
                </div>
                <span className={`badge ${blockers.totalAlerts > 0 ? 'badge-prio-HIGH' : 'badge-prio-LOW'}`}>
                  {blockers.totalAlerts} active alert{blockers.totalAlerts === 1 ? '' : 's'}
                </span>
              </div>

              {blockers.totalAlerts === 0 ? (
                <div className="surface-card empty-state">
                  <div className="empty-state-icon" style={{ color: 'var(--status-done)' }}>
                    <CheckCircle2 size={22} />
                  </div>
                  <p className="empty-state-title">No blockers detected</p>
                  <p className="empty-state-desc">
                    All tasks and projects look healthy with no overdue or stalled items.
                  </p>
                </div>
              ) : (
                <div className="blocker-sections">
                  <BlockerGroup
                    title="Overdue Tasks"
                    icon={<AlertTriangle size={15} color="var(--danger)" />}
                    items={blockers.overdue}
                    emptyText="No overdue tasks."
                    badgeClass="badge-prio-HIGH"
                  />
                  <BlockerGroup
                    title="Approaching Deadlines (Next 3 Days)"
                    icon={<CalendarClock size={15} color="var(--prio-med)" />}
                    items={blockers.approaching}
                    emptyText="No deadlines in the next 3 days."
                    badgeClass="badge-prio-MEDIUM"
                  />
                  <BlockerGroup
                    title="Stalled or Unassigned Blockers"
                    icon={<ShieldAlert size={15} color="var(--status-review)" />}
                    items={blockers.stalled}
                    emptyText="No stalled or unassigned high-priority tasks."
                    badgeClass="badge-status-REVIEW"
                  />

                  {blockers.atRiskProjects.length > 0 && (
                    <section className="surface-card section-card">
                      <div className="section-card-header">
                        <h3 className="section-card-title">
                          <HeartPulse size={15} color="var(--danger)" />
                          <span>Projects at Risk of Missing Deadlines</span>
                        </h3>
                        <span className="kanban-col-count">{blockers.atRiskProjects.length}</span>
                      </div>
                      <div className="section-card-body">
                        <div className="blocker-list">
                          {blockers.atRiskProjects.map((p) => (
                            <div key={p.projectId} className="blocker-row">
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                  <strong style={{ fontSize: '0.88rem' }}>{p.projectName}</strong>
                                  <HealthBadge healthKey={p.key} label={p.status} score={p.score} />
                                </div>
                                <p className="blocker-reason">{p.reasons.join(' ')}</p>
                                <p className="blocker-suggestion">Suggestion: {p.suggestion}</p>
                              </div>
                              <Link to={`/projects/${p.projectId}`} className="btn btn-secondary btn-sm">
                                <span>Review Board</span>
                              </Link>
                            </div>
                          ))}
                        </div>
                      </div>
                    </section>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ===================== ANALYTICS TAB ===================== */}
          {activeTab === 'analytics' && (
            <div className="intel-stack">
              <section className="kpi-grid">
                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">On-Time Completion</span>
                    <span className="kpi-icon" style={{ background: 'var(--status-done-bg)', color: 'var(--status-done)' }}>
                      <CheckCircle2 size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">
                    {analytics.onTimeRate !== null ? `${analytics.onTimeRate}%` : '—'}
                  </div>
                  <div className="kpi-hint">
                    {analytics.onTimeSampleSize > 0
                      ? `From ${analytics.onTimeSampleSize} completed task${analytics.onTimeSampleSize === 1 ? '' : 's'} with due dates`
                      : 'Complete tasks with due dates to measure'}
                  </div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Avg. Completion Time</span>
                    <span className="kpi-icon" style={{ background: 'var(--status-progress-bg)', color: 'var(--status-progress)' }}>
                      <Clock size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">
                    {formatDurationHours(analytics.avgCompletionHours)}
                  </div>
                  <div className="kpi-hint">Created to completed duration</div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Completion Rate</span>
                    <span className="kpi-icon" style={{ background: 'var(--accent-soft)', color: '#a99ff8' }}>
                      <Gauge size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">{analytics.completionRate}%</div>
                  <div className="kpi-hint">
                    {analytics.completedCount} of {analytics.totalTasks} total tasks
                  </div>
                </div>

                <div className="surface-card kpi-card">
                  <div className="kpi-top">
                    <span className="kpi-label">Remaining Effort</span>
                    <span className="kpi-icon" style={{ background: 'var(--prio-med-bg)', color: 'var(--prio-med)' }}>
                      <Timer size={15} />
                    </span>
                  </div>
                  <div className="kpi-value">~{summary.workload.totalHours}h</div>
                  <div className="kpi-hint">
                    ~{summary.workload.highPriorityHours}h high priority
                  </div>
                </div>
              </section>

              <div className="dashboard-grid">
                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">Tasks Completed Over Time (14 days)</h2>
                  </div>
                  <div className="section-card-body">
                    <CompletedOverTimeChart data={analytics.completedOverTime} />
                  </div>
                </section>

                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">Priority Distribution</h2>
                  </div>
                  <div className="section-card-body" style={{ display: 'flex', alignItems: 'center' }}>
                    <PriorityDonutChart data={analytics.priorityDistribution} />
                  </div>
                </section>
              </div>

              <div className="dashboard-grid">
                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">Planned vs Completed by Project</h2>
                  </div>
                  <div className="section-card-body">
                    <PlannedVsCompletedChart data={analytics.plannedVsCompleted} />
                  </div>
                </section>

                <section className="surface-card section-card">
                  <div className="section-card-header">
                    <h2 className="section-card-title">Weekly Productivity Trends</h2>
                  </div>
                  <div className="section-card-body">
                    <WeeklyTrendChart data={analytics.weeklyTrends} />
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* ===================== PROJECT HEALTH TAB ===================== */}
          {activeTab === 'health' && (
            <div className="intel-stack">
              {projects.length === 0 ? (
                <div className="surface-card empty-state">
                  <p className="empty-state-title">No projects yet</p>
                  <p className="empty-state-desc">
                    Create a project from the Dashboard to track its health score.
                  </p>
                </div>
              ) : (
                <div className="health-grid">
                  {projects.map((p) => {
                    const h = healthByProject[p.id];
                    return (
                      <article key={p.id} className="surface-card health-card">
                        <div className="project-card-top">
                          <div className="project-card-id">
                            <span
                              className="project-icon-square"
                              style={{ background: projectColor(p.id) }}
                            >
                              {p.name.charAt(0).toUpperCase()}
                            </span>
                            <div>
                              <div className="project-card-name">{p.name}</div>
                              <div className="project-card-key">PROJ-{p.id}</div>
                            </div>
                          </div>
                          <HealthBadge healthKey={h.key} label={h.status} score={h.score} />
                        </div>

                        <div className="project-progress-wrap">
                          <div className="project-progress-meta">
                            <span>Completion ({h.done}/{h.total})</span>
                            <span style={{ fontFamily: 'var(--font-mono)' }}>{h.completionRate}%</span>
                          </div>
                          <div className="progress-track" style={{ height: 6 }}>
                            <div
                              className="progress-seg"
                              style={{
                                width: `${h.completionRate}%`,
                                background:
                                  h.key === 'DELAYED'
                                    ? 'var(--danger)'
                                    : h.key === 'AT_RISK'
                                    ? 'var(--prio-med)'
                                    : 'var(--status-done)',
                              }}
                            />
                          </div>
                        </div>

                        <div className="health-metrics-row">
                          <div className="health-metric">
                            <span className="health-metric-val">{h.overdueCount}</span>
                            <span className="health-metric-lbl">Overdue</span>
                          </div>
                          <div className="health-metric">
                            <span className="health-metric-val">{h.dueSoonCount}</span>
                            <span className="health-metric-lbl">Due soon</span>
                          </div>
                          <div className="health-metric">
                            <span className="health-metric-val">{h.stalledCount}</span>
                            <span className="health-metric-lbl">Stalled</span>
                          </div>
                          <div className="health-metric">
                            <span className="health-metric-val">{h.highOpenCount}</span>
                            <span className="health-metric-lbl">High open</span>
                          </div>
                        </div>

                        <div className="health-reasons-box">
                          <div className="health-reasons-title">Why {h.status}?</div>
                          <ul className="health-reasons-list">
                            {h.reasons.map((r, ri) => (
                              <li key={ri}>{r}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="project-card-footer">
                          <span>Score: {h.score}/100</span>
                          <Link to={`/projects/${p.id}`} className="btn btn-secondary btn-sm">
                            <span>Open Board</span>
                            <ArrowRight size={13} />
                          </Link>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function BlockerGroup({ title, icon, items, emptyText, badgeClass }) {
  if (items.length === 0) return null;
  return (
    <section className="surface-card section-card">
      <div className="section-card-header">
        <h3 className="section-card-title">
          {icon}
          <span>{title}</span>
        </h3>
        <span className="kanban-col-count">{items.length}</span>
      </div>
      <div className="section-card-body">
        {items.length === 0 ? (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{emptyText}</p>
        ) : (
          <div className="blocker-list">
            {items.map((t) => (
              <div key={t.id} className="blocker-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span className="task-key">TF-{t.id}</span>
                    <strong style={{ fontSize: '0.88rem' }}>{t.title}</strong>
                    <span className={`badge ${badgeClass}`}>{t.reason}</span>
                  </div>
                  <p className="blocker-reason">
                    {t.projectName} · {t.assignee ? `Assigned to ${t.assignee.name}` : 'Unassigned'}
                  </p>
                  <p className="blocker-suggestion">Suggestion: {t.suggestion}</p>
                </div>
                <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                  <Link to={`/focus/${t.id}`} className="btn btn-primary btn-sm">
                    <Play size={12} />
                    <span>Focus</span>
                  </Link>
                  <Link to={`/projects/${t.projectId}`} className="btn btn-ghost btn-sm">
                    <span>Board</span>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
