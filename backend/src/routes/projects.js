const express = require('express');
const { z } = require('zod');
const prisma = require('../prisma');
const { auth, requireProjectRole } = require('../middleware/auth');

const router = express.Router();
router.use(auth);

const STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'];
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

const projectSchema = z.object({ name: z.string().min(1).max(100) });
const inviteSchema = z.object({
  email: z.string().email(),
  role: z.enum(['ADMIN', 'MEMBER']).default('MEMBER'),
});
const createTaskSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
  status: z.enum(STATUSES).optional(),
  priority: z.enum(PRIORITIES).optional(),
  dueDate: z.string().datetime().optional(),
  assigneeId: z.number().int().nullable().optional(),
});

// Create a project: the creator becomes ADMIN
router.post('/', async (req, res, next) => {
  try {
    const { name } = projectSchema.parse(req.body);
    const project = await prisma.project.create({
      data: { name, members: { create: { userId: req.user.id, role: 'ADMIN' } } },
    });
    res.status(201).json({ project });
  } catch (err) {
    next(err);
  }
});

// List the current user's projects
router.get('/', async (req, res, next) => {
  try {
    const memberships = await prisma.projectMember.findMany({
      where: { userId: req.user.id },
      include: { project: true },
      orderBy: { id: 'desc' },
    });
    res.json({
      projects: memberships.map((m) => ({ ...m.project, role: m.role })),
    });
  } catch (err) {
    next(err);
  }
});

// List members of a project
router.get('/:id/members', requireProjectRole(), async (req, res, next) => {
  try {
    const members = await prisma.projectMember.findMany({
      where: { projectId: Number(req.params.id) },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
    res.json({
      members: members.map((m) => ({ ...m.user, role: m.role })),
    });
  } catch (err) {
    next(err);
  }
});

// Invite a user by email (admin only)
router.post('/:id/members', requireProjectRole('ADMIN'), async (req, res, next) => {
  try {
    const { email, role } = inviteSchema.parse(req.body);
    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return res.status(404).json({ error: 'No user with that email. Ask them to register first.' });

    const projectId = Number(req.params.id);
    const existing = await prisma.projectMember.findUnique({
      where: { userId_projectId: { userId: user.id, projectId } },
    });
    if (existing) return res.status(409).json({ error: 'User is already a member' });

    await prisma.projectMember.create({ data: { userId: user.id, projectId, role } });
    res.status(201).json({ member: { id: user.id, name: user.name, email: user.email, role } });
  } catch (err) {
    next(err);
  }
});

// Create a task in a project
router.post('/:id/tasks', requireProjectRole(), async (req, res, next) => {
  try {
    const data = createTaskSchema.parse(req.body);
    const projectId = Number(req.params.id);

    if (data.assigneeId) {
      const isMember = await prisma.projectMember.findUnique({
        where: { userId_projectId: { userId: data.assigneeId, projectId } },
      });
      if (!isMember) return res.status(400).json({ error: 'Assignee must be a project member' });
    }

    const task = await prisma.task.create({
      data: {
        ...data,
        dueDate: data.dueDate ? new Date(data.dueDate) : undefined,
        projectId,
        activity: { create: { action: 'Task created', userId: req.user.id } },
      },
    });
    res.status(201).json({ task });
  } catch (err) {
    next(err);
  }
});

// List tasks with filter, search and pagination
router.get('/:id/tasks', requireProjectRole(), async (req, res, next) => {
  try {
    const projectId = Number(req.params.id);
    const { status, assigneeId, search } = req.query;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));

    const where = { projectId };
    if (status && STATUSES.includes(status)) where.status = status;
    if (assigneeId) where.assigneeId = Number(assigneeId);
    if (search) where.title = { contains: String(search), mode: 'insensitive' };

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: { assignee: { select: { id: true, name: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.task.count({ where }),
    ]);

    res.json({ tasks, page, limit, total });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
