import { ArrowDown, ArrowUp, Minus } from 'lucide-react';

export const STATUS_LIST = [
  { key: 'TODO', label: 'To Do', color: '#9298A8' },
  { key: 'IN_PROGRESS', label: 'In Progress', color: '#5EA0F7' },
  { key: 'REVIEW', label: 'Review', color: '#B18CF5' },
  { key: 'DONE', label: 'Done', color: '#43C59E' },
];

export const STATUS_META = STATUS_LIST.reduce((acc, s) => {
  acc[s.key] = s;
  return acc;
}, {});

export const PRIORITY_LIST = [
  { key: 'HIGH', label: 'High' },
  { key: 'MEDIUM', label: 'Medium' },
  { key: 'LOW', label: 'Low' },
];

const ACCENT_SWATCHES = [
  '#7C6CF2',
  '#5EA0F7',
  '#43C59E',
  '#E5B567',
  '#B18CF5',
  '#56B6C2',
];

export function projectColor(id) {
  const num = Number(id) || 0;
  return ACCENT_SWATCHES[Math.abs(num) % ACCENT_SWATCHES.length];
}

export function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatDueDate(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function toDateInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export function fromDateInputValue(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T12:00:00.000Z`);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function getDueState(iso, status) {
  if (!iso || status === 'DONE') return 'normal';
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const due = new Date(iso);
  due.setHours(0, 0, 0, 0);
  const diffDays = (due - now) / (1000 * 60 * 60 * 24);
  if (diffDays < 0) return 'overdue';
  if (diffDays <= 2) return 'soon';
  return 'normal';
}

export function relativeTime(iso) {
  if (!iso) return '';
  const date = new Date(iso);
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function Logo({ compact = false }) {
  return (
    <span className="brand-link">
      <span className="brand-mark" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="2.5" width="5" height="11" rx="1.5" fill="currentColor" fillOpacity="0.95" />
          <rect x="9" y="2.5" width="5" height="6.5" rx="1.5" fill="currentColor" fillOpacity="0.65" />
          <rect x="9" y="10.5" width="5" height="3" rx="1.2" fill="currentColor" fillOpacity="0.38" />
        </svg>
      </span>
      {!compact && <span>TASKFLOW</span>}
    </span>
  );
}

export function Avatar({ name, size = 26, id, title }) {
  const bg = projectColor(id ?? (name ? name.charCodeAt(0) : 0));
  return (
    <span
      className="avatar"
      title={title || name}
      style={{
        width: size,
        height: size,
        fontSize: Math.max(9, Math.round(size * 0.38)),
        background: bg,
      }}
    >
      {initials(name)}
    </span>
  );
}

export function PriorityBadge({ priority }) {
  const Icon =
    priority === 'HIGH' ? ArrowUp : priority === 'LOW' ? ArrowDown : Minus;
  const label =
    priority === 'HIGH' ? 'High' : priority === 'LOW' ? 'Low' : 'Medium';
  return (
    <span className={`badge badge-prio-${priority || 'MEDIUM'}`}>
      <Icon size={11} strokeWidth={2.5} />
      <span>{label}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.TODO;
  return (
    <span className={`badge badge-status badge-status-${meta.key}`}>
      <span className={`status-dot status-dot-${meta.key}`} />
      <span>{meta.label}</span>
    </span>
  );
}

export function HealthBadge({ healthKey, label, score }) {
  const key = healthKey || 'ON_TRACK';
  const text =
    label ||
    (key === 'DELAYED' ? 'Delayed' : key === 'AT_RISK' ? 'At Risk' : 'On Track');
  return (
    <span className={`badge badge-health badge-health-${key}`}>
      <span className={`health-dot health-dot-${key}`} />
      <span>{text}</span>
      {typeof score === 'number' && (
        <span className="health-score-inline">{score}</span>
      )}
    </span>
  );
}
