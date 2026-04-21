exports.up = function (knex) {
  return knex.schema
    .createTable('test_plans', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('project_id').notNullable().references('id').inTable('projects').onDelete('CASCADE');
      table.string('name', 255).notNullable();
      table.text('description');
      table.enum('status', ['draft', 'active', 'completed', 'archived']).notNullable().defaultTo('draft');
      table.date('start_date');
      table.date('end_date');
      table.string('version', 100);
      table.uuid('created_by').references('id').inTable('users').onDelete('SET NULL');
      table.timestamps(true, true);
    })
    .createTable('test_plan_cases', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.uuid('plan_id').notNullable().references('id').inTable('test_plans').onDelete('CASCADE');
      table.uuid('test_case_id').notNullable().references('id').inTable('test_cases').onDelete('CASCADE');
      table.integer('position').notNullable().defaultTo(0);
      table.timestamps(true, true);
      table.unique(['plan_id', 'test_case_id']);
    });
};

exports.down = function (knex) {
  return knex.schema
    .dropTableIfExists('test_plan_cases')
    .dropTableIfExists('test_plans');
};
