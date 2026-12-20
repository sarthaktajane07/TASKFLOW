import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlignLeft,
  Check,
  History,
  MessageSquare,
  Play,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import api, { errorMessage } from '../api';
import { useAuth } from '../AuthContext';
import {
  Avatar,
  fromDateInputValue,
  PRIORITY_LIST,
  relativeTime,
  STATUS_LIST,
  toDateInputValue,
} from './ui';

export default function TaskModal({ taskId, members, onClose, onDelete, onUpdated }) {
  const { user } = useAuth();
  const [task, setTask] = useState(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [descDraft, setDescDraft] = useState('');
  const [commentText, setCommentText] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [postingComment, setPostingComment] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await api.get(`/tasks/${taskId}`);
      const t = res.data.task;
      setTask(t);
      setTitleDraft(t.title || '');
      setDescDraft(t.description || '');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  async function patchTask(payload) {
    setError('');
    setSaving(true);
    setSavedFlag(false);
    try {
      await api.patch(`/tasks/${taskId}`, payload);
      await load();
      onUpdated();
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 1800);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  function handleTitleBlur() {
    if (!task) return;
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setTitleDraft(task.title);
      return;
    }
    if (trimmed !== task.title) {
      patchTask({ title: trimmed });
    }
  }

  function handleDescSave() {
    if (!task) return;
    const trimmed = descDraft.trim();
    const current = task.description || '';
    if (trimmed !== current) {
      patchTask({ description: trimmed || null });
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    if (!commentText.trim()) return;
    setError('');
    setPostingComment(true);
    try {
      await api.post(`/tasks/${taskId}/comments`, { text: commentText.trim() });
      setCommentText('');
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPostingComment(false);
    }
  }

  const descDirty = task && descDraft.trim() !== (task.description || '');

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Task details">
      <div className="modal-panel modal-lg" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="task-key">TF-{taskId}</span>
            {savedFlag && (
              <span className="badge badge-status badge-status-DONE" style={{ gap: '4px' }}>
                <Check size={11} />
                Saved
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link
              to={`/focus/${taskId}`}
              className="btn btn-secondary btn-sm"
              onClick={onClose}
              title="Open in Focus Mode"
            >
              <Play size={12} />
              <span>Focus</span>
            </Link>
            <button
              type="button"
              className="btn btn-danger-ghost btn-sm"
              onClick={onDelete}
              title="Delete task (project admins only)"
            >
              <Trash2 size={13} />
              <span>Delete</span>
            </button>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="modal-body">
          {error && (
            <div className="alert alert-error">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          {!task ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="skeleton" style={{ height: 32, width: '65%' }} />
              <div className="skeleton" style={{ height: 90, width: '100%' }} />
              <div className="skeleton" style={{ height: 48, width: '100%' }} />
            </div>
          ) : (
            <div className="task-detail-grid">
              <div className="task-detail-main">
                <div>
                  <input
                    className="task-title-input"
                    value={titleDraft}
                    onChange={(e) => setTitleDraft(e.target.value)}
                    onBlur={handleTitleBlur}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') e.currentTarget.blur();
                    }}
                    aria-label="Task title"
                  />
                </div>

                <div>
                  <div className="detail-section-label">
                    <AlignLeft size={13} />
                    <span>Description</span>
                  </div>
                  <textarea
                    className="textarea"
                    placeholder="Add a description, notes, or acceptance criteria…"
                    value={descDraft}
                    onChange={(e) => setDescDraft(e.target.value)}
                    maxLength={2000}
                  />
                  {descDirty && (
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setDescDraft(task.description || '')}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={saving}
                        onClick={handleDescSave}
                      >
                        {saving ? 'Saving…' : 'Save description'}
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <div className="detail-section-label">
                    <MessageSquare size={13} />
                    <span>Comments ({task.comments ? task.comments.length : 0})</span>
                  </div>

                  <form className="comment-composer" onSubmit={handleAddComment}>
                    <Avatar name={user?.name} id={user?.id} size={28} />
                    <div className="comment-composer-inner">
                      <input
                        className="input"
                        placeholder="Write a comment…"
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        maxLength={1000}
                      />
                      {commentText.trim() && (
                        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            type="submit"
                            className="btn btn-primary btn-sm"
                            disabled={postingComment}
                          >
                            <Send size={12} />
                            <span>{postingComment ? 'Posting…' : 'Comment'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </form>

                  <div className="comment-list">
                    {!task.comments || task.comments.length === 0 ? (
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        No comments yet.
                      </p>
                    ) : (
                      task.comments.map((c) => (
                        <div key={c.id} className="comment-item">
                          <div className="comment-item-header">
                            <span className="comment-author">
                              <Avatar name={c.user?.name} id={c.user?.id} size={20} />
                              <span>{c.user?.name || 'User'}</span>
                            </span>
                            <span className="comment-time">{relativeTime(c.createdAt)}</span>
                          </div>
                          <p className="comment-text">{c.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {task.activity && task.activity.length > 0 && (
                  <div>
                    <div className="detail-section-label">
                      <History size={13} />
                      <span>Activity</span>
                    </div>
                    <div className="timeline-list">
                      {task.activity.map((a) => (
                        <div key={a.id} className="timeline-item">
                          <span className="timeline-dot" />
                          <span>{a.action}</span>
                          <span className="timeline-time">
                            {new Date(a.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <aside className="task-detail-sidebar">
                <div className="field">
                  <label className="field-label" htmlFor="modal-status">Status</label>
                  <select
                    id="modal-status"
                    className="select"
                    value={task.status}
                    disabled={saving}
                    onChange={(e) => patchTask({ status: e.target.value })}
                  >
                    {STATUS_LIST.map((s) => (
                      <option key={s.key} value={s.key}>{s.label}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="modal-priority">Priority</label>
                  <select
                    id="modal-priority"
                    className="select"
                    value={task.priority}
                    disabled={saving}
                    onChange={(e) => patchTask({ priority: e.target.value })}
                  >
                    {PRIORITY_LIST.map((p) => (
                      <option key={p.key} value={p.key}>{p.label}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="modal-assignee">Assignee</label>
                  <select
                    id="modal-assignee"
                    className="select"
                    value={task.assigneeId || ''}
                    disabled={saving}
                    onChange={(e) =>
                      patchTask({
                        assigneeId: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  >
                    <option value="">Unassigned</option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>{m.name}</option>
                    ))}
                  </select>
                </div>

                <div className="field">
                  <label className="field-label" htmlFor="modal-due">Due Date</label>
                  <input
                    id="modal-due"
                    type="date"
                    className="input"
                    value={toDateInputValue(task.dueDate)}
                    disabled={saving}
                    onChange={(e) =>
                      patchTask({ dueDate: fromDateInputValue(e.target.value) })
                    }
                  />
                </div>

                <div className="meta-divider">
                  <div className="meta-kv">
                    <span>Created</span>
                    <span>{new Date(task.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="meta-kv">
                    <span>Updated</span>
                    <span>{relativeTime(task.updatedAt)}</span>
                  </div>
                </div>
              </aside>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
