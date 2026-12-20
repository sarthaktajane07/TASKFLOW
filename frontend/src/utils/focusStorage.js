/**
 * Local persistence for Focus Mode checklists and Pomodoro session tracking.
 * Stored per-browser so no extra backend schema migrations are required.
 */

const SESSIONS_KEY = 'taskflow_focus_sessions_v1';
const CHECKLISTS_KEY = 'taskflow_focus_checklists_v1';

function readJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function getFocusSessions() {
  return readJson(SESSIONS_KEY, []);
}

export function recordFocusSession({ taskId, taskTitle, durationMinutes, mode = 'FOCUS' }) {
  const sessions = getFocusSessions();
  const entry = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    taskId: taskId || null,
    taskTitle: taskTitle || 'General Focus',
    durationMinutes,
    mode,
    completedAt: new Date().toISOString(),
  };
  const next = [entry, ...sessions].slice(0, 100);
  writeJson(SESSIONS_KEY, next);
  return next;
}

export function getTodayFocusStats(sessions = getFocusSessions()) {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayFocus = sessions.filter(
    (s) => s.mode === 'FOCUS' && s.completedAt && s.completedAt.slice(0, 10) === todayStr
  );
  const minutesToday = todayFocus.reduce((sum, s) => sum + (Number(s.durationMinutes) || 0), 0);
  return {
    sessionsToday: todayFocus.length,
    minutesToday,
    recent: sessions.slice(0, 6),
  };
}

export function getTaskChecklist(taskId) {
  if (!taskId) return [];
  const all = readJson(CHECKLISTS_KEY, {});
  return Array.isArray(all[String(taskId)]) ? all[String(taskId)] : [];
}

export function saveTaskChecklist(taskId, items) {
  if (!taskId) return;
  const all = readJson(CHECKLISTS_KEY, {});
  all[String(taskId)] = items;
  writeJson(CHECKLISTS_KEY, all);
}
