const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

// Reads "Authorization: Bearer <token>", verifies it and attaches req.user
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Missing or invalid Authorization header' });
  }
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id };
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Checks the user belongs to the project (id from req.params[param]) and,
// optionally, has the required role. Attaches req.membership.
function requireProjectRole(role, param = 'id') {
  return async (req, res, next) => {
    try {
      const projectId = Number(req.params[param]);
      if (!Number.isInteger(projectId)) {
        return res.status(400).json({ error: 'Invalid project id' });
      }
      const membership = await prisma.projectMember.findUnique({
        where: { userId_projectId: { userId: req.user.id, projectId } },
      });
      if (!membership) {
        return res.status(403).json({ error: 'You are not a member of this project' });
      }
      if (role && membership.role !== role) {
        return res.status(403).json({ error: `Requires ${role} role` });
      }
      req.membership = membership;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { auth, requireProjectRole };
