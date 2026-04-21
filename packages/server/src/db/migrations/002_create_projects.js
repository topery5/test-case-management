exports.up = function (knex) {
  return knex.schema
    .createTable('projects', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.string('name', 255).notNullable();
      table.string('slug', 100).notNullable().unique();
      table.text('description');
      table.string('jira_project_key', 50);
      table.string('jira_project_id', 100);
      table.jsonb('settings').defaultTo('{}');
      table.string('color', 20).defaultTo('#6366f1');
      table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
      table.timestamps(true, true);
    })
    .createTable('project_members', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
      table.enum('role', ['admin', 'manager', 'tester', 'viewer']).notNullable().defaultTo('tester');
      table.timestamps(true, true);
      table.unique(['project_id', 'user_id']);
    })
    .createTable('jira_integrations', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.string('jira_base_url', 500).notNullable();
      table.string('jira_project_key', 50);
      table.text('access_token_encrypted');
      table.string('user_email', 255);
      table.text('webhook_secret');
      table.boolean('is_active').notNullable().defaultTo(true);
      table.timestamp('last_synced_at');
      table.timestamps(true, true);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('jira_integrations')
    .dropTableIfExists('project_members')
    .dropTableIfExists('projects');
};
