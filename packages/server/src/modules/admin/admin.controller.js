const bcrypt = require('bcryptjs');
const db = require('../../config/database');
const { paginate, paginatedResponse } = require('../../utils/pagination');

const listUsers = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const { search, role } = req.query;

    let query = db('users').select('id', 'email', 'name', 'role', 'avatar_url', 'is_active', 'last_login_at', 'created_at');
    if (search) query = query.whereILike('name', `%${search}%`).orWhereILike('email', `%${search}%`);
    if (role) query = query.where({ role });

    const [{ count }, users] = await Promise.all([
      query.clone().count('id as count').first(),
      query.orderBy('created_at', 'desc').limit(limit).offset(offset),
    ]);

    res.json(paginatedResponse(users, parseInt(count), page, limit));
  } catch (err) {
    next(err);
  }
};

const GLOBAL_TO_PROJECT_ROLE = {
  super_admin: 'admin',
  admin: 'admin',
  manager: 'manager',
  tester: 'tester',
  viewer: 'viewer',
};

const createUser = async (req, res, next) => {
  try {
    const { email, password, name, role } = req.body;
    const existing = await db('users').where({ email }).first();
    if (existing) return res.status(409).json({ error: 'Email already exists' });

    const password_hash = await bcrypt.hash(password, 12);
    const [user] = await db('users').insert({ email, name, password_hash, role }).returning(['id', 'email', 'name', 'role', 'created_at']);

    // Auto-add new user to all existing projects
    const projects = await db('projects').select('id');
    if (projects.length > 0) {
      const memberRows = projects.map(p => ({
        project_id: p.id,
        user_id: user.id,
        role: GLOBAL_TO_PROJECT_ROLE[role] || 'viewer',
      }));
      await db('project_members').insert(memberRows).onConflict(['project_id', 'user_id']).ignore();
    }

    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
};

const updateUser = async (req, res, next) => {
  try {
    const { name, email, role, is_active, avatar_url } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (email !== undefined) updates.email = email;
    if (role !== undefined) updates.role = role;
    if (is_active !== undefined) updates.is_active = is_active;
    if (avatar_url !== undefined) updates.avatar_url = avatar_url;

    const [user] = await db('users').where({ id: req.params.userId }).update({ ...updates, updated_at: new Date() }).returning(['id', 'email', 'name', 'role', 'is_active']);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json(user);
  } catch (err) {
    next(err);
  }
};

const deleteUser = async (req, res, next) => {
  try {
    if (req.params.userId === req.user.id) return res.status(400).json({ error: 'Cannot delete yourself' });
    await db('users').where({ id: req.params.userId }).delete();
    res.json({ message: 'User deleted' });
  } catch (err) {
    next(err);
  }
};

const getAuditLogs = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const logs = await db('audit_logs as al')
      .leftJoin('users as u', 'al.user_id', 'u.id')
      .select('al.*', 'u.name as user_name', 'u.email as user_email')
      .orderBy('al.created_at', 'desc')
      .limit(limit).offset(offset);

    const [{ count }] = await db('audit_logs').count('id as count');
    res.json(paginatedResponse(logs, parseInt(count), page, limit));
  } catch (err) {
    next(err);
  }
};

const getSystemStats = async (req, res, next) => {
  try {
    const [users, projects, testCases, executions] = await Promise.all([
      db('users').count('id as count').first(),
      db('projects').count('id as count').first(),
      db('test_cases').count('id as count').first(),
      db('test_executions').count('id as count').first(),
    ]);
    res.json({
      users: parseInt(users.count),
      projects: parseInt(projects.count),
      testCases: parseInt(testCases.count),
      executions: parseInt(executions.count),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { listUsers, createUser, updateUser, deleteUser, getAuditLogs, getSystemStats };
