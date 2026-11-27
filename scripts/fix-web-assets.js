// Vercel never uploads folders named "node_modules", but Expo's web build puts the
// font files in public/assets/node_modules. Move them to assets/vendor and update
// every reference, so the fonts (and icons) actually reach the phone.
const fs = require('fs');
const path = require('path');

const out = path.join(__dirname, '..', 'server', 'public');
const from = path.join(out, 'assets', 'node_modules');
const to = path.join(out, 'assets', 'vendor');

if (!fs.existsSync(from)) {
  console.log('fix-web-assets: nothing to move');
  process.exit(0);
}
fs.rmSync(to, { recursive: true, force: true });
fs.renameSync(from, to);

let changed = 0;
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (/\.(js|css|html|json|map)$/.test(entry.name)) {
      const text = fs.readFileSync(p, 'utf8');
      if (text.includes('/assets/node_modules/')) {
        fs.writeFileSync(p, text.split('/assets/node_modules/').join('/assets/vendor/'));
        changed++;
      }
    }
  }
};
walk(out);
console.log(`fix-web-assets: moved fonts to assets/vendor, updated ${changed} file(s)`);
