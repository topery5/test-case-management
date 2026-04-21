const db = require('../../config/database');

const normalizeBaseUrl = (url) => {
  try {
    const parsed = new URL(url);
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return url.replace(/\/+$/, '');
  }
};

const getJiraClient = (integration) => {
  const headers = {
    'Authorization': `Basic ${Buffer.from(`${integration.user_email}:${integration.access_token_encrypted}`).toString('base64')}`,
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  };
  const baseUrl = normalizeBaseUrl(integration.jira_base_url);
  return { baseUrl, headers };
};

const jiraFetch = async (url, options = {}) => {
  const fetch = (await import('node-fetch')).default;
  const res = await fetch(url, options);
  const text = await res.text();
  console.log(`[Jira] ${options.method || 'GET'} ${url} → ${res.status}`, text.substring(0, 500));
  if (!res.ok) {
    throw Object.assign(new Error(`Jira API ${res.status}: ${text.substring(0, 300)}`), { status: res.status });
  }
  if (!text) return {};
  try { return JSON.parse(text); } catch { return {}; }
};

const listJiraProjects = async (req, res, next) => {
  try {
    const { projectId } = req.query;
    if (!projectId) return res.status(400).json({ error: 'projectId required' });

    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No Jira integration found for this project' });

    const { baseUrl, headers } = getJiraClient(integration);
    const data = await jiraFetch(`${baseUrl}/rest/api/3/project/search?maxResults=50`, { headers });
    res.json(data.values || data);
  } catch (err) {
    next(err);
  }
};

const connect = async (req, res, next) => {
  try {
    const { projectId, jiraBaseUrl: rawUrl, userEmail, apiToken, jiraProjectKey } = req.body;
    const jiraBaseUrl = normalizeBaseUrl(rawUrl);

    const testHeaders = {
      'Authorization': `Basic ${Buffer.from(`${userEmail}:${apiToken}`).toString('base64')}`,
      'Content-Type': 'application/json',
    };
    const fetch = (await import('node-fetch')).default;
    const testRes = await fetch(`${jiraBaseUrl}/rest/api/3/myself`, { headers: testHeaders });
    if (!testRes.ok) {
      return res.status(400).json({ error: 'Invalid Jira credentials. Please check your email and API token.' });
    }

    const existing = await db('jira_integrations').where({ project_id: projectId }).first();
    if (existing) {
      const [updated] = await db('jira_integrations').where({ id: existing.id }).update({
        jira_base_url: jiraBaseUrl, user_email: userEmail,
        access_token_encrypted: apiToken,
        jira_project_key: jiraProjectKey, is_active: true, updated_at: new Date(),
      }).returning('*');
      return res.json({ ...updated, access_token_encrypted: '***' });
    }

    const [integration] = await db('jira_integrations').insert({
      project_id: projectId, jira_base_url: jiraBaseUrl, user_email: userEmail,
      access_token_encrypted: apiToken, jira_project_key: jiraProjectKey, is_active: true,
    }).returning('*');

    res.status(201).json({ ...integration, access_token_encrypted: '***' });
  } catch (err) {
    next(err);
  }
};

const disconnect = async (req, res, next) => {
  try {
    await db('jira_integrations').where({ project_id: req.params.projectId }).update({ is_active: false });
    res.json({ message: 'Jira integration disconnected' });
  } catch (err) {
    next(err);
  }
};

const searchIssues = async (req, res, next) => {
  try {
    const { projectId, query, issueType } = req.query;
    if (!projectId) return res.status(400).json({ error: 'projectId required' });

    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const { baseUrl, headers } = getJiraClient(integration);
    const jql = [
      integration.jira_project_key ? `project = ${integration.jira_project_key}` : '',
      issueType ? `issuetype = "${issueType}"` : '',
      query ? `text ~ "${query}"` : '',
    ].filter(Boolean).join(' AND ') || 'ORDER BY created DESC';

    const data = await jiraFetch(
      `${baseUrl}/rest/api/3/search?jql=${encodeURIComponent(jql)}&maxResults=20&fields=summary,status,priority,issuetype,assignee`,
      { headers }
    );

    res.json(data.issues?.map((i) => ({
      key: i.key,
      id: i.id,
      summary: i.fields.summary,
      status: i.fields.status?.name,
      priority: i.fields.priority?.name,
      issueType: i.fields.issuetype?.name,
      assignee: i.fields.assignee?.displayName,
      url: `${baseUrl}/browse/${i.key}`,
    })) || []);
  } catch (err) {
    next(err);
  }
};

