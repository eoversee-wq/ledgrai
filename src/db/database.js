// ============================================================
// DATABASE — SQLite, runs locally, zero cost
// All data persists on your server automatically
// ============================================================

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const DB_PATH = path.join(__dirname, '../../ledgrai.db');
const db = new sqlite3.Database(DB_PATH);

// Promisify for async/await
const run = (sql, params = []) => new Promise((res, rej) =>
  db.run(sql, params, function(err) { err ? rej(err) : res(this); }));

const get = (sql, params = []) => new Promise((res, rej) =>
  db.get(sql, params, (err, row) => err ? rej(err) : res(row)));

const all = (sql, params = []) => new Promise((res, rej) =>
  db.all(sql, params, (err, rows) => err ? rej(err) : res(rows)));

// ── INIT ALL TABLES ──────────────────────────────────────
async function init() {
  await run(`CREATE TABLE IF NOT EXISTS leads (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    DEFAULT '',
    email       TEXT    UNIQUE NOT NULL,
    business_type TEXT  DEFAULT '',
    source      TEXT    DEFAULT 'website',
    ip          TEXT,
    seq_step    INTEGER DEFAULT 0,
    emails_opened INTEGER DEFAULT 0,
    emails_clicked INTEGER DEFAULT 0,
    converted   INTEGER DEFAULT 0,
    unsubscribed INTEGER DEFAULT 0,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_email  DATETIME
  )`);

  await run(`CREATE TABLE IF NOT EXISTS email_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT NOT NULL,
    subject     TEXT,
    seq_step    INTEGER,
    opened      INTEGER DEFAULT 0,
    clicked     INTEGER DEFAULT 0,
    replied     INTEGER DEFAULT 0,
    sent_at     DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS subscribers (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    email       TEXT UNIQUE NOT NULL,
    name        TEXT,
    stripe_id   TEXT,
    plan        TEXT,
    amount      REAL,
    status      TEXT DEFAULT 'active',
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS social_content (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    tiktok_script TEXT,
    hook        TEXT,
    facebook_post TEXT,
    reddit_post TEXT,
    hashtags    TEXT,
    performance_score INTEGER DEFAULT 0,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  await run(`CREATE TABLE IF NOT EXISTS weekly_reports (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    summary     TEXT,
    top_insight TEXT,
    action_1    TEXT,
    action_2    TEXT,
    action_3    TEXT,
    mrr_projection TEXT,
    health_score INTEGER,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  console.log('✅ Database ready');
}

// ── LEAD OPERATIONS ──────────────────────────────────────
async function addLead(name, email, source, ip, businessType = '') {
  try {
    const result = await run(
      `INSERT OR IGNORE INTO leads (name, email, source, ip, business_type)
       VALUES (?, ?, ?, ?, ?)`,
      [name.trim(), email.toLowerCase().trim(), source, ip, businessType]
    );
    return result.changes > 0 ? await getLeadByEmail(email) : null;
  } catch (e) {
    return null;
  }
}

async function getLeadByEmail(email) {
  return get('SELECT * FROM leads WHERE email = ?', [email.toLowerCase()]);
}

async function getLeadsDueForEmail() {
  // Get leads whose next email is due based on sequence timing
  // Sequence: immediate, +1d, +3d, +7d, +14d
  const delays = [0, 1, 3, 7, 14]; // days
  return all(`
    SELECT * FROM leads
    WHERE unsubscribed = 0
    AND seq_step < 5
    AND (
      last_email IS NULL
      OR (
        seq_step = 1 AND datetime(last_email, '+1 day') <= datetime('now')
        OR seq_step = 2 AND datetime(last_email, '+2 days') <= datetime('now')
        OR seq_step = 3 AND datetime(last_email, '+4 days') <= datetime('now')
        OR seq_step = 4 AND datetime(last_email, '+7 days') <= datetime('now')
      )
    )
    ORDER BY created_at ASC
    LIMIT 50
  `);
}

async function markEmailSent(email, subject, step) {
  await run(
    `INSERT INTO email_log (email, subject, seq_step) VALUES (?, ?, ?)`,
    [email, subject, step]
  );
  await run(
    `UPDATE leads SET seq_step = seq_step + 1, last_email = datetime('now') WHERE email = ?`,
    [email]
  );
}

async function markEmailOpened(email, step) {
  await run(`UPDATE email_log SET opened = 1 WHERE email = ? AND seq_step = ?`, [email, step]);
  await run(`UPDATE leads SET emails_opened = emails_opened + 1 WHERE email = ?`, [email]);
}

async function markUnsubscribed(email) {
  await run(`UPDATE leads SET unsubscribed = 1 WHERE email = ?`, [email]);
}

// ── SUBSCRIBER OPERATIONS ────────────────────────────────
async function addSubscriber(email, name, stripeId, plan, amount) {
  await run(
    `INSERT OR REPLACE INTO subscribers (email, name, stripe_id, plan, amount)
     VALUES (?, ?, ?, ?, ?)`,
    [email, name || '', stripeId, plan, amount]
  );
  await run(`UPDATE leads SET converted = 1 WHERE email = ?`, [email]);
}

// ── CONTENT OPERATIONS ───────────────────────────────────
async function saveContent(content) {
  await run(
    `INSERT INTO social_content (tiktok_script, hook, facebook_post, reddit_post, hashtags)
     VALUES (?, ?, ?, ?, ?)`,
    [content.tiktok_script, content.hook, content.facebook_post,
     content.reddit_post, JSON.stringify(content.hashtags)]
  );
}

async function getLatestContent() {
  return get(`SELECT * FROM social_content ORDER BY created_at DESC LIMIT 1`);
}

// ── ANALYTICS ────────────────────────────────────────────
async function getFullStats() {
  const row = await get(`
    SELECT
      (SELECT COUNT(*) FROM leads)                                          AS total_leads,
      (SELECT COUNT(*) FROM leads WHERE datetime(created_at) >= datetime('now','-7 days'))  AS leads_7d,
      (SELECT COUNT(*) FROM leads WHERE datetime(created_at) >= datetime('now','-1 day'))   AS leads_24h,
      (SELECT COUNT(*) FROM subscribers WHERE status='active')             AS active_subs,
      (SELECT COALESCE(SUM(amount),0) FROM subscribers WHERE status='active') AS mrr,
      (SELECT COALESCE(AVG(opened)*100,0) FROM email_log)                  AS avg_open_rate,
      (SELECT COALESCE(AVG(clicked)*100,0) FROM email_log)                 AS avg_click_rate,
      (SELECT subject FROM email_log GROUP BY subject ORDER BY AVG(opened) DESC LIMIT 1) AS best_subject
  `);

  const leads = row.total_leads || 0;
  const subs  = row.active_subs || 0;
  return {
    ...row,
    conversion_rate: leads > 0 ? ((subs / leads) * 100).toFixed(1) : 0,
  };
}

async function saveWeeklyReport(report) {
  await run(
    `INSERT INTO weekly_reports (summary, top_insight, action_1, action_2, action_3, mrr_projection, health_score)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [report.summary, report.top_insight, report.action_1,
     report.action_2, report.action_3, report.mrr_projection, report.health_score]
  );
}

async function getWeeklyReports(limit = 4) {
  return all(`SELECT * FROM weekly_reports ORDER BY created_at DESC LIMIT ?`, [limit]);
}

module.exports = {
  init, addLead, getLeadByEmail, getLeadsDueForEmail,
  markEmailSent, markEmailOpened, markUnsubscribed,
  addSubscriber, saveContent, getLatestContent,
  getFullStats, saveWeeklyReport, getWeeklyReports,
};
