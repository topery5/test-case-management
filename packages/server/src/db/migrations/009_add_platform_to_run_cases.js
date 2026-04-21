exports.up = function (knex) {
  return knex.schema.alterTable('test_run_cases', (table) => {
    table.string('platform', 50).nullable();
  });
};

exports.down = function (knex) {
  return knex.schema.alterTable('test_run_cases', (table) => {
    table.dropColumn('platform');
  });
};
