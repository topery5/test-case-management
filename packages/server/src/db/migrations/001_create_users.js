/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.up = function (knex) {
  return knex.schema
    .createTable('users', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.string('email', 255).notNullable().unique();
      table.string('name', 255).notNullable();
      table.string('password_hash', 255).notNullable();
      table.string('avatar_url', 500);
      table.enum('role', ['super_admin', 'admin', 'manager', 'tester', 'viewer']).notNullable().defaultTo('tester');
      table.string('jira_account_id', 255);
      table.boolean('is_active').notNullable().defaultTo(true);
      table.timestamp('last_login_at');
      table.timestamps(true, true);
    })
    .createTable('api_tokens', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
      table.string('name', 255).notNullable();
      table.string('token_hash', 500).notNullable().unique();
      table.timestamp('last_used_at');
      table.timestamp('expires_at');
      table.timestamps(true, true);
    })
    .createTable('refresh_tokens', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('user_id').notNullable().references('id').inTable('users').onDelete('CASCADE');
      table.string('token_hash', 500).notNullable().unique();
      table.timestamp('expires_at').notNullable();
      table.boolean('revoked').notNullable().defaultTo(false);
      table.timestamps(true, true);
    });
};

/**
 * @param { import("knex").Knex } knex
 * @returns { Promise<void> }
 */
exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('refresh_tokens')
    .dropTableIfExists('api_tokens')
    .dropTableIfExists('users');
};
