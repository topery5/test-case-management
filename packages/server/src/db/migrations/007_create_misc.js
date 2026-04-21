exports.up = function (knex) {
  return knex.schema
    .createTable('bug_links', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.uuid('run_case_id').references('id').inTable('test_run_cases').onDelete('CASCADE');
      table.uuid('test_case_id').references('id').inTable('test_cases').onDelete('SET NULL');
      table.string('jira_issue_key', 50).notNullable();
      table.string('jira_issue_url', 500);
      table.string('issue_type', 100);
      table.string('summary', 500);
      table.string('status', 100);
      table.string('priority', 50);
      table.string('assignee', 255);
      table.string('reporter', 255);
      table.timestamp('synced_at');
      table.timestamps(true, true);
    })
    .createTable('attachments', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.string('entity_type', 50).notNullable(); // test_case, run_case
      table.uuid('entity_id').notNullable();
      table.string('filename', 255).notNullable();
      table.string('file_path', 500).notNullable();
      table.integer('file_size').notNullable();
      table.string('mime_type', 100);
      table.uuid('uploaded_by').references('id').inTable('users').onDelete('SET NULL');
      table.timestamps(true, true);
    })
    .createTable('audit_logs', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('user_id').references('id').inTable('users').onDelete('SET NULL');
      table.uuid('project_id').references('id').inTable('projects').onDelete('SET NULL');
      table.string('action', 100).notNullable();
      table.string('entity_type', 100).notNullable();
      table.uuid('entity_id');
      table.jsonb('old_value');
      table.jsonb('new_value');
      table.string('ip_address', 50);
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('audit_logs')
    .dropTableIfExists('attachments')
    .dropTableIfExists('bug_links');
};
