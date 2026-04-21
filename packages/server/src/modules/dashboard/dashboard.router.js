const express = require('express');
const { authenticate, requireProjectAccess } = require('../../middleware/auth');
const ctrl = require('./dashboard.controller');

const router = express.Router();
router.use('/:projectId/dashboard', authenticate, requireProjectAccess());
router.use('/:projectId/reports', authenticate, requireProjectAccess());

router.get('/:projectId/dashboard', ctrl.getDashboard);
router.get('/:projectId/reports/trends', ctrl.getTrends);
router.get('/:projectId/reports/coverage', ctrl.getCoverage);
router.get('/:projectId/reports/defects', ctrl.getDefects);

module.exports = router;
