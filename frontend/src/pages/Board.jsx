import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Plus,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import api, { errorMessage } from '../api';
import CreateTaskModal from '../components/CreateTaskModal';
import TaskModal from '../components/TaskModal';
import {
  Avatar,
  formatDueDate,
  getDueState,
  HealthBadge,
  PriorityBadge,
  STATUS_LIST,
} from '../components/ui';
import { computeProjectHealth } from '../utils/intelligenceEngine';

export default function Board() {
  const { id } = useParams();
  const [projectName, setProjectName] = useState('');
  const [tasks, setTasks] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterPriority, setFilterPriority] = useState('ALL');
  const [filterAssignee, setFilterAssignee] = useState('ALL');
  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [createStatus, setCreateStatus] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('MEMBER');
  const [inviting, setInviting] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const loadProjectMeta = useCallback(async () => {
    try {
      const res = await api.get('/projects');
      const found = (res.data.projects || []).find((p) => String(p.id) === String(id));
      if (found) setProjectName(found.name);
    } catch {
      // Non-blocking fallback
    }
  }, [id]);

  const loadTasks = useCallback(async () => {
    try {
      const res = await api.get(`/projects/${id}/tasks`, {
        params: { search: search || undefined, limit: 100 },
      });
      setTasks(res.data.tasks || []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [id, search]);

  const loadMembers = useCallback(async () => {
    try {
      const res = await api.get(`/projects/${id}/members`);
      setMembers(res.data.members || []);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    loadProjectMeta();
    loadMembers();
  }, [loadProjectMeta, loadMembers]);

  useEffect(() => {
    const t = setTimeout(loadTasks, 220);
    return () => clearTimeout(t);
  }, [loadTasks]);

  async function moveTask(taskId, newStatus) {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === newStatus) return;
    setError('');

    // Optimistic update for snappy Kanban interaction
    const prevTasks = tasks;
    setTasks((cur) => cur.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t)));
    try {
      await api.patch(`/tasks/${taskId}`, { status: newStatus });
      loadTasks();
    } catch (err) {
      setTasks(prevTasks);
      setError(errorMessage(err));
    }
  }

  async function deleteTask(taskId) {
    if (!window.confirm('Delete this task? This action cannot be undone.')) return;
    setError('');
    try {
      await api.delete(`/tasks/${taskId}`);
      setSelectedId(null);
      loadTasks();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function handleInvite(e) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setError('');
    setInfo('');
    setInviting(true);
    try {
      await api.post(`/projects/${id}/members`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail('');
      setInviteRole('MEMBER');
      setShowInviteModal(false);
      setInfo('Member added to project.');
      loadMembers();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setInviting(false);
    }
  }

  function handleDragStart(e, taskId) {
    setDraggedTaskId(taskId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(taskId));
  }

  function handleDragOver(e, colKey) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverCol !== colKey) setDragOverCol(colKey);
  }

  function handleDrop(e, colKey) {
    e.preventDefault();
    const rawId = e.dataTransfer.getData('text/plain');
    const tid = Number(rawId) || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);
    if (tid) moveTask(tid, colKey);
  }

  function handleDragEnd() {
    setDragOverCol(null);
    setDraggedTaskId(null);
  }

  const filteredTasks = tasks.filter((t) => {
    if (filterPriority !== 'ALL' && t.priority !== filterPriority) return false;
    if (filterAssignee !== 'ALL') {
      if (filterAssignee === 'UNASSIGNED') {
        if (t.assigneeId) return false;
      } else if (String(t.assigneeId) !== String(filterAssignee)) {
        return false;
      }
    }
    return true;
  });

  const hasFilters = search || filterPriority !== 'ALL' || filterAssignee !== 'ALL';
  const boardHealth = computeProjectHealth({ id, name: projectName || `Project ${id}` }, tasks);

  return (
    <div>
      {/* HEADER */}
      <div className="page-header" style={{ marginBottom: '16px' }}>
        <div>
          <div className="breadcrumb">
            <Link to="/">Dashboard</Link>
            <ChevronRight size={13} />
            <span style={{ fontFamily: 'var(--font-mono)' }}>PROJ-{id}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <h1 className="page-title">{projectName || `Project ${id}`}</h1>
            {!loading && (
              <HealthBadge
                healthKey={boardHealth.key}
                label={boardHealth.status}
                score={boardHealth.score}
              />
            )}
          </div>
          <p className="page-subtitle">
            Drag cards between columns or click any task to edit details, comments, and activity.
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setShowInviteModal(true)}
          >
            <UserPlus size={15} />
            <span>Invite</span>
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setCreateStatus('TODO')}
          >
            <Plus size={16} />
            <span>New Task</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          <AlertCircle size={16} />
          <span>{error}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ marginLeft: 'auto', width: 22, height: 22 }}
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {info && (
        <div className="alert alert-success">
          <CheckCircle2 size={16} />
          <span>{info}</span>
          <button
            type="button"
            className="icon-btn"
            style={{ marginLeft: 'auto', width: 22, height: 22 }}
            onClick={() => setInfo('')}
            aria-label="Dismiss notice"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* TOOLBAR */}
      <div className="board-toolbar">
        <div className="toolbar-filters">
          <div className="input-with-icon toolbar-search">
            <span className="input-icon-left">
              <Search size={14} />
            </span>
            <input
              className="input"
              placeholder="Search tasks…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search tasks"
            />
          </div>

          <select
            className="select toolbar-select"
            value={filterPriority}
            onChange={(e) => setFilterPriority(e.target.value)}
            aria-label="Filter by priority"
          >
            <option value="ALL">All priorities</option>
            <option value="HIGH">High priority</option>
            <option value="MEDIUM">Medium priority</option>
            <option value="LOW">Low priority</option>
          </select>

          <select
            className="select toolbar-select"
            value={filterAssignee}
            onChange={(e) => setFilterAssignee(e.target.value)}
            aria-label="Filter by assignee"
          >
            <option value="ALL">All members</option>
            <option value="UNASSIGNED">Unassigned</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>{m.name}</option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setSearch('');
                setFilterPriority('ALL');
                setFilterAssignee('ALL');
              }}
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="toolbar-right">
          {members.length > 0 && (
            <div className="avatar-stack" aria-label="Project members">
              {members.slice(0, 5).map((m) => {
                const isSelected = filterAssignee === String(m.id);
                return (
                  <button
                    key={m.id}
                    type="button"
                    className={`avatar-stack-btn ${isSelected ? 'active' : ''}`}
                    title={`${m.name} (${m.role})`}
                    onClick={() =>
                      setFilterAssignee(isSelected ? 'ALL' : String(m.id))
                    }
                  >
                    <Avatar name={m.name} id={m.id} size={26} />
                  </button>
                );
              })}
              {members.length > 5 && (
                <span
                  style={{
                    fontSize: '0.72rem',
                    color: 'var(--text-muted)',
                    marginLeft: '8px',
                  }}
                >
                  +{members.length - 5}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* KANBAN COLUMNS */}
      <div className="board-columns">
        {STATUS_LIST.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          return (
            <section
              key={col.key}
              className={`kanban-column ${dragOverCol === col.key ? 'drag-over' : ''}`}
              onDragOver={(e) => handleDragOver(e, col.key)}
              onDragLeave={() => setDragOverCol((cur) => (cur === col.key ? null : cur))}
              onDrop={(e) => handleDrop(e, col.key)}
              aria-label={col.label}
            >
              <div className="kanban-col-header">
                <div className="kanban-col-title-wrap">
                  <span className={`status-dot status-dot-${col.key}`} />
                  <h2 className="kanban-col-title">{col.label}</h2>
                  <span className="kanban-col-count">{colTasks.length}</span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setCreateStatus(col.key)}
                  title={`Add task to ${col.label}`}
                  aria-label={`Add task to ${col.label}`}
                >
                  <Plus size={15} />
                </button>
              </div>

              <div className="kanban-col-body">
                {loading ? (
                  Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="task-card" style={{ cursor: 'default' }}>
                      <div className="skeleton" style={{ height: 12, width: '35%' }} />
                      <div className="skeleton" style={{ height: 16, width: '85%' }} />
                      <div className="skeleton" style={{ height: 20, width: '50%' }} />
                    </div>
                  ))
                ) : colTasks.length === 0 ? (
                  <div className="col-empty">
                    <span>No tasks</span>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => setCreateStatus(col.key)}
                    >
                      <Plus size={13} />
                      <span>Add task</span>
                    </button>
                  </div>
                ) : (
                  colTasks.map((t) => {
                    const dueState = getDueState(t.dueDate, t.status);
                    return (
                      <article
                        key={t.id}
                        className={`task-card ${draggedTaskId === t.id ? 'dragging' : ''}`}
                        draggable
                        onDragStart={(e) => handleDragStart(e, t.id)}
                        onDragEnd={handleDragEnd}
                        onClick={() => setSelectedId(t.id)}
                      >
                        <div className="task-card-top">
                          <span className="task-key">TF-{t.id}</span>
                          <PriorityBadge priority={t.priority} />
                        </div>

                        <div className="task-title">{t.title}</div>

                        {t.description && (
                          <p className="task-desc-snippet">{t.description}</p>
                        )}

                        <div className="task-card-footer">
                          <div className="task-footer-meta">
                            {t.assignee && (
                              <Avatar
                                name={t.assignee.name}
                                id={t.assignee.id}
                                size={22}
                                title={`Assigned to ${t.assignee.name}`}
                              />
                            )}
                            {t.dueDate && (
                              <span className={`due-pill ${dueState}`}>
                                <Calendar size={10} />
                                {formatDueDate(t.dueDate)}
                              </span>
                            )}
                          </div>

                          <select
                            className="task-status-mini"
                            value={t.status}
                            aria-label={`Change status for ${t.title}`}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => moveTask(t.id, e.target.value)}
                          >
                            {STATUS_LIST.map((s) => (
                              <option key={s.key} value={s.key}>{s.label}</option>
                            ))}
                          </select>
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      {/* CREATE TASK MODAL */}
      {createStatus && (
        <CreateTaskModal
          projectId={id}
          members={members}
          defaultStatus={createStatus}
          onClose={() => setCreateStatus(null)}
          onCreated={loadTasks}
        />
      )}

      {/* INVITE MEMBER MODAL */}
      {showInviteModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowInviteModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Invite member"
        >
          <div
            className="modal-panel"
            style={{ maxWidth: '440px' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <UserPlus size={17} color="var(--accent)" />
                <h2 className="modal-title">Invite Member</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowInviteModal(false)}
                aria-label="Close modal"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleInvite}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                  Add an existing TaskFlow user to collaborate on this project. Project admins can invite members.
                </p>
                <div className="field">
                  <label className="field-label" htmlFor="invite-email">Email Address</label>
                  <input
                    id="invite-email"
                    type="email"
                    className="input"
                    autoFocus
                    placeholder="teammate@company.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="invite-role">Role</label>
                  <select
                    id="invite-role"
                    className="select"
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                  >
                    <option value="MEMBER">Member</option>
                    <option value="ADMIN">Admin</option>
                  </select>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setShowInviteModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={inviting || !inviteEmail.trim()}
                >
                  {inviting ? 'Inviting…' : 'Send Invite'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TASK DETAIL & EDIT MODAL */}
      {selectedId && (
        <TaskModal
          taskId={selectedId}
          members={members}
          onClose={() => setSelectedId(null)}
          onDelete={() => deleteTask(selectedId)}
          onUpdated={loadTasks}
        />
      )}
    </div>
  );
}
