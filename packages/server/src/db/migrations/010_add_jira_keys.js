exports.up = function (knex) {
  return knex.schema
    .alterTable('test_plans', (table) => {
      table.string('jira_issue_key', 50);
    })
    .alterTable('test_executions', (table) => {
      table.string('jira_issue_key', 50);
    });
};

exports.down = function (knex) {
  return knex.schema
    .alterTable('test_plans', (table) => {
      table.dropColumn('jira_issue_key');
    })
    .alterTable('test_executions', (table) => {
      table.dropColumn('jira_issue_key');
    });
};