const createIssue = async (req, res, next) => {
  try {
    const { projectId, summary, description, issueType, priority } = req.body;

    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const { baseUrl, headers } = getJiraClient(integration);

    const issueData = {
      fields: {
        project: { key: integration.jira_project_key },
        summary,
        description: {
          type: 'doc', version: 1,
          content: [{ type: 'paragraph', content: [{ type: 'text', text: description || 'Created from Test Case Management System' }] }],
        },
        issuetype: { name: issueType || 'Bug' },
        priority: { name: priority || 'Medium' },
      },
    };

    const created = await jiraFetch(`${baseUrl}/rest/api/3/issue`, {
      method: 'POST',
      headers,
      body: JSON.stringify(issueData),
    });

    res.status(201).json({
      key: created.key,
      id: created.id,
      url: `${baseUrl}/browse/${created.key}`,
    });
  } catch (err) {
    next(err);
  }
};

const handleWebhook = async (req, res, next) => {
  try {
    // Process Jira webhook events
    const { webhookEvent, issue } = req.body;
    if (!issue) return res.json({ received: true });

    if (['jira:issue_updated', 'jira:issue_deleted'].includes(webhookEvent)) {
      await db('bug_links')
        .where({ jira_issue_key: issue.key })
        .update({
          status: issue.fields?.status?.name,
          assignee: issue.fields?.assignee?.displayName,
          synced_at: new Date(),
        });
    }

    res.json({ received: true });
  } catch (err) {
    next(err);
  }
};

const syncProject = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    // Sync all bug links
    const bugLinks = await db('bug_links').where({ project_id: projectId }).distinct('jira_issue_key');
    const { baseUrl, headers } = getJiraClient(integration);
    let synced = 0;

    for (const bug of bugLinks) {
      try {
        const issue = await jiraFetch(`${baseUrl}/rest/api/3/issue/${bug.jira_issue_key}?fields=status,priority,assignee,summary`, { headers });
        await db('bug_links').where({ project_id: projectId, jira_issue_key: bug.jira_issue_key }).update({
          status: issue.fields?.status?.name,
          priority: issue.fields?.priority?.name,
          assignee: issue.fields?.assignee?.displayName,
          summary: issue.fields?.summary,
          synced_at: new Date(),
        });
        synced++;
      } catch {
        // Skip failed syncs
      }
    }

    await db('jira_integrations').where({ id: integration.id }).update({ last_synced_at: new Date() });
    res.json({ synced, total: bugLinks.length });
  } catch (err) {
    next(err);
  }
};

const resolveIssueType = async (baseUrl, headers, jiraProjectKey, preferred) => {
  try {
    const types = await jiraFetch(`${baseUrl}/rest/api/3/issuetype`, { headers });
    const list = Array.isArray(types) ? types : [];
    const match = list.find(t => t.name.toLowerCase() === preferred.toLowerCase() && !t.subtask);
    if (match) return { name: match.name };
    const story = list.find(t => t.name.toLowerCase() === 'story' && !t.subtask);
    if (story) return { name: story.name };
    const task = list.find(t => t.name.toLowerCase() === 'task' && !t.subtask);
    if (task) return { name: task.name };
    const fallback = list.find(t => !t.subtask);
    return { name: fallback?.name || 'Task' };
  } catch {
    return { name: preferred };
  }
};

const syncTestPlan = async (req, res, next) => {
  try {
    const { projectId, planId } = req.params;
    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const plan = await db('test_plans').where({ id: planId, project_id: projectId }).first();
    if (!plan) return res.status(404).json({ error: 'Test plan not found' });

    const { baseUrl, headers } = getJiraClient(integration);

    if (plan.jira_issue_key) {
      await jiraFetch(`${baseUrl}/rest/api/3/issue/${plan.jira_issue_key}`, {
        method: 'PUT', headers,
        body: JSON.stringify({
          fields: {
            summary: `[Test Plan] ${plan.name}`,
            description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: plan.description || `Test Plan: ${plan.name} | Status: ${plan.status}` }] }] },
          }
        }),
      });
      return res.json({ key: plan.jira_issue_key, action: 'updated' });
    }

    const issueType = await resolveIssueType(baseUrl, headers, integration.jira_project_key, 'Epic');

    const issueData = {
      fields: {
        project: { key: integration.jira_project_key },
        summary: `[Test Plan] ${plan.name}`,
        issuetype: issueType,
        description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: plan.description || `Test Plan: ${plan.name}` }] }] },
        labels: ['qahive', 'test-plan'],
      },
    };

    const created = await jiraFetch(`${baseUrl}/rest/api/3/issue`, { method: 'POST', headers, body: JSON.stringify(issueData) });
    if (!created.key) {
      return res.status(500).json({ error: 'Jira did not return an issue key', detail: JSON.stringify(created) });
    }
    await db('test_plans').where({ id: planId }).update({ jira_issue_key: created.key });

    res.status(201).json({ key: created.key, action: 'created', url: `${baseUrl}/browse/${created.key}` });
  } catch (err) {
    next(err);
  }
};

