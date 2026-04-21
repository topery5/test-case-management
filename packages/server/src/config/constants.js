module.exports = {
  ROLES: {
    SUPER_ADMIN: 'super_admin',
    ADMIN: 'admin',
    MANAGER: 'manager',
    TESTER: 'tester',
    VIEWER: 'viewer',
  },

  PROJECT_ROLES: {
    ADMIN: 'admin',
    MANAGER: 'manager',
    TESTER: 'tester',
    VIEWER: 'viewer',
  },

  TEST_CASE_STATUS: {
    DRAFT: 'draft',
    ACTIVE: 'active',
    DEPRECATED: 'deprecated',
  },

  TEST_CASE_PRIORITY: {
    CRITICAL: 'critical',
    HIGH: 'high',
    MEDIUM: 'medium',
    LOW: 'low',
  },

  TEST_CASE_TYPE: {
    MANUAL: 'manual',
    AUTOMATED: 'automated',
  },

  EXECUTION_STATUS: {
    PENDING: 'pending',
    IN_PROGRESS: 'in_progress',
    COMPLETED: 'completed',
    ABORTED: 'aborted',
  },

  RUN_CASE_STATUS: {
    UNTESTED: 'untested',
    PASSED: 'passed',
    FAILED: 'failed',
    BLOCKED: 'blocked',
    SKIPPED: 'skipped',
    IN_PROGRESS: 'in_progress',
  },

  PLAN_STATUS: {
    DRAFT: 'draft',
    ACTIVE: 'active',
    COMPLETED: 'completed',
    ARCHIVED: 'archived',
  },
};
