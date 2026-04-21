exports.up = function (knex) {
  return knex.schema
    .createTable('test_cases', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('suite_id').references('id').inTable('test_suites').onDelete('SET NULL');
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.string('title', 500).notNullable();
      table.text('description');
      table.text('preconditions');
      table.enum('priority', ['critical', 'high', 'medium', 'low']).notNullable().defaultTo('medium');
      table.enum('type', ['manual', 'automated']).notNullable().defaultTo('manual');
      table.enum('status', ['draft', 'active', 'deprecated']).notNullable().defaultTo('active');
      table.integer('estimated_time').defaultTo(0); // in minutes
      table.jsonb('labels').defaultTo('[]');
      table.jsonb('custom_fields').defaultTo('{}');
      table.integer('version').notNullable().defaultTo(1);
      table.string('case_id', 50); // eg. TC-001
      table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
      table.uuid('assigned_to').references('id').inTable('users').onDelete('SET NULL');
      table.string('jira_issue_key', 50);
      table.integer('position').notNullable().defaultTo(0);
      table.timestamps(true, true);
    })
    .createTable('test_steps', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('test_case_id').notNullable().references('id').inTable('test_cases').onDelete('CASCADE');
      table.integer('position').notNullable().defaultTo(0);
      table.text('action').notNullable();
      table.text('expected_result');
      table.text('data');
      table.timestamps(true, true);
    })
    .createTable('test_case_history', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('test_case_id').notNullable().references('id').inTable('test_cases').onDelete('CASCADE');
      table.uuid('changed_by').references('id').inTable('users').onDelete('SET NULL');
      table.string('action', 100).notNullable();
      table.jsonb('old_value');
      table.jsonb('new_value');
      table.integer('version').notNullable();
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('test_case_history')
    .dropTableIfExists('test_steps')
    .dropTableIfExists('test_cases');
};
