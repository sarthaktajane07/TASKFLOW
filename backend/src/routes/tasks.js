const express = require('express');
const { z } = require('zod');
const prisma = require('../prisma');
const { auth } = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

const updateTaskSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: z.string().datetime().nullable().optional(),
  assigneeId: z.number().int().nullable().optional(),
});

const commentSchema = z.object({ text: z.string().min(1).max(1000) });

// Loads the task and confirms the current user is a member of its project
async function loadTask(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid task id' });

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) return res.status(404).json({ error: 'Task not found' });

    const membership = await prisma.projectMember.findUnique({
      where: { userId_projectId: { userId: req.user.id, projectId: task.projectId } },
    });
    if (!membership) return res.status(403).json({ error: 'You are not a member of this project' });

    req.task = task;
    req.membership = membership;
    next();
  } catch (err) {
    next(err);
  }
}

// Get one task with comments and activity
router.get('/:id', loadTask, async (req, res, next) => {
  try {
    const task = await prisma.task.findUnique({
      where: { id: req.task.id },
      include: {
        assignee: { select: { id: true, name: true } },
        comments: {
          include: { user: { select: { id: true, name: true } } },
          orderBy: { createdAt: 'asc' },
        },
        activity: { orderBy: { createdAt: 'desc' } },
      },
    });
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

// Update a task; writes an activity log entry describing what changed
router.patch('/:id', loadTask, async (req, res, next) => {
  try {
    const data = updateTaskSchema.parse(req.body);

    if (data.assigneeId) {
      const isMember = await prisma.projectMember.findUnique({
        where: { userId_projectId: { userId: data.assigneeId, projectId: req.task.projectId } },
      });
      if (!isMember) return res.status(400).json({ error: 'Assignee must be a project member' });
    }

    const changes = [];
    if (data.status && data.status !== req.task.status) {
      changes.push(`Status: ${req.task.status} -> ${data.status}`);
    }
    if (data.priority && data.priority !== req.task.priority) {
      changes.push(`Priority: ${req.task.priority} -> ${data.priority}`);
    }
    if (data.assigneeId !== undefined && data.assigneeId !== req.task.assigneeId) {
      changes.push('Assignee changed');
    }
    if (data.title && data.title !== req.task.title) changes.push('Title edited');

    const task = await prisma.task.update({
      where: { id: req.task.id },
      data: {
        ...data,
        dueDate: data.dueDate === undefined ? undefined : data.dueDate ? new Date(data.dueDate) : null,
        activity: changes.length
          ? { create: changes.map((action) => ({ action, userId: req.user.id })) }
          : undefined,
      },
    });
    res.json({ task });
  } catch (err) {
    next(err);
  }
});

// Delete a task (project admins only)
router.delete('/:id', loadTask, async (req, res, next) => {
  try {
    if (req.membership.role !== 'ADMIN') {
      return res.status(403).json({ error: 'Only project admins can delete tasks' });
    }
    await prisma.task.delete({ where: { id: req.task.id } });
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

// Add a comment
router.post('/:id/comments', loadTask, async (req, res, next) => {
  try {
    const { text } = commentSchema.parse(req.body);
    const comment = await prisma.comment.create({
      data: { text, taskId: req.task.id, userId: req.user.id },
      include: { user: { select: { id: true, name: true } } },
    });
    res.status(201).json({ comment });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
