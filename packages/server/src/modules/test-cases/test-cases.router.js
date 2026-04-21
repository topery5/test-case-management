const express = require('express');
const { body } = require('express-validator');
const multer = require('multer');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./test-cases.controller');

const upload = multer({ dest: 'uploads/tmp/' });
const router = express.Router();

router.use('/:projectId/cases', authenticate, requireProjectAccess());

router.get('/:projectId/cases', ctrl.list);
router.post('/:projectId/cases', requireProjectAccess('tester'), [
  body('title').trim().notEmpty(),
  body('priority').optional().isIn(['critical', 'high', 'medium', 'low']),
  body('type').optional().isIn(['manual', 'automated']),
  body('status').optional().isIn(['draft', 'active', 'deprecated']),
], validate, ctrl.create);

router.get('/:projectId/cases/export', ctrl.exportCases);
router.post('/:projectId/cases/import', requireProjectAccess('tester'), upload.single('file'), ctrl.importCases);
router.post('/:projectId/cases/reindex', requireProjectAccess('tester'), ctrl.reindex);

router.get('/:projectId/cases/:caseId', ctrl.get);
router.put('/:projectId/cases/:caseId', requireProjectAccess('tester'), ctrl.update);
router.delete('/:projectId/cases/:caseId', requireProjectAccess('tester'), ctrl.remove);
router.post('/:projectId/cases/:caseId/clone', requireProjectAccess('tester'), ctrl.clone);
router.get('/:projectId/cases/:caseId/history', ctrl.history);

module.exports = router;
