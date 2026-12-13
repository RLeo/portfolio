// Nx does not recognise the import in apps/api/src/generated (ignored via .gitignore).
// The script therefore adds @prisma/client to the generated package.json.
const fs = require('node:fs');

const { version } = require('../node_modules/@prisma/client/package.json');
const file = 'dist/apps/api/package.json';

const pkg = JSON.parse(fs.readFileSync(file, 'utf8'));
const installed = (name) => require(`../node_modules/${name}/package.json`).version;
pkg.dependencies = {
  ...pkg.dependencies,
  '@prisma/client': version,
  prisma: installed('prisma'),
  dotenv: installed('dotenv'),
};
fs.writeFileSync(file, JSON.stringify(pkg, null, 2) + '\n');