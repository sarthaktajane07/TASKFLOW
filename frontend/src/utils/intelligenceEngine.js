/**
 * TASKFLOW Intelligence Engine (Rule-Based v1)
 * --------------------------------------------
 * Transparent, deterministic scoring and analytics computed exclusively from
 * real project and task data returned by the backend API.
 *
 * The exported functions are intentionally pure and decoupled from React so a
 * future AI/LLM ranking or summarization provider can replace or augment them
 * without changing UI components.
 */

export const PRIORITY_EFFORT_HOURS = {
  HIGH: 4,
  MEDIUM: 2.5,
  LOW: 1,
};

const DAY_MS = 24 * 60 * 60 * 1000;

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function daysUntil(iso, reference = new Date()) {
  if (!iso) return null;
  const due = startOfDay(iso);
  const today = startOfDay(reference);
  if (Number.isNaN(due.getTime())) return null;
  return Math.round((due - today) / DAY_MS);
}

export function daysSince(iso, reference = new Date()) {
  if (!iso) return 0;
  const past = new Date(iso);
  if (Number.isNaN(past.getTime())) return 0;
  return Math.max(0, (reference.getTime() - past.getTime()) / DAY_MS);
}

/**
 * Estimates remaining effort in hours for incomplete tasks using priority
 * and current status weighting (since tasks do not yet have an explicit
 * effort field in the database).
 */
export function estimateTaskHours(task) {
  if (!task || task.status === 'DONE') return 0;
  const base = PRIORITY_EFFORT_HOURS[task.priority] ?? 2;
  const statusMultiplier =
    task.status === 'REVIEW' ? 0.25 : task.status === 'IN_PROGRESS' ? 0.6 : 1;
  return Math.round(base * statusMultiplier * 10) / 10;
}

export function estimateWorkload(tasks) {
  const active = tasks.filter((t) => t.status !== 'DONE');
  const totalHours = active.reduce((sum, t) => sum + estimateTaskHours(t), 0);
  const highHours = active
    .filter((t) => t.priority === 'HIGH')
    .reduce((sum, t) => sum + estimateTaskHours(t), 0);

  return {
    activeCount: active.length,
    totalHours: Math.round(totalHours * 10) / 10,
    highPriorityHours: Math.round(highHours * 10) / 10,
  };
}

/**
 * Smart Daily Planner — Transparent Rule-Based Ranking
 * Scores incomplete tasks using priority, due-date urgency, workflow momentum,
 * and staleness. Returns ordered tasks with score, tags, and explanation.
 */
export function rankTasksForToday(tasks, now = new Date()) {
  const activeTasks = tasks.filter((t) => t.status !== 'DONE');

  return activeTasks
    .map((task) => {
      let score = 0;
      const reasons = [];
      const tags = [];
      const breakdown = [];

      // 1. Priority weight
      if (task.priority === 'HIGH') {
        score += 35;
        breakdown.push({ factor: 'High priority', points: 35 });
        reasons.push('high priority');
        tags.push('High Priority');
      } else if (task.priority === 'MEDIUM') {
        score += 20;
        breakdown.push({ factor: 'Medium priority', points: 20 });
      } else {
        score += 8;
        breakdown.push({ factor: 'Low priority', points: 8 });
      }

      // 2. Due date urgency
      const dLeft = daysUntil(task.dueDate, now);
      if (dLeft !== null) {
        if (dLeft < 0) {
          score += 50;
          const late = Math.abs(dLeft);
          breakdown.push({ factor: `Overdue by ${late}d`, points: 50 });
          reasons.push(`overdue by ${late} day${late === 1 ? '' : 's'}`);
          tags.push('Overdue');
        } else if (dLeft === 0) {
          score += 42;
          breakdown.push({ factor: 'Due today', points: 42 });
          reasons.push('due today');
          tags.push('Due Today');
        } else if (dLeft <= 2) {
          score += 30;
          breakdown.push({ factor: `Due in ${dLeft}d`, points: 30 });
          reasons.push(`due in ${dLeft} day${dLeft === 1 ? '' : 's'}`);
          tags.push('Due Soon');
        } else if (dLeft <= 7) {
          score += 15;
          breakdown.push({ factor: `Due in ${dLeft}d`, points: 15 });
          reasons.push(`due in ${dLeft} days`);
        } else {
          score += 5;
          breakdown.push({ factor: 'Scheduled later', points: 5 });
        }
      }

      // 3. Status momentum (finish started work first)
      if (task.status === 'REVIEW') {
        score += 18;
        breakdown.push({ factor: 'In review (close to done)', points: 18 });
        reasons.push('close to completion in Review');
        tags.push('Quick Win');
      } else if (task.status === 'IN_PROGRESS') {
        score += 14;
        breakdown.push({ factor: 'Already in progress', points: 14 });
        reasons.push('already in progress');
        tags.push('In Progress');
      }

      // 4. Staleness penalty/boost (surface neglected active items)
      const idleDays = daysSince(task.updatedAt || task.createdAt, now);
      if (idleDays >= 5 && task.status !== 'TODO') {
        score += 10;
        breakdown.push({ factor: `No updates for ${Math.floor(idleDays)}d`, points: 10 });
        reasons.push(`untouched for ${Math.floor(idleDays)} days`);
      }

      const estimatedHours = estimateTaskHours(task);
      const explanation =
        reasons.length > 0
          ? `Recommended because it is ${reasons.slice(0, 3).join(', ')}.`
          : 'Scheduled in your backlog with no urgent deadline yet.';

      return {
        ...task,
        score,
        estimatedHours,
        explanation,
        tags,
        breakdown,
        daysLeft: dLeft,
      };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.daysLeft !== null && b.daysLeft !== null) return a.daysLeft - b.daysLeft;
      if (a.daysLeft !== null) return -1;
      if (b.daysLeft !== null) return 1;
      return new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt);
    });
}

