const db = require('../../config/database');

const list = async (req, res, next) => {
  try {
    const executions = await db('test_executions as te')
      .leftJoin('users as u', 'te.created_by', 'u.id')
      .leftJoin('test_plans as tp', 'te.plan_id', 'tp.id')
      .where('te.project_id', req.params.projectId)
      .select(
        'te.*', 'u.name as created_by_name', 'tp.name as plan_name',
        db.raw('(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id) as total_cases'),
        db.raw("(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id AND trc.status = 'passed') as passed"),
        db.raw("(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id AND trc.status = 'failed') as failed"),
      )
      .orderBy('te.created_at', 'desc');
    res.json(executions);
  } catch (err) {
    next(err);
  }
};

const create = async (req, res, next) => {
  try {
    const { name, description, plan_id, environment, build_version, assigned_to, caseIds, platforms } = req.body;
    const [exec] = await db('test_executions')
      .insert({ project_id: req.params.projectId, name, description, plan_id, environment: environment ? JSON.stringify(environment) : '{}', build_version, assigned_to, created_by: req.user.id, status: 'pending' })
      .returning('*');

    let casesToAdd = caseIds;
    if (!casesToAdd && plan_id) {
      casesToAdd = await db('test_plan_cases').where('plan_id', plan_id).pluck('test_case_id');
    }

    if (casesToAdd && casesToAdd.length > 0) {
      const platformList = Array.isArray(platforms) && platforms.length > 0 ? platforms : [null];
      const rows = [];
      let pos = 0;
      for (const caseId of casesToAdd) {
        for (const platform of platformList) {
          rows.push({ execution_id: exec.id, test_case_id: caseId, status: 'untested', position: pos++, platform });
        }
      }
      await db('test_run_cases').insert(rows);
    }

    res.status(201).json(exec);
  } catch (err) {
    next(err);
  }
};

const get = async (req, res, next) => {
  try {
    const exec = await db('test_executions as te')
      .leftJoin('users as u1', 'te.created_by', 'u1.id')
      .leftJoin('users as u2', 'te.assigned_to', 'u2.id')
      .leftJoin('test_plans as tp', 'te.plan_id', 'tp.id')
      .where('te.id', req.params.execId)
      .select('te.*', 'u1.name as created_by_name', 'u2.name as assigned_to_name', 'tp.name as plan_name')
      .first();

    if (!exec) return res.status(404).json({ error: 'Execution not found' });

    const statusCounts = await db('test_run_cases')
      .where('execution_id', exec.id)
      .select('status')
      .count('id as count')
      .groupBy('status');

    exec.status_summary = statusCounts.reduce((acc, row) => ({ ...acc, [row.status]: parseInt(row.count) }), {});
    res.json(exec);
  } catch (err) {
    next(err);
  }
};

const update = async (req, res, next) => {
  try {
    const { name, description, status, environment, build_version, assigned_to } = req.body;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (status !== undefined) {
      updates.status = status;
      if (status === 'in_progress' && !req.body.started_at) updates.started_at = new Date();
      if (['completed', 'aborted'].includes(status)) updates.completed_at = new Date();
    }
    if (environment !== undefined) updates.environment = JSON.stringify(environment);
    if (build_version !== undefined) updates.build_version = build_version;
    if (assigned_to !== undefined) updates.assigned_to = assigned_to;

    const [exec] = await db('test_executions')
      .where({ id: req.params.execId })
      .update({ ...updates, updated_at: new Date() })
      .returning('*');

    // Emit socket event
    const io = req.app.get('io');
    io.to(`project:${req.params.projectId}`).emit('execution:updated', { execId: exec.id, status: exec.status });

    res.json(exec);
  } catch (err) {
    next(err);
  }
};

const remove = async (req, res, next) => {
  try {
    await db('test_executions').where({ id: req.params.execId }).delete();
    res.json({ message: 'Execution deleted' });
  } catch (err) {
    next(err);
  }
};

const listRunCases = async (req, res, next) => {
  try {
    const cases = await db('test_run_cases as trc')
      .join('test_cases as tc', 'trc.test_case_id', 'tc.id')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .leftJoin('users as u', 'trc.assigned_to', 'u.id')
      .leftJoin('users as u2', 'trc.executed_by', 'u2.id')
      .where('trc.execution_id', req.params.execId)
      .select(
        'trc.*', 'tc.case_id', 'tc.title', 'tc.priority', 'tc.estimated_time', 'tc.suite_id',
        'ts.name as suite_name', 'u.name as assigned_to_name', 'u2.name as executed_by_name'
      )
      .orderBy('trc.position');

    // Fetch steps
    const testCaseIds = cases.map(c => c.test_case_id);
    const steps = await db('test_steps').whereIn('test_case_id', testCaseIds).orderBy('position');

    // Fetch step results
    const runCaseIds = cases.map(c => c.id);
    const stepResults = await db('test_run_step_results').whereIn('run_case_id', runCaseIds);

    // Assemble step structure into each runCase
    for (const rc of cases) {
      rc.steps = steps.filter(s => s.test_case_id === rc.test_case_id).map(step => {
        const sr = stepResults.find(res => res.step_id === step.id && res.run_case_id === rc.id) || {};
        return {
          id: step.id,
          position: step.position,
          action: step.action,
          expected_result: step.expected_result,
          status: sr.status || 'untested',
          actual_result: sr.actual_result || '',
          evidences: sr.evidences || [],
        };
      });
    }

    res.json(cases);
  } catch (err) {
    next(err);
  }
};

