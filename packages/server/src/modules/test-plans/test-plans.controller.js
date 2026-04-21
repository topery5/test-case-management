const db = require('../../config/database');

const list = async (req, res, next) => {
  try {
    const plans = await db('test_plans as tp')
      .leftJoin('users as u', 'tp.created_by', 'u.id')
      .where('tp.project_id', req.params.projectId)
      .select(
        'tp.*', 'u.name as created_by_name',
        db.raw('(SELECT COUNT(*) FROM test_plan_cases tpc WHERE tpc.plan_id = tp.id) as case_count')
      )
      .orderBy('tp.created_at', 'desc');
    res.json(plans);
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const { name, description, status, start_date, end_date, version } = req.body;
    const [plan] = await db('test_plans')
      .insert({ project_id: req.params.projectId, name, description, status: status || 'draft', start_date, end_date, version, created_by: req.user.id })
      .returning('*');
    res.status(201).json(plan);
  } catch (err) {
    next(err);
  }
};

const get = async (req, res, next) => {
  try {
    const plan = await db('test_plans as tp')
      .leftJoin('users as u', 'tp.created_by', 'u.id')
      .where('tp.id', req.params.planId)
      .select('tp.*', 'u.name as created_by_name')
      .first();
    if (!plan) return res.status(404).json({ error: 'Plan not found' });

    plan.cases = await db('test_plan_cases as tpc')
      .join('test_cases as tc', 'tpc.test_case_id', 'tc.id')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .where('tpc.plan_id', plan.id)
      .select('tc.id', 'tc.case_id', 'tc.title', 'tc.priority', 'tc.status', 'ts.name as suite_name', 'tpc.position')
      .orderBy('tpc.position');

    res.json(plan);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const { name, description, status, start_date, end_date, version } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) updates.status = status;
    if (start_date !== undefined) updates.start_date = start_date;
    if (end_date !== undefined) updates.end_date = end_date;
    if (version !== undefined) updates.version = version;

    const [plan] = await db('test_plans')
      .where({ id: req.params.planId, project_id: req.params.projectId })
      .update({ ...updates, updated_at: new Date() })
      .returning('*');
    if (!plan) return res.status(404).json({ error: 'Plan not found' });
    res.json(plan);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    const deleted = await db('test_plans')
      .where({ id: req.params.planId, project_id: req.params.projectId })
      .delete();
    if (!deleted) return res.status(404).json({ error: 'Plan not found' });
    res.json({ message: 'Plan deleted' });
  } catch (err) {
    next(err);
  }
};

const addCases = async (req, res, next) => {
  try {
    const { caseIds } = req.body;
    if (!Array.isArray(caseIds) || caseIds.length === 0) {
      return res.status(400).json({ error: 'caseIds array required' });
    }

    const existing = await db('test_plan_cases').where('plan_id', req.params.planId).pluck('test_case_id');
    const newCases = caseIds.filter((id) => !existing.includes(id));

    const { count } = await db('test_plan_cases').where('plan_id', req.params.planId).count('id as count').first();
    let pos = parseInt(count);

    if (newCases.length > 0) {
      await db('test_plan_cases').insert(newCases.map((id) => ({ plan_id: req.params.planId, test_case_id: id, position: pos++ })));
    }

    res.json({ added: newCases.length, skipped: caseIds.length - newCases.length });
  } catch (err) {
    next(err);
  }
};

const removeCases = async (req, res, next) => {
  try {
    const { caseIds } = req.body;
    await db('test_plan_cases').where('plan_id', req.params.planId).whereIn('test_case_id', caseIds).delete();
    res.json({ removed: caseIds.length });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, get, update, remove, addCases, removeCases };