const syncTestCase = async (req, res, next) => {
  try {
    const { projectId, caseId } = req.params;
    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const tc = await db('test_cases as t')
      .leftJoin('test_suites as ts', 't.suite_id', 'ts.id')
      .where('t.id', caseId)
      .select('t.*', 'ts.name as suite_name')
      .first();
    if (!tc) return res.status(404).json({ error: 'Test case not found' });

    const steps = await db('test_steps').where({ test_case_id: caseId }).orderBy('position');
    const stepsText = steps.map((s, i) => `Step ${i + 1}: ${s.action}${s.expected_result ? ` → Expected: ${s.expected_result}` : ''}`).join('\n');
    const descText = [
      tc.description || '',
      tc.preconditions ? `\nPreconditions: ${tc.preconditions}` : '',
      `\nFeature: ${tc.suite_name || 'Uncategorized'}`,
      `Priority: ${tc.priority} | Type: ${tc.type} | ID: ${tc.case_id}`,
      steps.length > 0 ? `\n--- Test Steps ---\n${stepsText}` : '',
    ].filter(Boolean).join('\n');

    const { baseUrl, headers } = getJiraClient(integration);

    if (tc.jira_issue_key) {
      await jiraFetch(`${baseUrl}/rest/api/3/issue/${tc.jira_issue_key}`, {
        method: 'PUT', headers,
        body: JSON.stringify({
          fields: {
            summary: `[TC] ${tc.case_id} - ${tc.title}`,
            description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] },
          }
        }),
      });
      return res.json({ key: tc.jira_issue_key, action: 'updated' });
    }

    const planCase = await db('test_plan_cases as tpc')
      .join('test_plans as tp', 'tpc.plan_id', 'tp.id')
      .where('tpc.test_case_id', caseId)
      .whereNotNull('tp.jira_issue_key')
      .select('tp.jira_issue_key')
      .first();

    const issueType = await resolveIssueType(baseUrl, headers, integration.jira_project_key, 'Task');

    const fields = {
      project: { key: integration.jira_project_key },
      summary: `[TC] ${tc.case_id} - ${tc.title}`,
      issuetype: issueType,
      description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] },
      labels: ['qahive', 'test-case', tc.priority],
    };

    if (planCase?.jira_issue_key) {
      fields.parent = { key: planCase.jira_issue_key };
    }

    const created = await jiraFetch(`${baseUrl}/rest/api/3/issue`, { method: 'POST', headers, body: JSON.stringify({ fields }) });
    if (!created.key) {
      return res.status(500).json({ error: 'Jira did not return an issue key', detail: JSON.stringify(created) });
    }
    await db('test_cases').where({ id: caseId }).update({ jira_issue_key: created.key });

    res.status(201).json({ key: created.key, action: 'created', url: `${baseUrl}/browse/${created.key}` });
  } catch (err) {
    next(err);
  }
};

const syncAllCases = async (req, res, next) => {
  try {
    const { projectId } = req.params;
    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const cases = await db('test_cases as t')
      .leftJoin('test_suites as ts', 't.suite_id', 'ts.id')
      .where('t.project_id', projectId)
      .select('t.*', 'ts.name as suite_name')
      .orderBy('t.position');

    const { baseUrl, headers } = getJiraClient(integration);
    const issueType = await resolveIssueType(baseUrl, headers, integration.jira_project_key, 'Task');
    let created = 0, updated = 0, failed = 0;

    for (const tc of cases) {
      try {
        const steps = await db('test_steps').where({ test_case_id: tc.id }).orderBy('position');
        const stepsText = steps.map((s, i) => `Step ${i + 1}: ${s.action}${s.expected_result ? ` → Expected: ${s.expected_result}` : ''}`).join('\n');
        const descText = [
          tc.description || '',
          tc.preconditions ? `Preconditions: ${tc.preconditions}` : '',
          `Feature: ${tc.suite_name || 'Uncategorized'}`,
          `Priority: ${tc.priority} | Type: ${tc.type} | ID: ${tc.case_id}`,
          steps.length > 0 ? `\n--- Test Steps ---\n${stepsText}` : '',
        ].filter(Boolean).join('\n');

        if (tc.jira_issue_key) {
          await jiraFetch(`${baseUrl}/rest/api/3/issue/${tc.jira_issue_key}`, {
            method: 'PUT', headers,
            body: JSON.stringify({ fields: { summary: `[TC] ${tc.case_id} - ${tc.title}`, description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] } } }),
          });
          updated++;
        } else {
          const planCase = await db('test_plan_cases as tpc')
            .join('test_plans as tp', 'tpc.plan_id', 'tp.id')
            .where('tpc.test_case_id', tc.id)
            .whereNotNull('tp.jira_issue_key')
            .select('tp.jira_issue_key').first();

          const fields = {
            project: { key: integration.jira_project_key },
            summary: `[TC] ${tc.case_id} - ${tc.title}`,
            issuetype: issueType,
            description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] },
            labels: ['qahive', 'test-case', tc.priority],
          };
          if (planCase?.jira_issue_key) fields.parent = { key: planCase.jira_issue_key };

          const issue = await jiraFetch(`${baseUrl}/rest/api/3/issue`, { method: 'POST', headers, body: JSON.stringify({ fields }) });
          if (issue.key) {
            await db('test_cases').where({ id: tc.id }).update({ jira_issue_key: issue.key });
            created++;
          } else {
            failed++;
          }
        }
      } catch {
        failed++;
      }
    }

    res.json({ total: cases.length, created, updated, failed });
  } catch (err) {
    next(err);
  }
};

