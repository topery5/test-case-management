const express = require('express');
const { body, param } = require('express-validator');
const { authenticate, requireRole, requireProjectAccess } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./projects.controller');

const router = express.Router();

router.use(authenticate);

router.get('/', ctrl.list);
router.post('/', [
  body('name').trim().notEmpty(),
  body('slug').trim().notEmpty().matches(/^[a-z0-9-]+$/),
], validate, ctrl.create);

router.get('/:projectId', requireProjectAccess(), ctrl.get);
router.put('/:projectId', requireProjectAccess('manager'), [
  body('name').optional().trim().notEmpty(),
], validate, ctrl.update);
router.delete('/:projectId', requireProjectAccess('admin'), ctrl.remove);

// Members
router.get('/:projectId/members', requireProjectAccess(), ctrl.listMembers);
router.post('/:projectId/members', requireProjectAccess('admin'), [
  body('userId').notEmpty().isUUID(),
  body('role').isIn(['admin', 'manager', 'tester', 'viewer']),
], validate, ctrl.addMember);
router.put('/:projectId/members/:userId', requireProjectAccess('admin'), [
  body('role').isIn(['admin', 'manager', 'tester', 'viewer']),
], validate, ctrl.updateMember);
router.delete('/:projectId/members/:userId', requireProjectAccess('admin'), ctrl.removeMember);

module.exports = router;