const updateRunCase = async (req, res, next) => {
  try {
    const { status, actual_result, comment, time_spent, evidences, step_results } = req.body;
    const isViewer = req.projectRole === 'viewer';
    const updates = { updated_at: new Date() };

    if (!isViewer) {
      if (status !== undefined) updates.status = status;
      if (time_spent !== undefined) updates.time_spent = time_spent;
    }
    if (actual_result !== undefined) updates.actual_result = actual_result;
    if (comment !== undefined) updates.comment = comment;
    if (evidences !== undefined) updates.evidences = JSON.stringify(evidences);

    if (!isViewer && status && status !== 'untested') {
      updates.executed_by = req.user.id;
      updates.executed_at = new Date();
    }

    const [runCase] = await db('test_run_cases')
      .where({ id: req.params.runCaseId, execution_id: req.params.execId })
      .update(updates)
      .returning('*');

    if (!runCase) return res.status(404).json({ error: 'Run case not found' });

    if (step_results && step_results.length > 0) {
      for (const sr of step_results) {
        const stepUpdate = {
          actual_result: sr.actual_result,
          comment: sr.comment,
          evidences: JSON.stringify(sr.evidences || []),
        };
        if (!isViewer) stepUpdate.status = sr.status;

        const existing = await db('test_run_step_results')
          .where({ run_case_id: runCase.id, step_id: sr.step_id })
          .first();

        if (existing) {
          await db('test_run_step_results').where({ id: existing.id }).update(stepUpdate);
        } else {
          await db('test_run_step_results').insert({
            run_case_id: runCase.id, step_id: sr.step_id,
            status: isViewer ? 'untested' : (sr.status || 'untested'),
            ...stepUpdate,
          });
        }
      }
    }

    // Emit socket update
    const io = req.app.get('io');
    io.to(`project:${req.params.projectId}`).emit('runcase:updated', { runCaseId: runCase.id, status: runCase.status });

    res.json(runCase);
  } catch (err) {
    next(err);
  }
};

const linkDefect = async (req, res, next) => {
  try {
    const { jiraIssueKey, summary, issueType, status, priority } = req.body;
    const runCase = await db('test_run_cases').where({ id: req.params.runCaseId }).first();
    if (!runCase) return res.status(404).json({ error: 'Run case not found' });

    // Update defect_keys on run case
    const currentKeys = runCase.defect_keys || [];
    if (!currentKeys.includes(jiraIssueKey)) {
      await db('test_run_cases').where({ id: runCase.id }).update({
        defect_keys: JSON.stringify([...currentKeys, jiraIssueKey])
      });
    }

    // Get Jira integration for URL
    const integration = await db('jira_integrations').where({ project_id: req.params.projectId, is_active: true }).first();

    const [bugLink] = await db('bug_links').insert({
      project_id: req.params.projectId,
      run_case_id: runCase.id,
      test_case_id: runCase.test_case_id,
      jira_issue_key: jiraIssueKey,
      jira_issue_url: integration ? `${integration.jira_base_url}/browse/${jiraIssueKey}` : null,
      summary: summary || `Linked from test run`,
      issue_type: issueType || 'Bug',
      status: status || 'Open',
      priority: priority || 'Medium',
      synced_at: new Date(),
    }).returning('*');

    res.status(201).json(bugLink);
  } catch (err) {
    next(err);
  }
};

const getReport = async (req, res, next) => {
  try {
    const exec = await db('test_executions').where({ id: req.params.execId }).first();
    if (!exec) return res.status(404).json({ error: 'Execution not found' });

    const cases = await db('test_run_cases as trc')
      .join('test_cases as tc', 'trc.test_case_id', 'tc.id')
      .leftJoin('test_suites as ts', 'tc.suite_id', 'ts.id')
      .where('trc.execution_id', exec.id)
      .select('trc.status', 'trc.time_spent', 'tc.priority', 'ts.name as suite_name');

    const statusSummary = cases.reduce((acc, c) => {
      acc[c.status] = (acc[c.status] || 0) + 1;
      return acc;
    }, {});

    const totalDuration = cases.reduce((sum, c) => sum + (c.time_spent || 0), 0);
    const total = cases.length;
    const passRate = total > 0 ? ((statusSummary.passed || 0) / total * 100).toFixed(1) : 0;

    const defects = await db('bug_links').where({ project_id: req.params.projectId }).count('id as count').first();

    res.json({
      execution: exec,
      summary: { total, ...statusSummary, passRate: parseFloat(passRate), totalDuration },
      byPriority: cases.reduce((acc, c) => { acc[c.priority] = (acc[c.priority] || 0) + 1; return acc; }, {}),
      bySuite: cases.reduce((acc, c) => {
        const suite = c.suite_name || 'Unsorted';
        if (!acc[suite]) acc[suite] = { total: 0, passed: 0, failed: 0 };
        acc[suite].total++;
        if (c.status === 'passed') acc[suite].passed++;
        if (c.status === 'failed') acc[suite].failed++;
        return acc;
      }, {}),
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { list, create, get, update, remove, listRunCases, updateRunCase, linkDefect, getReport };
