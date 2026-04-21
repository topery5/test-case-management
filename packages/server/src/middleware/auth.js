const jwt = require('jsonwebtoken');
const db = require('../config/database');

const authenticate = async (req, res, next) => {
  try {
    let token;

    // Check Authorization header
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    // Check X-API-Token header (for API token auth)
    else if (req.headers['x-api-token']) {
      return await authenticateApiToken(req, res, next);
    }

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await db('users').where({ id: decoded.userId, is_active: true }).first();

    if (!user) {
      return res.status(401).json({ error: 'User not found or inactive' });
    }

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    };

    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ error: 'Invalid token' });
  }
};

const authenticateApiToken = async (req, res, next) => {
  const crypto = require('crypto');
  const rawToken = req.headers['x-api-token'];
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const apiToken = await db('api_tokens')
    .where({ token_hash: tokenHash })
    .whereNull('expires_at')
    .orWhere('expires_at', '>', new Date())
    .first();

  if (!apiToken) {
    return res.status(401).json({ error: 'Invalid API token' });
  }

  const user = await db('users').where({ id: apiToken.user_id, is_active: true }).first();
  if (!user) {
    return res.status(401).json({ error: 'User not found' });
  }

  await db('api_tokens').where({ id: apiToken.id }).update({ last_used_at: new Date() });

  req.user = { id: user.id, email: user.email, name: user.name, role: user.role };
  next();
};

// Check if user has global role
const requireRole = (...roles) => (req, res, next) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Insufficient permissions' });
  }
  next();
};

// Check if user has project access and optionally a specific project role
const requireProjectAccess = (minRole = null) => async (req, res, next) => {
  try {
    const projectId = req.params.projectId || req.params.id;
    if (!projectId) return next();

    // Super admin can access everything
    if (req.user.role === 'super_admin') {
      req.projectRole = 'admin';
      return next();
    }

    const membership = await db('project_members')
      .where({ project_id: projectId, user_id: req.user.id })
      .first();

    if (!membership) {
      return res.status(403).json({ error: 'Not a member of this project' });
    }

    const roleOrder = { admin: 4, manager: 3, tester: 2, viewer: 1 };

    if (minRole && roleOrder[membership.role] < roleOrder[minRole]) {
      return res.status(403).json({ error: `Requires ${minRole} role or higher` });
    }

    req.projectRole = membership.role;
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { authenticate, requireRole, requireProjectAccess };
