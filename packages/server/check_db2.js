const { Client } = require('pg');

async function run() {
  const client = new Client({ connectionString: 'postgresql://localhost:5432/testcasedb' });
  await client.connect();

  const res = await client.query(`SELECT id, title, project_id FROM test_cases WHERE title ILIKE '%test%' LIMIT 5;`);
  console.log("Test Cases:", res.rows);
  
  await client.end();
}
run();
