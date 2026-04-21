const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

exports.seed = async function (knex) {
  // Clean tables
  await knex('audit_logs').del();
  await knex('bug_links').del();
  await knex('test_run_step_results').del();
  await knex('test_run_cases').del();
  await knex('test_executions').del();
  await knex('test_plan_cases').del();
  await knex('test_plans').del();
  await knex('test_case_history').del();
  await knex('test_steps').del();
  await knex('test_cases').del();
  await knex('test_suites').del();
  await knex('project_members').del();
  await knex('jira_integrations').del();
  await knex('projects').del();
  await knex('refresh_tokens').del();
  await knex('api_tokens').del();
  await knex('users').del();

  const passwordHash = await bcrypt.hash('Admin@123', 12);

  const adminId = uuidv4();
  const managerId = uuidv4();
  const testerId = uuidv4();
  const viewerId = uuidv4();

  // Seed users
  await knex('users').insert([
    {
      id: adminId,
      email: 'admin@tcm.dev',
      name: 'Super Admin',
      password_hash: passwordHash,
      role: 'super_admin',
    },
    {
      id: managerId,
      email: 'manager@tcm.dev',
      name: 'Test Manager',
      password_hash: passwordHash,
      role: 'manager',
    },
    {
      id: testerId,
      email: 'tester@tcm.dev',
      name: 'QA Tester',
      password_hash: passwordHash,
      role: 'tester',
    },
    {
      id: viewerId,
      email: 'viewer@tcm.dev',
      name: 'Stakeholder',
      password_hash: passwordHash,
      role: 'viewer',
    },
  ]);

  const projectId = uuidv4();
  // Seed project
  await knex('projects').insert({
    id: projectId,
    name: 'E-Commerce Platform',
    slug: 'ecommerce-platform',
    description: 'End-to-end test suite for the main e-commerce application',
    color: '#6366f1',
    created_by: adminId,
  });

  // Seed project members
  await knex('project_members').insert([
    { project_id: projectId, user_id: adminId, role: 'admin' },
    { project_id: projectId, user_id: managerId, role: 'manager' },
    { project_id: projectId, user_id: testerId, role: 'tester' },
    { project_id: projectId, user_id: viewerId, role: 'viewer' },
  ]);

  // Seed test suites
  const suite1Id = uuidv4();
  const suite2Id = uuidv4();
  const suite3Id = uuidv4();

  await knex('test_suites').insert([
    { id: suite1Id, project_id: projectId, name: 'Authentication', description: 'Login, register, password reset flows', position: 0, created_by: managerId },
    { id: suite2Id, project_id: projectId, name: 'Shopping Cart', description: 'Add, remove, update cart operations', position: 1, created_by: managerId },
    { id: suite3Id, project_id: projectId, name: 'Checkout & Payment', description: 'Payment gateway integration tests', position: 2, created_by: managerId },
  ]);

  // Seed test cases
  const tc1Id = uuidv4(); const tc2Id = uuidv4(); const tc3Id = uuidv4();
  const tc4Id = uuidv4(); const tc5Id = uuidv4();

  await knex('test_cases').insert([
    {
      id: tc1Id, suite_id: suite1Id, project_id: projectId,
      title: 'User can login with valid credentials',
      description: 'Verify that a registered user can successfully log in.',
      preconditions: 'User account must exist in the system.',
      priority: 'critical', type: 'manual', status: 'active',
      estimated_time: 5, case_id: 'TC-001', position: 0, created_by: testerId,
      labels: JSON.stringify(['smoke', 'regression'])
    },
    {
      id: tc2Id, suite_id: suite1Id, project_id: projectId,
      title: 'Login fails with invalid password',
      description: 'Verify error message appears when wrong password is used.',
      preconditions: 'User account must exist.',
      priority: 'high', type: 'manual', status: 'active',
      estimated_time: 3, case_id: 'TC-002', position: 1, created_by: testerId,
      labels: JSON.stringify(['regression'])
    },
    {
      id: tc3Id, suite_id: suite2Id, project_id: projectId,
      title: 'Add product to cart',
      description: 'Verify that user can add a product to the shopping cart.',
      preconditions: 'User must be logged in. At least one product must be available.',
      priority: 'high', type: 'manual', status: 'active',
      estimated_time: 8, case_id: 'TC-003', position: 0, created_by: testerId,
      labels: JSON.stringify(['smoke', 'regression'])
    },
    {
      id: tc4Id, suite_id: suite3Id, project_id: projectId,
      title: 'Complete checkout with credit card',
      description: 'Verify the full checkout flow with a valid credit card.',
      preconditions: 'Cart must have at least one item. User must be on checkout page.',
      priority: 'critical', type: 'manual', status: 'active',
      estimated_time: 15, case_id: 'TC-004', position: 0, created_by: testerId,
      labels: JSON.stringify(['smoke'])
    },
    {
      id: tc5Id, suite_id: suite1Id, project_id: projectId,
      title: 'Password reset via email',
      description: 'Verify that users can reset their password using email.',
      preconditions: 'User must have a registered email.',
      priority: 'medium', type: 'manual', status: 'active',
      estimated_time: 10, case_id: 'TC-005', position: 2, created_by: testerId,
    },
  ]);

  // Seed test steps for TC-001
  await knex('test_steps').insert([
    { test_case_id: tc1Id, position: 0, action: 'Navigate to the login page', expected_result: 'Login form is displayed with email and password fields' },
    { test_case_id: tc1Id, position: 1, action: 'Enter valid email: admin@tcm.dev', expected_result: 'Email field accepts input without errors' },
    { test_case_id: tc1Id, position: 2, action: 'Enter valid password: Admin@123', expected_result: 'Password is masked with dots' },
    { test_case_id: tc1Id, position: 3, action: 'Click the "Login" button', expected_result: 'User is redirected to the dashboard' },
  ]);

  // Seed test plan
  const planId = uuidv4();
  await knex('test_plans').insert({
    id: planId,
    project_id: projectId,
    name: 'Q1 2026 Regression Suite',
    description: 'Full regression test plan for Q1 2026 release',
    status: 'active',
    start_date: '2026-01-01',
    end_date: '2026-03-31',
    version: 'v2.1.0',
    created_by: managerId,
  });

  await knex('test_plan_cases').insert([
    { plan_id: planId, test_case_id: tc1Id, position: 0 },
    { plan_id: planId, test_case_id: tc2Id, position: 1 },
    { plan_id: planId, test_case_id: tc3Id, position: 2 },
    { plan_id: planId, test_case_id: tc4Id, position: 3 },
  ]);

  // Seed test execution
  const execId = uuidv4();
  await knex('test_executions').insert({
    id: execId,
    project_id: projectId,
    plan_id: planId,
    name: 'Sprint 12 Smoke Test',
    description: 'Quick smoke test for Sprint 12 build',
    status: 'completed',
    environment: JSON.stringify({ name: 'Staging', url: 'https://staging.example.com', browser: 'Chrome 120', os: 'macOS' }),
    build_version: 'v2.1.0-beta.3',
    created_by: managerId,
    assigned_to: testerId,
    started_at: new Date(Date.now() - 3600000).toISOString(),
    completed_at: new Date().toISOString(),
  });

  // Seed run cases
  const rc1Id = uuidv4(); const rc2Id = uuidv4(); const rc3Id = uuidv4(); const rc4Id = uuidv4();
  await knex('test_run_cases').insert([
    { id: rc1Id, execution_id: execId, test_case_id: tc1Id, status: 'passed', actual_result: 'User logged in successfully and was redirected to dashboard.', time_spent: 240, executed_by: testerId, executed_at: new Date().toISOString(), position: 0 },
    { id: rc2Id, execution_id: execId, test_case_id: tc2Id, status: 'passed', actual_result: 'Error message "Invalid credentials" displayed correctly.', time_spent: 120, executed_by: testerId, executed_at: new Date().toISOString(), position: 1 },
    { id: rc3Id, execution_id: execId, test_case_id: tc3Id, status: 'failed', actual_result: 'Cart count did not update after adding product. Bug observed.', time_spent: 300, executed_by: testerId, executed_at: new Date().toISOString(), defect_keys: JSON.stringify(['ECOM-142']), position: 2 },
    { id: rc4Id, execution_id: execId, test_case_id: tc4Id, status: 'blocked', comment: 'Payment gateway service is down in staging environment.', time_spent: 60, executed_by: testerId, executed_at: new Date().toISOString(), position: 3 },
  ]);

  console.log('✅ Database seeded successfully!');
  console.log('');
  console.log('📧 Demo Accounts:');
  console.log('  admin@tcm.dev    | Admin@123 (Super Admin)');
  console.log('  manager@tcm.dev  | Admin@123 (Test Manager)');
  console.log('  tester@tcm.dev   | Admin@123 (QA Tester)');
  console.log('  viewer@tcm.dev   | Admin@123 (Viewer)');
};