const syncExecution = async (req, res, next) => {
  try {
    const { projectId, execId } = req.params;
    const integration = await db('jira_integrations').where({ project_id: projectId, is_active: true }).first();
    if (!integration) return res.status(404).json({ error: 'No active Jira integration' });

    const exec = await db('test_executions').where({ id: execId, project_id: projectId }).first();
    if (!exec) return res.status(404).json({ error: 'Execution not found' });

    const runCases = await db('test_run_cases as trc')
      .join('test_cases as tc', 'trc.test_case_id', 'tc.id')
      .where('trc.execution_id', execId)
      .select('trc.*', 'tc.title', 'tc.case_id', 'tc.jira_issue_key as tc_jira_key');

    const total = runCases.length;
    const passed = runCases.filter(r => r.status === 'passed').length;
    const failed = runCases.filter(r => r.status === 'failed').length;
    const blocked = runCases.filter(r => r.status === 'blocked').length;
    const untested = runCases.filter(r => r.status === 'untested').length;
    const passRate = total > 0 ? Math.round(passed / total * 100) : 0;

    const resultsTable = runCases.map(rc => {
      const platform = rc.platform ? ` [${rc.platform}]` : '';
      return `${rc.status === 'passed' ? '✅' : rc.status === 'failed' ? '❌' : rc.status === 'blocked' ? '⚠️' : '⬜'} ${rc.case_id} - ${rc.title}${platform}: ${rc.status.toUpperCase()}`;
    }).join('\n');

    const descText = [
      `Execution: ${exec.name}`,
      `Status: ${exec.status} | Build: ${exec.build_version || 'N/A'}`,
      `Pass Rate: ${passRate}% (${passed}/${total})`,
      `Results: ${passed} passed, ${failed} failed, ${blocked} blocked, ${untested} untested`,
      `\n--- Results ---\n${resultsTable}`,
    ].join('\n');

    const { baseUrl, headers } = getJiraClient(integration);

    if (exec.jira_issue_key) {
      await jiraFetch(`${baseUrl}/rest/api/3/issue/${exec.jira_issue_key}`, {
        method: 'PUT', headers,
        body: JSON.stringify({ fields: { summary: `[Execution] ${exec.name} - ${passRate}% pass`, description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] } } }),
      });
      return res.json({ key: exec.jira_issue_key, action: 'updated' });
    }

    const issueType = await resolveIssueType(baseUrl, headers, integration.jira_project_key, 'Task');

    const fields = {
      project: { key: integration.jira_project_key },
      summary: `[Execution] ${exec.name} - ${passRate}% pass`,
      issuetype: issueType,
      description: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: descText }] }] },
      labels: ['qahive', 'test-execution'],
    };

    const created = await jiraFetch(`${baseUrl}/rest/api/3/issue`, { method: 'POST', headers, body: JSON.stringify({ fields }) });
    if (!created.key) {
      return res.status(500).json({ error: 'Jira did not return an issue key', detail: JSON.stringify(created) });
    }
    await db('test_executions').where({ id: execId }).update({ jira_issue_key: created.key });

    // Add comment on each linked test case issue
    for (const rc of runCases) {
      if (rc.tc_jira_key) {
        try {
          const platform = rc.platform ? ` [${rc.platform}]` : '';
          await jiraFetch(`${baseUrl}/rest/api/3/issue/${rc.tc_jira_key}/comment`, {
            method: 'POST', headers,
            body: JSON.stringify({ body: { type: 'doc', version: 1, content: [{ type: 'paragraph', content: [{ type: 'text', text: `QaHive Execution "${exec.name}"${platform}: ${rc.status.toUpperCase()}${rc.comment ? ` — ${rc.comment}` : ''}` }] }] } }),
          });
        } catch { /* skip */ }
      }
    }

    res.status(201).json({ key: created.key, action: 'created', url: `${baseUrl}/browse/${created.key}` });
  } catch (err) {
    next(err);
  }
};

module.exports = { listJiraProjects, connect, disconnect, searchIssues, createIssue, handleWebhook, syncProject, syncTestPlan, syncTestCase, syncAllCases, syncExecution };
