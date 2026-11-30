const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');

test('API smoke checks: health, OAuth guard, and protected reports', async (t) => {
  const port = 31000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, ['server.js'], {
    cwd: __dirname + '/..',
    env: { ...process.env, PORT: String(port), NODE_ENV: 'test', SESSION_SECRET: 'test-only-session-secret-that-is-long-enough-123' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let logs = '';
  child.stdout.on('data', chunk => logs += chunk.toString());
  child.stderr.on('data', chunk => logs += chunk.toString());
  t.after(() => { if (!child.killed) child.kill('SIGTERM'); });

  const base = 'http://127.0.0.1:' + port;
  let ready = false;
  for (let i = 0; i < 50; i++) {
    if (child.exitCode !== null) throw new Error('API process exited early: ' + logs);
    try {
      const response = await fetch(base + '/api/health');
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  assert.equal(ready, true, 'API should start and expose health endpoint');

  const healthResponse = await fetch(base + '/api/health');
  const health = await healthResponse.json();
  assert.equal(health.ok, true);
  assert.equal(health.database, false);
  assert.equal(health.oauthConfigured, false);

  const oauthResponse = await fetch(base + '/auth/roblox', { redirect: 'manual' });
  assert.equal(oauthResponse.status, 503, 'OAuth must stay disabled until real credentials and database are configured');

  const reportsResponse = await fetch(base + '/api/reports');
  assert.equal(reportsResponse.status, 401, 'reports must require authenticated user session');
});
