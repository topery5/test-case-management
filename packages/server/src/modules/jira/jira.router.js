const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./jira.controller');

const { requireRole } = require('../../middleware/auth');

const router = express.Router();
router.use(authenticate);

router.get('/projects', requireRole('super_admin', 'admin'), ctrl.listJiraProjects);
router.post('/connect', requireRole('super_admin', 'admin'), [
  body('projectId').notEmpty().isUUID(),
  body('jiraBaseUrl').notEmpty().isURL(),
  body('userEmail').isEmail(),
  body('apiToken').notEmpty(),
  body('jiraProjectKey').optional(),
], validate, ctrl.connect);
router.delete('/disconnect/:projectId', requireRole('super_admin', 'admin'), ctrl.disconnect);
router.get('/issues', ctrl.searchIssues);
router.post('/issues', ctrl.createIssue);
router.post('/webhook', ctrl.handleWebhook);
router.get('/sync/:projectId', requireRole('super_admin', 'admin'), ctrl.syncProject);

router.post('/sync-plan/:projectId/:planId', ctrl.syncTestPlan);
router.post('/sync-case/:projectId/:caseId', ctrl.syncTestCase);
router.post('/sync-all-cases/:projectId', ctrl.syncAllCases);
router.post('/sync-execution/:projectId/:execId', ctrl.syncExecution);

module.exports = router;
