exports.up = function (knex) {
  return knex.schema.createTable('test_suites', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
    table.uuid('parent_id').references('id').inTable('test_suites').onDelete('CASCADE');
    table.string('name', 255).notNullable();
    table.text('description');
    table.integer('position').notNullable().defaultTo(0);
    table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
    table.timestamps(true, true);
  });
};

exports.down = function (knex) {
  return knex.schema.dropTableIfExists('test_suites');
};
