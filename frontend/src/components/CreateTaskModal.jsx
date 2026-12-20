import { useState } from 'react';
import { Plus, X, AlertCircle } from 'lucide-react';
import api, { errorMessage } from '../api';
import { fromDateInputValue, PRIORITY_LIST, STATUS_LIST } from './ui';

export default function CreateTaskModal({
  projectId,
  members,
  defaultStatus = 'TODO',
  onClose,
  onCreated,
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState(defaultStatus);
  const [priority, setPriority] = useState('MEDIUM');
  const [dueDate, setDueDate] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!title.trim()) {
      setError('Please enter a task title.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const payload = {
        title: title.trim(),
        status,
        priority,
      };
      if (description.trim()) payload.description = description.trim();
      if (assigneeId) payload.assigneeId = Number(assigneeId);
      const isoDate = fromDateInputValue(dueDate);
      if (isoDate) payload.dueDate = isoDate;

      await api.post(`/projects/${projectId}/tasks`, payload);
      onCreated();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Create task">
      <div className="modal-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <Plus size={17} color="var(--accent)" />
            <h2 className="modal-title">Create Task</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {error && (
              <div className="alert alert-error" style={{ marginBottom: 0 }}>
                <AlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="create-task-title">Title</label>
              <input
                id="create-task-title"
                className="input"
                autoFocus
                placeholder="e.g. Build authentication middleware"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="create-task-desc">Description</label>
              <textarea
                id="create-task-desc"
                className="textarea"
                placeholder="Add details, acceptance criteria, or notes…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={2000}
              />
            </div>

            <div className="field-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="create-task-status">Status</label>
                <select
                  id="create-task-status"
                  className="select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {STATUS_LIST.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="create-task-priority">Priority</label>
                <select
                  id="create-task-priority"
                  className="select"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                >
                  {PRIORITY_LIST.map((p) => (
                    <option key={p.key} value={p.key}>{p.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field-grid-2">
              <div className="field">
                <label className="field-label" htmlFor="create-task-assignee">Assignee</label>
                <select
                  id="create-task-assignee"
                  className="select"
                  value={assigneeId}
                  onChange={(e) => setAssigneeId(e.target.value)}
                >
                  <option value="">Unassigned</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>{m.name}</option>
                  ))}
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="create-task-due">Due Date</label>
                <input
                  id="create-task-due"
                  type="date"
                  className="input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy || !title.trim()}>
              {busy ? 'Creating…' : 'Create Task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
