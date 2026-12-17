#!/usr/bin/env node
// Lists translation keys used in the code that are missing from a language, and translations
// whose {placeholders} don't match the English key. Exit code 1 if anything is wrong.
// Usage: node tools/check_i18n.js [--json]
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' || d.name === 'data' ? [] : files(p);
    return /\.(tsx?|js)$/.test(d.name) ? [p] : [];
  });
}

// t('...') or t("...") with a literal first argument.
const KEY = /\bt\(\s*(['"])((?:\\.|(?!\1).)*)\1/g;
const used = new Map();
for (const f of [...files(path.join(root, 'src')), path.join(root, 'App.tsx')]) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(KEY)) {
    const key = m[2].replace(/\\(['"\\])/g, '$1');
    if (!used.has(key)) used.set(key, path.relative(root, f));
  }
}
// Strings passed through t() indirectly (tables of English keys).
const TABLES = ['src/verdict.ts', 'src/assess.ts', 'src/ingredients/dictionary.ts', 'src/game.ts', 'src/boycott.ts', 'src/screens/ScanScreen.tsx', 'src/screens/PaywallScreen.tsx', 'src/travel.ts', 'src/markets.ts', 'src/halal/rules.ts', 'src/screens/TravelScreen.tsx', 'src/screens/DraftScreens.tsx', 'src/screens/PaywallScreen.tsx', 'src/screens/HalalSettingsScreen.tsx'];
const tableKey = /(?:title|explain|text|name|label|head|sub|hint|en|ar|ur|ms|id|tr|fr|de):\s*'((?:\\.|[^'])*)'|^\s*'((?:\\.|[^'])+)',?$|: '((?:[A-Z][^']*?[.!?…]))',?$/gm;
for (const f of TABLES) {
  const src = fs.readFileSync(path.join(root, f), 'utf8');
  for (const m of src.matchAll(tableKey)) {
    const k = (m[1] || m[2] || m[3] || '').replace(/\\'/g, "'");
    if (k && /[a-z]/i.test(k) && k.length > 2 && !/^[a-z0-9_:\-./]+$/.test(k)) if (!used.has(k)) used.set(k, f);
  }
}

// Proper names (pals) are not translated.
const IGNORE = new Set(['Dara', 'Zaytoon', 'Nunu', 'Fanoos', 'Qamar']);
for (const k of IGNORE) used.delete(k);
// Questions kept in arrays in the dictionary module.
for (const m of fs.readFileSync(path.join(root, 'src/ingredients/dictionary.ts'), 'utf8').matchAll(/ask: \[([^\]]+)\]/g)) for (const q of m[1].matchAll(/'((?:\\.|[^'])+)'/g)) used.set(q[1], 'src/ingredients/dictionary.ts');
const langs = ['ar', 'ur', 'ms', 'id', 'tr'];
const dicts = {};
for (const l of langs) dicts[l] = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n', l + '.json'), 'utf8'));
// Extra dictionaries written in TS (extra.ts, v2.ts): load by evaluating their exported data.
for (const extraFile of ['extra.ts', 'v2.ts']) {
  const p = path.join(root, 'src/i18n', extraFile);
  if (!fs.existsSync(p)) continue;
  const out = require('child_process').execFileSync('npx', ['-y', 'tsx', '-e', `import * as m from ${JSON.stringify(p)}; console.log(JSON.stringify(m.EXTRA ?? m.V2 ?? {}))`], { cwd: root }).toString();
  const extra = JSON.parse(out);
  for (const l of langs) Object.assign(dicts[l], extra[l] ?? {});
}

const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const report = { missing: {}, placeholders: [] };
for (const l of langs) {
  report.missing[l] = [];
  for (const [k, where] of used) {
    const v = dicts[l][k];
    if (v == null) report.missing[l].push({ key: k, where });
    else if (ph(v) !== ph(k)) report.placeholders.push({ lang: l, key: k, translation: v });
  }
}
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ used: [...used.keys()], ...report }, null, 2));
} else {
  console.log(`Keys used in code: ${used.size}`);
  for (const l of langs) console.log(`${l}: ${report.missing[l].length} missing`);
  console.log(`Placeholder mismatches: ${report.placeholders.length}`);
  for (const p of report.placeholders.slice(0, 20)) console.log('  ', p.lang, JSON.stringify(p.key), '→', JSON.stringify(p.translation));
}
const bad = report.placeholders.length + langs.reduce((a, l) => a + report.missing[l].length, 0);
process.exit(bad ? 1 : 0);
