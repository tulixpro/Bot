'use strict';

const crypto = require('node:crypto');
const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const cookieSession = require('cookie-session');
const { Pool } = require('pg');

const app = express();
app.set('trust proxy', 1);
app.use(helmet());
app.use(express.json({ limit: '32kb' }));
app.use(rateLimit({ windowMs: 60_000, limit: 90, standardHeaders: 'draft-7', legacyHeaders: false }));
app.use(cookieSession({
  name: 'incident_desk_session',
  keys: [process.env.SESSION_SECRET || 'development-only-change-this-secret-before-deploy'],
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000
}));

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false })
  : null;

const required = ['SESSION_SECRET', 'APP_BASE_URL', 'ROBLOX_CLIENT_ID', 'ROBLOX_REDIRECT_URI'];
function configReady() {
  return required.every(k => Boolean(process.env[k])) &&
    process.env.SESSION_SECRET.length >= 32 &&
    Boolean(pool);
}
function randomUrlSafe(bytes = 32) {
  return crypto.randomBytes(bytes).toString('base64url');
}
function sha256Base64Url(value) {
  return crypto.createHash('sha256').update(value).digest('base64url');
}
function requireLogin(req, res, next) {
  if (!req.session || !req.session.user) return res.status(401).json({ error: 'Bitte zuerst mit Roblox anmelden.' });
  next();
}
function cleanText(value, max) {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

async function initDb() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS incident_reports (
      id BIGSERIAL PRIMARY KEY,
      reporter_roblox_id TEXT NOT NULL,
      reporter_username TEXT NOT NULL,
      reported_username TEXT NOT NULL,
      experience TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL,
      observed_at TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      evidence_note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS incident_reports_created_at_idx ON incident_reports(created_at DESC);
  `);
}

app.get('/api/health', async (_req, res) => {
  let database = false;
  if (pool) {
    try { await pool.query('SELECT 1'); database = true; } catch {}
  }
  res.json({ ok: true, database, oauthConfigured: configReady() });
});

app.get('/auth/roblox', (req, res) => {
  if (!configReady() || !process.env.ROBLOX_CLIENT_SECRET) {
    return res.status(503).send('Roblox OAuth ist noch nicht eingerichtet. Es fehlen autorisierte App-Daten und die Server-Datenbank.');
  }
  const state = randomUrlSafe();
  const verifier = randomUrlSafe(48);
  const nonce = randomUrlSafe();
  req.session.oauth = { state, verifier, nonce, createdAt: Date.now() };
  const url = new URL('https://apis.roblox.com/oauth/v1/authorize');
  url.search = new URLSearchParams({
    client_id: process.env.ROBLOX_CLIENT_ID,
    redirect_uri: process.env.ROBLOX_REDIRECT_URI,
    scope: process.env.ROBLOX_SCOPES || 'openid profile',
    response_type: 'code',
    code_challenge: sha256Base64Url(verifier),
    code_challenge_method: 'S256',
    state,
    nonce
  }).toString();
  res.redirect(url.toString());
});

app.get('/auth/roblox/callback', async (req, res) => {
  const pending = req.session && req.session.oauth;
  const code = cleanText(req.query.code, 2048);
  const state = cleanText(req.query.state, 256);
  if (!pending || !code || !state || state !== pending.state || Date.now() - pending.createdAt > 5 * 60_000) {
    if (req.session) delete req.session.oauth;
    return res.status(400).send('Anmeldung abgebrochen oder ungültig. Bitte erneut versuchen.');
  }
  delete req.session.oauth;
  try {
    const body = new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: process.env.ROBLOX_REDIRECT_URI,
      client_id: process.env.ROBLOX_CLIENT_ID,
      code_verifier: pending.verifier
    });
    const basic = Buffer.from(process.env.ROBLOX_CLIENT_ID + ':' + process.env.ROBLOX_CLIENT_SECRET).toString('base64');
    const tokenResponse = await fetch('https://apis.roblox.com/oauth/v1/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: 'Basic ' + basic },
      body
    });
    if (!tokenResponse.ok) throw new Error('Token-Austausch fehlgeschlagen');
    const tokens = await tokenResponse.json();
    if (!tokens.access_token) throw new Error('Kein Zugriffstoken erhalten');
    const userResponse = await fetch('https://apis.roblox.com/oauth/v1/userinfo', {
      headers: { Authorization: 'Bearer ' + tokens.access_token }
    });
    if (!userResponse.ok) throw new Error('Roblox-Profil konnte nicht bestätigt werden');
    const profile = await userResponse.json();
    if (!profile.sub || !profile.preferred_username) throw new Error('Roblox-Profil unvollständig');
    req.session.user = {
      id: String(profile.sub),
      username: String(profile.preferred_username).slice(0, 30),
      verifiedBy: 'Roblox OAuth'
    };
    res.redirect((process.env.APP_BASE_URL || '/') + '/meldestelle.html?login=success');
  } catch (error) {
    console.error('OAuth callback failed:', error.message);
    res.status(502).send('Roblox-Anmeldung konnte nicht abgeschlossen werden. Bitte später erneut versuchen.');
  }
});

app.post('/auth/logout', (req, res) => {
  req.session = null;
  res.status(204).end();
});
app.get('/api/me', (req, res) => res.json({ user: req.session && req.session.user ? req.session.user : null }));

app.get('/api/reports', requireLogin, async (_req, res) => {
  if (!pool) return res.status(503).json({ error: 'Datenbank nicht eingerichtet.' });
  try {
    const result = await pool.query(`
      SELECT id, reporter_username, reported_username, experience, category, observed_at,
             description, evidence_note, created_at
      FROM incident_reports ORDER BY created_at DESC LIMIT 100
    `);
    res.json({ reports: result.rows });
  } catch { res.status(500).json({ error: 'Berichte konnten nicht geladen werden.' }); }
});

app.post('/api/reports', requireLogin, async (req, res) => {
  if (!pool) return res.status(503).json({ error: 'Datenbank nicht eingerichtet.' });
  const reported = cleanText(req.body.reportedUsername, 30);
  const category = cleanText(req.body.category, 80);
  const description = cleanText(req.body.description, 1500);
  if (!reported || !category || !description) return res.status(400).json({ error: 'Spielername, Kategorie und eigene Beobachtung sind erforderlich.' });
  try {
    const result = await pool.query(`
      INSERT INTO incident_reports
      (reporter_roblox_id, reporter_username, reported_username, experience, category, observed_at, description, evidence_note)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id, created_at
    `, [
      req.session.user.id, req.session.user.username, reported,
      cleanText(req.body.experience, 100), category,
      cleanText(req.body.observedAt, 80), description,
      cleanText(req.body.evidenceNote, 800)
    ]);
    res.status(201).json({ report: result.rows[0] });
  } catch { res.status(500).json({ error: 'Bericht konnte nicht gespeichert werden.' }); }
});

app.use((err, _req, res, _next) => {
  console.error('Request error:', err.message);
  res.status(400).json({ error: 'Ungültige Anfrage.' });
});

const port = Number(process.env.PORT || 3000);
initDb().then(() => app.listen(port, () => console.log('Incident Desk API listening on ' + port)))
  .catch(error => { console.error('Database initialization failed:', error.message); process.exit(1); });
