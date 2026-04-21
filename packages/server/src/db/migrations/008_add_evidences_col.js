exports.up = function (knex) {
  return knex.schema
    .alterTable('test_run_cases', (table) => {
      table.jsonb('evidences').defaultTo('[]');
    })
    .alterTable('test_run_step_results', (table) => {
      table.jsonb('evidences').defaultTo('[]');
    });
};

exports.down = function (knex) {
  return knex.schema
    .alterTable('test_run_cases', (table) => {
      table.dropColumn('evidences');
    })
    .alterTable('test_run_step_results', (table) => {
      table.dropColumn('evidences');
    });
};
