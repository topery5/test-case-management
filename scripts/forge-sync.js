const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function readEnv(filePath) {
  const env = {};
  const contents = fs.readFileSync(filePath, 'utf8');

  for (const rawLine of contents.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const value = line.slice(eq + 1).trim();
    env[key] = value;
  }

  return env;
}

function run(command, args, cwd) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.status !== 0) {
    throw new Error(`${command} failed with exit code ${result.status}`);
  }
}

function tryRun(command, args, cwd) {
  console.log(`\n> ${command} ${args.join(' ')}`);
  return spawnSync(command, args, {
    cwd,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
}

function main() {
  const repoRoot = path.resolve(__dirname, '..');
  const forgeRoot = path.join(repoRoot, 'qahive-forge');
  const envPath = path.join(repoRoot, '.env');
  const env = readEnv(envPath);

  const site = env.FORGE_SITE || 'testqa3213.atlassian.net';
  const environment = env.FORGE_ENV || 'development';

  if (!env.APP_BASE_URL) {
    throw new Error('APP_BASE_URL is missing in .env');
  }

  console.log(`Using APP_BASE_URL=${env.APP_BASE_URL}`);
  console.log(`Using FORGE_SITE=${site}`);
  console.log(`Using FORGE_ENV=${environment}`);

  run('npm', ['run', 'build'], forgeRoot);
  run('forge', ['deploy', '--non-interactive', '--environment', environment], forgeRoot);

  const upgrade = tryRun(
    'forge',
    [
      'install',
      '--non-interactive',
      '--upgrade',
      '--site',
      site,
      '--product',
      'jira',
      '--environment',
      environment,
    ],
    forgeRoot
  );

  if (upgrade.status === 0) {
    console.log('\nForge upgrade complete.');
    return;
  }

  console.log('\nUpgrade failed, trying fresh install...');
  run(
    'forge',
    [
      'install',
      '--non-interactive',
      '--site',
      site,
      '--product',
      'jira',
      '--environment',
      environment,
    ],
    forgeRoot
  );

  console.log('\nForge install complete.');
}

try {
  main();
} catch (error) {
  console.error(`\n${error.message}`);
  process.exit(1);
}
