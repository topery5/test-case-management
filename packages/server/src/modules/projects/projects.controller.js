const db = require('../../config/database');

const list = async (req, res, next) => {
  try {
    let query = db('projects as p')
      .leftJoin('project_members as pm', function () {
        this.on('pm.project_id', 'p.id').andOn('pm.user_id', db.raw('?', [req.user.id]));
      })
      .leftJoin('users as u', 'p.created_by', 'u.id')
      .select(
        'p.*',
        'u.name as created_by_name',
        db.raw('COALESCE(pm.role, ?) as user_role', ['viewer']),
        db.raw('(SELECT COUNT(*) FROM test_cases tc WHERE tc.project_id = p.id) as test_case_count'),
        db.raw('(SELECT COUNT(*) FROM test_executions te WHERE te.project_id = p.id) as execution_count')
      );

    if (req.user.role !== 'super_admin') {
      query = query.whereNotNull('pm.id');
    }

    const projects = await query.orderBy('p.created_at', 'desc');
    res.json(projects);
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

const create = async (req, res, next) => {
  try {
    const { name, slug, description, color, jira_project_key } = req.body;
    const [project] = await db('projects')
      .insert({ name, slug, description, color, jira_project_key, created_by: req.user.id })
      .returning('*');

    // Auto-add all users as project members with matching roles
    const allUsers = await db('users').select('id', 'role');
    const memberRows = allUsers.map(u => ({
      project_id: project.id,
      user_id: u.id,
      role: GLOBAL_TO_PROJECT_ROLE[u.role] || 'viewer',
    }));
    if (memberRows.length > 0) {
      await db('project_members').insert(memberRows).onConflict(['project_id', 'user_id']).ignore();
    }

    // Create default suite
    await db('test_suites').insert({ project_id: project.id, name: 'General', description: 'Default test suite', position: 0, created_by: req.user.id });

    res.status(201).json(project);
  } catch (err) {
    next(err);
  }
};

const get = async (req, res, next) => {
  try {
    const project = await db('projects as p')
      .leftJoin('users as u', 'p.created_by', 'u.id')
      .select('p.*', 'u.name as created_by_name')
      .where('p.id', req.params.projectId)
      .first();

    if (!project) return res.status(404).json({ error: 'Project not found' });

    const stats = await db('test_cases').where({ project_id: project.id }).count('id as count').first();
    project.test_case_count = parseInt(stats.count);
    project.user_role = req.projectRole;

    res.json(project);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const { name, description, color, jira_project_key, settings } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (color !== undefined) updates.color = color;
    if (jira_project_key !== undefined) updates.jira_project_key = jira_project_key;
    if (settings !== undefined) updates.settings = JSON.stringify(settings);

    const [project] = await db('projects')
      .where({ id: req.params.projectId })
      .update({ ...updates, updated_at: new Date() })
      .returning('*');

    res.json(project);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    await db('projects').where({ id: req.params.projectId }).delete();
    res.json({ message: 'Project deleted' });
  } catch (err) {
    next(err);
  }
};

const listMembers = async (req, res, next) => {
  try {
    const members = await db('project_members as pm')
      .join('users as u', 'pm.user_id', 'u.id')
      .where('pm.project_id', req.params.projectId)
      .select('pm.id', 'pm.role', 'pm.created_at', 'u.id as user_id', 'u.name', 'u.email', 'u.avatar_url');
    res.json(members);
  } catch (err) {
    next(err);
  }
};

const addMember = async (req, res, next) => {
  try {
    const { userId, role } = req.body;
    const user = await db('users').where({ id: userId }).first();
    if (!user) return res.status(404).json({ error: 'User not found' });

    const [member] = await db('project_members')
      .insert({ project_id: req.params.projectId, user_id: userId, role })
      .returning('*');
    res.status(201).json(member);
  } catch (err) {
    if (err.code === '23505') return res.status(409).json({ error: 'User is already a project member' });
    next(err);
  }
};

const updateMember = async (req, res, next) => {
  try {
    const { role } = req.body;
    const [member] = await db('project_members')
      .where({ project_id: req.params.projectId, user_id: req.params.userId })
      .update({ role, updated_at: new Date() })
      .returning('*');
    if (!member) return res.status(404).json({ error: 'Member not found' });
    res.json(member);
  } catch (err) {
    next(err);
  }
};

const removeMember = async (req, res, next) => {
  try {
    await db('project_members')
      .where({ project_id: req.params.projectId, user_id: req.params.userId })
      .delete();
    res.json({ message: 'Member removed' });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, get, update, remove, listMembers, addMember, updateMember, removeMember };
