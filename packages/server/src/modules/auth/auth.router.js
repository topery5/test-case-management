const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../../middleware/validate');
const { authenticate } = require('../../middleware/auth');
const authController = require('./auth.controller');

const router = express.Router();

router.post('/register',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
    body('name').trim().notEmpty().withMessage('Name is required'),
  ],
  validate,
  authController.register
);

router.post('/login',
  [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty(),
  ],
  validate,
  authController.login
);

router.post('/refresh', authController.refresh);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.put('/me', authenticate, [
  body('name').optional().trim().notEmpty(),
  body('email').optional().isEmail().normalizeEmail(),
], validate, authController.updateMe);

router.post('/api-tokens', authenticate, [
  body('name').trim().notEmpty(),
], validate, authController.createApiToken);
router.get('/api-tokens', authenticate, authController.listApiTokens);
router.delete('/api-tokens/:tokenId', authenticate, authController.deleteApiToken);

router.get('/embed-token', authController.embedToken);

module.exports = router;
