const db = require('../../config/database');
const { paginate, paginatedResponse } = require('../../utils/pagination');

const list = async (req, res, next) => {
  try {
    const { page, limit, offset } = paginate(req.query);
    const { suite_id, status, priority, type, search, assigned_to, label } = req.query;

    let query = db('test_cases as tc')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .leftJoin('users as u1', 'tc.created_by', 'u1.id')
      .leftJoin('users as u2', 'tc.assigned_to', 'u2.id')
      .where('tc.project_id', req.params.projectId)
      .select(
        'tc.*',
        'ts.name as suite_name',
        'u1.name as created_by_name',
        'u2.name as assigned_to_name'
      );

    if (suite_id) query = query.where('tc.suite_id', suite_id);
    if (status) query = query.where('tc.status', status);
    if (priority) query = query.where('tc.priority', priority);
    if (type) query = query.where('tc.type', type);
    if (assigned_to) query = query.where('tc.assigned_to', assigned_to);
    if (search) query = query.whereILike('tc.title', `%${search}%`);
    if (label) query = query.whereRaw("tc.labels @> ?", [JSON.stringify([label])]);

    const countQuery = query.clone().clearSelect().count('tc.id as count').first();
    const [{ count }, rows] = await Promise.all([
      countQuery,
      query.orderBy('tc.position').orderBy('tc.created_at', 'desc').limit(limit).offset(offset),
    ]);

    res.json(paginatedResponse(rows, parseInt(count), page, limit));
  } catch (err) {
    next(err);
  }
};

async function generateCaseId(projectId, suiteId) {
  if (suiteId) {
    const suite = await db('test_suites').where({ id: suiteId }).first();
    if (suite) {
      const prefix = suite.name
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 3);
      const { count } = await db('test_cases')
        .where({ project_id: projectId, suite_id: suiteId })
        .count('id as count').first();
      return `TC-${prefix}-${String(parseInt(count) + 1).padStart(2, '0')}`;
    }
  }
  const { count } = await db('test_cases')
    .where({ project_id: projectId })
    .whereNull('suite_id')
    .count('id as count').first();
  return `TC-${String(parseInt(count) + 1).padStart(3, '0')}`;
}

const create = async (req, res, next) => {
  try {
    const { title, description, preconditions, priority, type, status, estimated_time, labels, custom_fields, suite_id, assigned_to, steps } = req.body;

    const caseId = await generateCaseId(req.params.projectId, suite_id);
    const { count: totalCount } = await db('test_cases').where({ project_id: req.params.projectId }).count('id as count').first();

    const [tc] = await db('test_cases')
      .insert({
        project_id: req.params.projectId, suite_id, title, description, preconditions,
        priority: priority || 'medium', type: type || 'manual', status: status || 'active',
        estimated_time, labels: labels ? JSON.stringify(labels) : '[]',
        custom_fields: custom_fields ? JSON.stringify(custom_fields) : '{}',
        case_id: caseId, created_by: req.user.id, assigned_to, position: parseInt(totalCount),
      })
      .returning('*');

    if (steps && steps.length > 0) {
      const stepRows = steps.map((s, i) => ({ test_case_id: tc.id, position: i, action: s.action, expected_result: s.expected_result, data: s.data }));
      await db('test_steps').insert(stepRows);
    }

    const fullCase = await getFullCase(tc.id);
    res.status(201).json(fullCase);
  } catch (err) {
    next(err);
  }
};

const get = async (req, res, next) => {
  try {
    const tc = await getFullCase(req.params.caseId);
    if (!tc) return res.status(404).json({ error: 'Test case not found' });
    res.json(tc);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const { steps, ...fields } = req.body;
    const existing = await db('test_cases').where({ id: req.params.caseId }).first();
    if (!existing) return res.status(404).json({ error: 'Test case not found' });

    const updates = {};
    const allowedFields = ['title', 'description', 'preconditions', 'priority', 'type', 'status', 'estimated_time', 'suite_id', 'assigned_to', 'jira_issue_key', 'labels', 'custom_fields'];
    for (const key of allowedFields) {
      if (fields[key] !== undefined) {
        updates[key] = key === 'labels' || key === 'custom_fields' ? JSON.stringify(fields[key]) : fields[key];
      }
    }

    if (fields.suite_id !== undefined && fields.suite_id !== existing.suite_id) {
      updates.case_id = await generateCaseId(existing.project_id, fields.suite_id || null);
    }

    updates.version = existing.version + 1;
    updates.updated_at = new Date();

    await db('test_case_history').insert({
      test_case_id: req.params.caseId, changed_by: req.user.id,
      action: 'updated', old_value: JSON.stringify(existing), new_value: JSON.stringify({ ...existing, ...updates }),
      version: updates.version,
    });

    await db('test_cases').where({ id: req.params.caseId }).update(updates);

    if (steps !== undefined) {
      await db('test_steps').where({ test_case_id: req.params.caseId }).delete();
      if (steps.length > 0) {
        await db('test_steps').insert(steps.map((s, i) => ({ test_case_id: req.params.caseId, position: i, action: s.action, expected_result: s.expected_result, data: s.data })));
      }
    }

    const fullCase = await getFullCase(req.params.caseId);
    res.json(fullCase);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    await db('test_cases').where({ id: req.params.caseId, project_id: req.params.projectId }).delete();
    res.json({ message: 'Test case deleted' });
  } catch (err) {
    next(err);
  }
};

