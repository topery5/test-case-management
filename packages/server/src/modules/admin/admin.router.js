const express = require('express');
const { body } = require('express-validator');
const { authenticate, requireRole } = require('../../middleware/auth');
const { validate } = require('../../middleware/validate');
const ctrl = require('./admin.controller');

const router = express.Router();
router.use(authenticate, requireRole('super_admin', 'admin'));

router.get('/users', ctrl.listUsers);
router.post('/users', [
  body('email').isEmail().normalizeEmail(),
  body('password').isLength({ min: 8 }),
  body('name').trim().notEmpty(),
  body('role').isIn(['super_admin', 'admin', 'manager', 'tester', 'viewer']),
], validate, ctrl.createUser);
router.put('/users/:userId', ctrl.updateUser);
router.delete('/users/:userId', ctrl.deleteUser);

router.get('/audit-logs', ctrl.getAuditLogs);
router.get('/stats', ctrl.getSystemStats);

module.exports = router;
