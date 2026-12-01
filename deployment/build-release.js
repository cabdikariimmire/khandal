const { execFileSync, execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const rawArg = process.argv[2];
if (!rawArg) {
  console.error('Fadlan sheeg version-ka. Tusaale: node deployment/build-release.js v1.1');
  process.exit(1);
}

const version = rawArg.startsWith('v') ? rawArg : `v${rawArg}`;
const rootDir = path.resolve(__dirname, '..');
const frontendDir = path.join(rootDir, 'frontend');
const frontendDistDir = path.join(frontendDir, 'dist');
const backendDir = path.join(rootDir, 'backend');
const deployDir = __dirname;

const htaccessContent = `<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^api(/.*)?$ - [L]
  RewriteRule ^index\\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
`;

console.log(`[Release ${version}] Building frontend...`);
execFileSync(
  process.execPath,
  [path.join(frontendDir, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', frontendDir],
  { stdio: 'inherit', cwd: rootDir }
);

fs.writeFileSync(path.join(frontendDistDir, '.htaccess'), htaccessContent, 'utf8');

const frontendZip = path.join(deployDir, `frontend-${version}.zip`);
const backendZip = path.join(deployDir, `backend-${version}.zip`);

if (fs.existsSync(frontendZip)) fs.unlinkSync(frontendZip);
if (fs.existsSync(backendZip)) fs.unlinkSync(backendZip);

const distEntries = fs.readdirSync(frontendDistDir);
console.log(`[Release ${version}] Packaging ${path.basename(frontendZip)}...`);
execFileSync('tar', ['-a', '-c', '-f', frontendZip, '-C', frontendDistDir, ...distEntries], {
  stdio: 'inherit',
});

const backendItems = ['server.js', 'package.json', 'package-lock.json', '.env.example', 'src'];
if (fs.existsSync(path.join(backendDir, '.env'))) {
  backendItems.splice(3, 0, '.env');
}
console.log(`[Release ${version}] Packaging ${path.basename(backendZip)}...`);
execFileSync('tar', ['-a', '-c', '-f', backendZip, '-C', backendDir, ...backendItems], {
  stdio: 'inherit',
});

const releasesFile = path.join(deployDir, 'RELEASES.md');
const entry = `- **${version}** (${new Date().toISOString()}): \`frontend-${version}.zip\`, \`backend-${version}.zip\`\n`;
if (!fs.existsSync(releasesFile)) {
  fs.writeFileSync(releasesFile, `# Khandal Deployment Releases\n\n${entry}`, 'utf8');
} else {
  fs.appendFileSync(releasesFile, entry, 'utf8');
}

console.log(`[Release ${version}] Diyaar! Faylasha waxaa lagu keydiyey: ${deployDir}`);