/**
 * Project Health Engine
 * Status: 'On Track' | 'At Risk' | 'Delayed'
 * Derived solely from real task statuses, due dates, and update timestamps.
 */
export function computeProjectHealth(project, tasks, now = new Date()) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'DONE').length;
  const active = tasks.filter((t) => t.status !== 'DONE');
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  const overdue = active.filter((t) => {
    const d = daysUntil(t.dueDate, now);
    return d !== null && d < 0;
  });

  const dueSoon = active.filter((t) => {
    const d = daysUntil(t.dueDate, now);
    return d !== null && d >= 0 && d <= 3;
  });

  const stalled = active.filter(
    (t) =>
      (t.status === 'IN_PROGRESS' || t.status === 'REVIEW') &&
      daysSince(t.updatedAt || t.createdAt, now) >= 3
  );

  const highOpen = active.filter((t) => t.priority === 'HIGH');

  let score = 100;
  score -= Math.min(45, overdue.length * 18);
  score -= Math.min(24, dueSoon.length * 8);
  score -= Math.min(20, stalled.length * 7);
  if (total >= 3 && completionRate < 25) score -= 10;
  score = Math.max(0, Math.min(100, score));

  let status = 'On Track';
  let key = 'ON_TRACK';
  if (overdue.length >= 2 || score < 55) {
    status = 'Delayed';
    key = 'DELAYED';
  } else if (overdue.length === 1 || dueSoon.length >= 2 || stalled.length >= 2 || score < 80) {
    status = 'At Risk';
    key = 'AT_RISK';
  }

  const reasons = [];
  if (total === 0) {
    reasons.push('No tasks created yet — ready for planning.');
  } else {
    if (overdue.length > 0) {
      reasons.push(`${overdue.length} overdue task${overdue.length === 1 ? '' : 's'} past due date.`);
    }
    if (dueSoon.length > 0) {
      reasons.push(`${dueSoon.length} task${dueSoon.length === 1 ? '' : 's'} due within 3 days.`);
    }
    if (stalled.length > 0) {
      reasons.push(`${stalled.length} active task${stalled.length === 1 ? '' : 's'} with no updates in 3+ days.`);
    }
    if (overdue.length === 0 && dueSoon.length === 0 && stalled.length === 0) {
      reasons.push(
        done === total
          ? 'All project tasks are completed.'
          : `${completionRate}% complete with no overdue or stalled tasks.`
      );
    }
  }

  return {
    projectId: project.id,
    projectName: project.name,
    status,
    key,
    score,
    total,
    done,
    activeCount: active.length,
    overdueCount: overdue.length,
    dueSoonCount: dueSoon.length,
    stalledCount: stalled.length,
    highOpenCount: highOpen.length,
    completionRate,
    reasons,
  };
}

/**
 * Blocker Radar
 * Surfaces overdue tasks, approaching deadlines, stalled/blocked work signals,
 * and projects at risk of missing deadlines, each with a concrete suggestion.
 */
