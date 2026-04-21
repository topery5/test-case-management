const db = require('../../config/database');

const list = async (req, res, next) => {
  try {
    const suites = await db('test_suites as ts')
      .leftJoin('users as u', 'ts.created_by', 'u.id')
      .where('ts.project_id', req.params.projectId)
      .select(
        'ts.*',
        'u.name as created_by_name',
        db.raw('(SELECT COUNT(*) FROM test_cases tc WHERE tc.suite_id = ts.id) as case_count')
      )
      .orderBy(['ts.position', 'ts.created_at']);
    res.json(suites);
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const { name, description, parent_id, position } = req.body;
    const [suite] = await db('test_suites')
      .insert({ project_id: req.params.projectId, name, description, parent_id, position: position || 0, created_by: req.user.id })
      .returning('*');
    res.status(201).json(suite);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const { name, description, position } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (position !== undefined) updates.position = position;

    const [suite] = await db('test_suites')
      .where({ id: req.params.suiteId, project_id: req.params.projectId })
      .update({ ...updates, updated_at: new Date() })
      .returning('*');
    if (!suite) return res.status(404).json({ error: 'Suite not found' });
    res.json(suite);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    // Move orphan cases to null suite
    await db('test_cases').where({ suite_id: req.params.suiteId }).update({ suite_id: null });
    await db('test_suites').where({ id: req.params.suiteId }).delete();
    res.json({ message: 'Suite deleted' });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, update, remove };
