const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

function readEnvValue(filePath, key) {
  const contents = fs.readFileSync(filePath, 'utf8');
  const line = contents
    .split(/\r?\n/)
    .find((entry) => entry.startsWith(`${key}=`));

  if (!line) {
    throw new Error(`${key} is missing in ${filePath}`);
  }

  return line.slice(key.length + 1).trim();
}

async function main() {
  const forgeRoot = path.resolve(__dirname, '..');
  const repoRoot = path.resolve(forgeRoot, '..');
  const envPath = path.join(repoRoot, '.env');
  const manifestPath = path.join(forgeRoot, 'manifest.yml');
  const srcPath = path.join(forgeRoot, 'src', 'app.js');
  const outPath = path.join(forgeRoot, 'static', 'qahive', 'app.js');

  const appBaseUrl = readEnvValue(envPath, 'APP_BASE_URL');

  const manifest = fs.readFileSync(manifestPath, 'utf8');
  const syncedManifest = manifest.replace(
    /https:\/\/(?!\*\.)[A-Za-z0-9.-]+\.ngrok-free\.app/g,
    appBaseUrl
  );

  if (manifest !== syncedManifest) {
    fs.writeFileSync(manifestPath, syncedManifest);
    console.log(`Synced manifest.yml to ${appBaseUrl}`);
  } else {
    console.log(`manifest.yml already uses ${appBaseUrl}`);
  }

  await esbuild.build({
    entryPoints: [srcPath],
    bundle: true,
    outfile: outPath,
    format: 'esm',
    target: 'es2020',
    define: {
      'process.env.APP_BASE_URL': JSON.stringify(appBaseUrl),
    },
  });

  console.log(`Built static/qahive/app.js with ${appBaseUrl}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