export function detectBlockers(tasks, projects, healthByProject, now = new Date()) {
  const active = tasks.filter((t) => t.status !== 'DONE');

  const overdue = active
    .filter((t) => {
      const d = daysUntil(t.dueDate, now);
      return d !== null && d < 0;
    })
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .map((t) => {
      const late = Math.abs(daysUntil(t.dueDate, now));
      return {
        ...t,
        daysLate: late,
        severity: 'high',
        reason: `Overdue by ${late} day${late === 1 ? '' : 's'}`,
        suggestion:
          t.status === 'REVIEW'
            ? 'Prioritize final review to close this overdue task today.'
            : 'Focus on this immediately or negotiate a revised due date.',
      };
    });

  const approaching = active
    .filter((t) => {
      const d = daysUntil(t.dueDate, now);
      return d !== null && d >= 0 && d <= 3;
    })
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .map((t) => {
      const d = daysUntil(t.dueDate, now);
      return {
        ...t,
        daysLeft: d,
        severity: 'medium',
        reason: d === 0 ? 'Due today' : `Due in ${d} day${d === 1 ? '' : 's'}`,
        suggestion: !t.assignee
          ? 'Assign an owner right away so this deadline is not missed.'
          : 'Schedule a dedicated focus session before the deadline.',
      };
    });

  const stalled = active
    .filter((t) => {
      const idle = daysSince(t.updatedAt || t.createdAt, now);
      const isStalledActive =
        (t.status === 'IN_PROGRESS' || t.status === 'REVIEW') && idle >= 3;
      const isUnassignedHigh = t.priority === 'HIGH' && !t.assignee;
      return isStalledActive || isUnassignedHigh;
    })
    .map((t) => {
      const idle = Math.floor(daysSince(t.updatedAt || t.createdAt, now));
      const unassignedHigh = t.priority === 'HIGH' && !t.assignee;
      return {
        ...t,
        idleDays: idle,
        severity: unassignedHigh ? 'high' : 'medium',
        reason: unassignedHigh
          ? 'High-priority task has no assignee'
          : `No updates in ${idle} day${idle === 1 ? '' : 's'} (${t.status.replace('_', ' ')})`,
        suggestion: unassignedHigh
          ? 'Assign a team member on the board to unblock execution.'
          : 'Check for hidden blockers, split into smaller steps, or post a status comment.',
      };
    });

  const atRiskProjects = projects
    .map((p) => healthByProject[p.id])
    .filter((h) => h && (h.key === 'AT_RISK' || h.key === 'DELAYED'))
    .sort((a, b) => a.score - b.score)
    .map((h) => ({
      ...h,
      suggestion:
        h.overdueCount > 0
          ? `Resolve ${h.overdueCount} overdue task${h.overdueCount === 1 ? '' : 's'} to restore project health.`
          : 'Follow up on approaching deadlines and stalled items.',
    }));

  const totalAlerts =
    overdue.length + approaching.length + stalled.length + atRiskProjects.length;

  return {
    overdue,
    approaching,
    stalled,
    atRiskProjects,
    totalAlerts,
  };
}

/**
 * Daily Summary Generator
 */
export function buildDailySummary(user, tasks, projects, healthByProject, now = new Date()) {
  const firstName = user?.name ? user.name.trim().split(/\s+/)[0] : 'there';
  const hour = now.getHours();
  const greeting =
    hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  const active = tasks.filter((t) => t.status !== 'DONE');
  const overdueCount = active.filter((t) => {
    const d = daysUntil(t.dueDate, now);
    return d !== null && d < 0;
  }).length;
  const dueTodayCount = active.filter((t) => daysUntil(t.dueDate, now) === 0).length;
  const highCount = active.filter((t) => t.priority === 'HIGH').length;
  const workload = estimateWorkload(tasks);

  const healthValues = Object.values(healthByProject);
  const delayedProjects = healthValues.filter((h) => h.key === 'DELAYED').length;
  const atRiskProjects = healthValues.filter((h) => h.key === 'AT_RISK').length;

  let headline = '';
  if (tasks.length === 0) {
    headline = 'Your workspace is clear. Create a project and add tasks to unlock smart recommendations.';
  } else if (overdueCount > 0) {
    headline = `You have ${overdueCount} overdue task${overdueCount === 1 ? '' : 's'} and ${dueTodayCount} due today. Start with the top-ranked items below to regain momentum.`;
  } else if (dueTodayCount > 0) {
    headline = `You have ${dueTodayCount} task${dueTodayCount === 1 ? '' : 's'} due today and ${highCount} high-priority item${highCount === 1 ? '' : 's'} open. Focusing on your top picks keeps everything on schedule.`;
  } else if (active.length === 0) {
    headline = 'All current tasks are completed. Great job keeping your projects clean.';
  } else {
    headline = `You have ${active.length} active task${active.length === 1 ? '' : 's'} (${highCount} high priority) with ~${workload.totalHours}h estimated remaining work. No overdue items.`;
  }

  return {
    greeting: `${greeting}, ${firstName}`,
    headline,
    overdueCount,
    dueTodayCount,
    highCount,
    activeCount: active.length,
    delayedProjects,
    atRiskProjects,
    workload,
    projectCount: projects.length,
  };
}

