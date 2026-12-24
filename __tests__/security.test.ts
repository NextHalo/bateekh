// Release checks from the security pass (docs/SECURITY_REPORT.md).
import { execSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';

const root = path.join(__dirname, '..');
const tracked = execSync('git ls-files', { cwd: root }).toString().split('\n').filter(Boolean);
const code = tracked.filter((f) => /\.(ts|tsx|js|json|swift)$/.test(f) && !f.startsWith('assets/') && f !== 'package-lock.json');

describe('security checks', () => {
  test('no secret keys are in the code (only the public, publishable Supabase key)', () => {
    const bad = /(sk_live_|sk_test_|sb_secret_|service_role|-----BEGIN [A-Z ]*PRIVATE KEY|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{20})/;
    const hits = code.filter((f) => f !== '__tests__/security.test.ts' && bad.test(fs.readFileSync(path.join(root, f), 'utf8')));
    expect(hits).toEqual([]);
  });

  test('no plain-http calls in the app', () => {
    const hits = code
      .filter((f) => f.startsWith('src/') && !f.startsWith('src/data/') && !f.startsWith('src/i18n/'))
      .filter((f) => /fetch\(\s*['"`]http:\/\//.test(fs.readFileSync(path.join(root, f), 'utf8')));
    expect(hits).toEqual([]);
  });

  test('iOS keeps its HTTPS-only rule', () => {
    const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
    expect(JSON.stringify(app)).not.toMatch(/NSAllowsArbitraryLoads/);
  });

  test('no debug logging in app code', () => {
    const hits = code.filter((f) => (f.startsWith('src/') || f === 'App.tsx') && /console\.(log|debug|info)\(/.test(fs.readFileSync(path.join(root, f), 'utf8')));
    expect(hits).toEqual([]);
  });

  test('the bundled game makes no outside requests and has no test panel', () => {
    const html = fs.readFileSync(path.join(root, 'assets/dash/dash.html'), 'utf8');
    expect(html).not.toMatch(/<script[^>]+src=["']https?:/);
    expect(html).not.toMatch(/<link[^>]+href=["']https?:/);
    expect(html).not.toContain('gpRoutes'); // the developer panel
  });
});
