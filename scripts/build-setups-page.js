// Builds vintage-clan/public/setups/index.html from:
//   vintage-clan/setups-template.html  (Vintage header + skin, edit this one)
//   vintage-clan/setups-source.html    (copy of inventorySetups/index.html, synced automatically)
// The sync workflow runs this after copying. You can also run it by hand:
//   node scripts/build-setups-page.js
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', 'vintage-clan');
const template = fs.readFileSync(path.join(root, 'setups-template.html'), 'utf8');
const source = fs.readFileSync(path.join(root, 'setups-source.html'), 'utf8');

const m = source.match(/<body[^>]*>([\s\S]*)<\/body>/i);
if (!m) { console.error('No <body> found in setups-source.html'); process.exit(1); }
if (!template.includes('{{SETUPS_APP}}')) { console.error('Template is missing {{SETUPS_APP}}'); process.exit(1); }

const app = m[1].trim().split('\n').map((l) => l.replace(/\s+$/, '')).join('\n');
const out = template.replace('{{SETUPS_APP}}', () => app);
fs.writeFileSync(path.join(root, 'public', 'setups', 'index.html'), out);
console.log('Wrote vintage-clan/public/setups/index.html');