/**
 * Productivity Analytics Engine — 100% real data
 */
export function computeAnalytics(tasks, projects, now = new Date()) {
  const doneTasks = tasks.filter((t) => t.status === 'DONE');

  // 1. Tasks completed over the last 14 days (using updatedAt)
  const completedOverTime = [];
  for (let i = 13; i >= 0; i--) {
    const day = startOfDay(new Date(now.getTime() - i * DAY_MS));
    const key = day.toISOString().slice(0, 10);
    const label = day.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    const count = doneTasks.filter((t) => {
      const ref = t.updatedAt || t.createdAt;
      return ref && startOfDay(ref).toISOString().slice(0, 10) === key;
    }).length;
    completedOverTime.push({ key, label, count });
  }

  // 2. Planned vs Completed by project
  const plannedVsCompleted = projects.map((p) => {
    const pTasks = tasks.filter((t) => t.projectId === p.id);
    const completed = pTasks.filter((t) => t.status === 'DONE').length;
    return {
      id: p.id,
      name: p.name.length > 14 ? `${p.name.slice(0, 13)}…` : p.name,
      fullName: p.name,
      planned: pTasks.length,
      completed,
    };
  });

  // 3. On-time completion percentage
  const doneWithDue = doneTasks.filter((t) => t.dueDate);
  const doneOnTime = doneWithDue.filter(
    (t) => startOfDay(t.updatedAt || t.createdAt) <= startOfDay(t.dueDate)
  );
  const onTimeRate =
    doneWithDue.length > 0
      ? Math.round((doneOnTime.length / doneWithDue.length) * 100)
      : null;

  // 4. Average task completion time (hours)
  let avgCompletionHours = null;
  if (doneTasks.length > 0) {
    const totalMs = doneTasks.reduce((sum, t) => {
      const start = new Date(t.createdAt).getTime();
      const end = new Date(t.updatedAt || t.createdAt).getTime();
      return sum + Math.max(0, end - start);
    }, 0);
    avgCompletionHours = Math.round((totalMs / doneTasks.length / (1000 * 60 * 60)) * 10) / 10;
  }

  // 5. Priority distribution (all tasks)
  const priorityDistribution = [
    {
      key: 'HIGH',
      label: 'High',
      color: '#f26d6d',
      count: tasks.filter((t) => t.priority === 'HIGH').length,
    },
    {
      key: 'MEDIUM',
      label: 'Medium',
      color: '#e5b567',
      count: tasks.filter((t) => t.priority === 'MEDIUM').length,
    },
    {
      key: 'LOW',
      label: 'Low',
      color: '#43c59e',
      count: tasks.filter((t) => t.priority === 'LOW').length,
    },
  ];

  // 6. Weekly productivity trends (last 4 weeks)
  const weeklyTrends = [];
  for (let w = 3; w >= 0; w--) {
    const end = new Date(startOfDay(now).getTime() - w * 7 * DAY_MS + DAY_MS - 1);
    const start = new Date(startOfDay(now).getTime() - (w + 1) * 7 * DAY_MS + DAY_MS);
    const completed = doneTasks.filter((t) => {
      const ts = new Date(t.updatedAt || t.createdAt).getTime();
      return ts >= start.getTime() && ts <= end.getTime();
    }).length;
    const created = tasks.filter((t) => {
      const ts = new Date(t.createdAt).getTime();
      return ts >= start.getTime() && ts <= end.getTime();
    }).length;
    const label = w === 0 ? 'This week' : w === 1 ? 'Last week' : `${w}w ago`;
    weeklyTrends.push({ label, completed, created });
  }

  return {
    totalTasks: tasks.length,
    completedCount: doneTasks.length,
    completionRate:
      tasks.length > 0 ? Math.round((doneTasks.length / tasks.length) * 100) : 0,
    onTimeRate,
    onTimeSampleSize: doneWithDue.length,
    avgCompletionHours,
    completedOverTime,
    plannedVsCompleted,
    priorityDistribution,
    weeklyTrends,
  };
}

export function formatDurationHours(hours) {
  if (hours === null || hours === undefined) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))}m`;
  if (hours < 48) return `${hours.toFixed(1)}h`;
  return `${(hours / 24).toFixed(1)}d`;
}
