exports.up = function (knex) {
  return knex.schema
    .createTable('test_executions', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.uuid('plan_id').references('id').inTable('test_plans').onDelete('SET NULL');
      table.string('name', 255).notNullable();
      table.text('description');
      table.enum('status', ['pending', 'in_progress', 'completed', 'aborted']).notNullable().defaultTo('pending');
      table.jsonb('environment').defaultTo('{}');
      table.string('build_version', 100);
      table.uuid('assigned_to').references('id').inTable('users').onDelete('SET NULL');
      table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
      table.timestamp('started_at');
      table.timestamp('completed_at');
      table.timestamps(true, true);
    })
    .createTable('test_run_cases', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('execution_id').notNullable().references('id').inTable('test_executions').onDelete('CASCADE');
      table.uuid('test_case_id').notNullable().references('id').inTable('test_cases').onDelete('CASCADE');
      table.uuid('assigned_to').references('id').inTable('users').onDelete('SET NULL');
      table.enum('status', ['untested', 'passed', 'failed', 'blocked', 'skipped', 'in_progress']).notNullable().defaultTo('untested');
      table.text('actual_result');
      table.text('comment');
      table.integer('time_spent').defaultTo(0); // seconds
      table.uuid('executed_by').references('id').inTable('users').onDelete('SET NULL');
      table.timestamp('executed_at');
      table.jsonb('defect_keys').defaultTo('[]');
      table.integer('position').notNullable().defaultTo(0);
      table.timestamps(true, true);
    })
    .createTable('test_run_step_results', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('run_case_id').notNullable().references('id').inTable('test_run_cases').onDelete('CASCADE');
      table.uuid('step_id').notNullable().references('id').inTable('test_steps').onDelete('CASCADE');
      table.enum('status', ['untested', 'passed', 'failed', 'blocked', 'skipped']).notNullable().defaultTo('untested');
      table.text('actual_result');
      table.text('comment');
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('test_run_step_results')
    .dropTableIfExists('test_run_cases')
    .dropTableIfExists('test_executions');
};