const clone = async (req, res, next) => {
  try {
    const original = await db('test_cases').where({ id: req.params.caseId }).first();
    if (!original) return res.status(404).json({ error: 'Test case not found' });
    const steps = await db('test_steps').where({ test_case_id: req.params.caseId }).orderBy('position');

    const caseId = await generateCaseId(req.params.projectId, original.suite_id);
    const { count: totalCount } = await db('test_cases').where({ project_id: req.params.projectId }).count('id as count').first();

    const { id, created_at, updated_at, ...restFields } = original;
    const [newCase] = await db('test_cases').insert({ ...restFields, title: `${original.title} (Copy)`, case_id: caseId, created_by: req.user.id, version: 1, position: parseInt(totalCount) }).returning('*');

    if (steps.length > 0) {
      await db('test_steps').insert(steps.map(({ id, test_case_id, created_at, updated_at, ...s }) => ({ ...s, test_case_id: newCase.id })));
    }

    res.status(201).json(await getFullCase(newCase.id));
  } catch (err) {
    next(err);
  }
};

const history = async (req, res, next) => {
  try {
    const history = await db('test_case_history as h')
      .leftJoin('users as u', 'h.changed_by', 'u.id')
      .where('h.test_case_id', req.params.caseId)
      .select('h.*', 'u.name as changed_by_name')
      .orderBy('h.created_at', 'desc');
    res.json(history);
  } catch (err) {
    next(err);
  }
};

const exportCases = async (req, res, next) => {
  try {
    const cases = await db('test_cases as tc')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .where('tc.project_id', req.params.projectId)
      .select('tc.case_id', 'tc.title', 'tc.priority', 'tc.type', 'tc.status', 'tc.estimated_time', 'ts.name as suite', 'tc.description', 'tc.preconditions');

    const { stringify } = require('csv-stringify/sync');
    const csv = stringify(cases, { header: true });
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="test-cases.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

const importCases = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'File required' });
    const { parse } = require('csv-parse/sync');
    const fs = require('fs');
    const content = fs.readFileSync(req.file.path, 'utf-8');
    const records = parse(content, { columns: true, skip_empty_lines: true });

    const { count } = await db('test_cases').where({ project_id: req.params.projectId }).count('id as count').first();
    let counter = parseInt(count);

    const rows = records.map((r) => {
      counter++;
      return {
        project_id: req.params.projectId,
        title: r.title || r.Title,
        description: r.description || r.Description,
        preconditions: r.preconditions || r.Preconditions,
        priority: ['critical','high','medium','low'].includes(r.priority) ? r.priority : 'medium',
        type: ['manual','automated'].includes(r.type) ? r.type : 'manual',
        status: 'active',
        case_id: `TC-${String(counter).padStart(3, '0')}`,
        created_by: req.user.id,
        position: counter,
        labels: '[]',
        custom_fields: '{}',
      };
    });

    await db('test_cases').insert(rows);
    fs.unlinkSync(req.file.path);
    res.json({ imported: rows.length });
  } catch (err) {
    next(err);
  }
};

async function getFullCase(id) {
  const tc = await db('test_cases as tc')
    .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
    .leftJoin('users as u1', 'tc.created_by', 'u1.id')
    .leftJoin('users as u2', 'tc.assigned_to', 'u2.id')
    .where('tc.id', id)
    .select('tc.*', 'ts.name as suite_name', 'u1.name as created_by_name', 'u2.name as assigned_to_name')
    .first();
  if (!tc) return null;
  tc.steps = await db('test_steps').where({ test_case_id: id }).orderBy('position');
  return tc;
}

const reindex = async (req, res, next) => {
  try {
    const cases = await db('test_cases as tc')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .where('tc.project_id', req.params.projectId)
      .select('tc.id', 'tc.suite_id', 'ts.name as suite_name')
      .orderBy('tc.created_at');

    const counters = {};
    let uncatCounter = 0;

    for (const tc of cases) {
      let newCaseId;
      if (tc.suite_id && tc.suite_name) {
        const prefix = tc.suite_name.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 3);
        counters[prefix] = (counters[prefix] || 0) + 1;
        newCaseId = `TC-${prefix}-${String(counters[prefix]).padStart(2, '0')}`;
      } else {
        uncatCounter++;
        newCaseId = `TC-${String(uncatCounter).padStart(3, '0')}`;
      }
      await db('test_cases').where({ id: tc.id }).update({ case_id: newCaseId });
    }

    res.json({ message: 'Reindexed', total: cases.length });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, get, update, remove, clone, history, exportCases, importCases, reindex };
