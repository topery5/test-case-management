const db = require('../../config/database');

const getDashboard = async (req, res, next) => {
  try {
    const projectId = req.params.projectId;

    const [
      caseStats,
      executionStats,
      recentExecutions,
      topDefects,
      memberStats,
    ] = await Promise.all([
      // Test case counts by status
      db('test_cases').where({ project_id: projectId })
        .select('status', 'priority')
        .count('id as count')
        .groupBy('status', 'priority'),

      // Execution stats
      db('test_run_cases as trc')
        .join('test_executions as te', 'trc.execution_id', 'te.id')
        .where('te.project_id', projectId)
        .select('trc.status')
        .count('trc.id as count')
        .groupBy('trc.status'),

      // Recent executions
      db('test_executions as te')
        .leftJoin('users as u', 'te.created_by', 'u.id')
        .where('te.project_id', projectId)
        .select(
          'te.id', 'te.name', 'te.status', 'te.created_at', 'te.build_version',
          'u.name as created_by_name',
          db.raw("(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id) as total"),
          db.raw("(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id AND trc.status = 'passed') as passed"),
          db.raw("(SELECT COUNT(*) FROM test_run_cases trc WHERE trc.execution_id = te.id AND trc.status = 'failed') as failed"),
        )
        .orderBy('te.created_at', 'desc')
        .limit(5),

      // Bug summary
      db('bug_links').where({ project_id: projectId })
        .select('status')
        .count('id as count')
        .groupBy('status')
        .limit(10),

      // Member activity
      db('test_run_cases as trc')
        .join('test_executions as te', 'trc.execution_id', 'te.id')
        .join('users as u', 'trc.executed_by', 'u.id')
        .where('te.project_id', projectId)
        .whereNotNull('trc.executed_by')
        .select('u.id', 'u.name', 'u.avatar_url')
        .count('trc.id as executed_count')
        .groupBy('u.id', 'u.name', 'u.avatar_url')
        .orderBy('executed_count', 'desc')
        .limit(5),
    ]);

    // Aggregate case stats
    const totalCases = caseStats.reduce((sum, r) => sum + parseInt(r.count), 0);
    const casesByStatus = caseStats.reduce((acc, r) => { acc[r.status] = (acc[r.status] || 0) + parseInt(r.count); return acc; }, {});
    const casesByPriority = caseStats.reduce((acc, r) => { acc[r.priority] = (acc[r.priority] || 0) + parseInt(r.count); return acc; }, {});

    const execByStatus = executionStats.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {});
    const totalRunCases = executionStats.reduce((sum, r) => sum + parseInt(r.count), 0);
    const testedRunCases = totalRunCases - (execByStatus.untested || 0);
    const passRate = testedRunCases > 0 ? ((execByStatus.passed || 0) / testedRunCases * 100).toFixed(1) : 0;

    const execCount = await db('test_executions').where({ project_id: projectId }).count('id as count').first();

    res.json({
      testCases: { total: totalCases, ...casesByStatus, byPriority: casesByPriority },
      executions: { ...execByStatus, totalRunCases, testedRunCases, total: parseInt(execCount.count), passRate: parseFloat(passRate) },
      recentExecutions,
      bugs: topDefects.reduce((acc, r) => { acc[r.status] = parseInt(r.count); return acc; }, {}),
      totalBugs: topDefects.reduce((sum, r) => sum + parseInt(r.count), 0),
      teamActivity: memberStats,
    });
  } catch (err) {
    next(err);
  }
};

const getTrends = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const projectId = req.params.projectId;

    const trends = await db.raw(`
      SELECT
        DATE_TRUNC('day', te.created_at) as date,
        COUNT(CASE WHEN trc.status = 'passed' THEN 1 END) as passed,
        COUNT(CASE WHEN trc.status = 'failed' THEN 1 END) as failed,
        COUNT(CASE WHEN trc.status = 'blocked' THEN 1 END) as blocked,
        COUNT(trc.id) as total
      FROM test_executions te
      LEFT JOIN test_run_cases trc ON trc.execution_id = te.id
      WHERE te.project_id = ?
        AND te.created_at >= NOW() - INTERVAL '1 day' * ?
      GROUP BY DATE_TRUNC('day', te.created_at)
      ORDER BY date ASC
    `, [projectId, parseInt(days)]);

    res.json(trends.rows);
  } catch (err) {
    next(err);
  }
};

const getCoverage = async (req, res, next) => {
  try {
    const projectId = req.params.projectId;

    const suites = await db('test_suites as ts')
      .where('ts.project_id', projectId)
      .select(
        'ts.id', 'ts.name',
        db.raw('(SELECT COUNT(*) FROM test_cases tc WHERE tc.suite_id = ts.id) as total_cases'),
        db.raw("(SELECT COUNT(DISTINCT trc.test_case_id) FROM test_run_cases trc JOIN test_executions te ON te.id = trc.execution_id JOIN test_cases tc ON tc.id = trc.test_case_id WHERE tc.suite_id = ts.id AND te.project_id = ? AND trc.status NOT IN ('untested')) as executed_cases", [projectId]),
        db.raw("(SELECT COUNT(DISTINCT trc.test_case_id) FROM test_run_cases trc JOIN test_executions te ON te.id = trc.execution_id JOIN test_cases tc ON tc.id = trc.test_case_id WHERE tc.suite_id = ts.id AND te.project_id = ? AND trc.status = 'passed') as passed_cases", [projectId])
      );

    res.json(suites);
  } catch (err) {
    next(err);
  }
};

const getDefects = async (req, res, next) => {
  try {
    const { days = 30 } = req.query;
    const defects = await db('bug_links')
      .where({ project_id: req.params.projectId })
      .where('created_at', '>=', db.raw(`NOW() - INTERVAL '${parseInt(days)} days'`))
      .select('*')
      .orderBy('created_at', 'desc');
    res.json(defects);
  } catch (err) {
    next(err);
  }
};

module.exports = { getDashboard, getTrends, getCoverage, getDefects };
