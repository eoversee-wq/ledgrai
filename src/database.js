// ============================================================
// LedgrAI — Database Layer
// SQLite: zero cost, zero maintenance, runs anywhere
// ============================================================

require('dotenv').config();
const sqlite3 = require('sqlite3').verbose();
const crypto = require('crypto');
const path = require('path');

const DB_PATH = path.join(__dirname, '../data/ledgrai.db');
const db = new sqlite3.Database(DB_PATH);

// ── INIT ALL TABLES ───────────────────────────────────────────
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    business_type TEXT DEFAULT '',
    source TEXT DEFAULT 'website',
    ip TEXT DEFAULT '',
    score INTEGER DEFAULT 0,
    segment TEXT DEFAULT 'unknown',
    likely_pain TEXT DEFAULT '',
    best_angle TEXT DEFAULT '',
    priority TEXT DEFAULT 'medium',
    processed INTEGER DEFAULT 0,
    emails_opened INTEGER DEFAULT 0,
    unsubscribe_token TEXT,
    days_since_signup INTEGER DEFAULT 0,
    converted INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS email_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    lead_id INTEGER,
    email TEXT NOT NULL,
    step INTEGER DEFAULT 0,
    scheduled_for DATETIME,
    sent_at DATETIME,
    subject TEXT,
    body TEXT,
    status TEXT DEFAULT 'pending',
    FOREIGN KEY(lead_id) REFERENCES leads(id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS email_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT,
    subject TEXT,
    step INTEGER,
    sent_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    opened INTEGER DEFAULT 0,
    clicked INTEGER DEFAULT 0
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS subscribers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT '',
    stripe_customer_id TEXT,
    stripe_subscription_id TEXT,
    plan TEXT DEFAULT 'growth',
    amount REAL DEFAULT 29,
    status TEXT DEFAULT 'active',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS social_content (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT NOT NULL,
    content TEXT NOT NULL,
    topic_summary TEXT,
    status TEXT DEFAULT 'queued',
    scheduled_for DATETIME,
    published_at DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS support_inbox (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT,
    subject TEXT,
    message TEXT,
    response TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS ad_copy (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    platform TEXT,
    audience TEXT,
    copy TEXT,
    status TEXT DEFAULT 'new',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS error_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task TEXT,
    error TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);

  console.log('✅ Database ready');
});

// ── HELPER: promisify db calls ───────────────────────────────
const run = (sql, params = []) => new Promise((res, rej) => db.run(sql, params, function(err) { err ? rej(err) : res(this); }));
const get = (sql, params = []) => new Promise((res, rej) => db.get(sql, params, (err, row) => err ? rej(err) : res(row)));
const all = (sql, params = []) => new Promise((res, rej) => db.all(sql, params, (err, rows) => err ? rej(err) : res(rows || [])));

// ── LEADS ─────────────────────────────────────────────────────
async function addLead(data) {
  const token = crypto.randomBytes(16).toString('hex');
  try {
    const result = await run(
      `INSERT OR IGNORE INTO leads (email, name, business_type, source, ip, unsubscribe_token)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [data.email?.toLowerCase().trim(), data.name || '', data.business_type || '', data.source || 'website', data.ip || '', token]
    );
    return result.changes > 0 ? await getLead(result.lastID) : null;
  } catch (err) {
    return null;
  }
}

async function getLead(id) {
  return get('SELECT * FROM leads WHERE id = ?', [id]);
}

async function getLeadByEmail(email) {
  return get('SELECT * FROM leads WHERE email = ?', [email?.toLowerCase()]);
}

async function getAllLeads() {
  return all('SELECT * FROM leads ORDER BY created_at DESC');
}

async function getUnprocessedLeads() {
  return all('SELECT * FROM leads WHERE processed = 0 ORDER BY created_at ASC LIMIT 10');
}

async function updateLead(id, data) {
  const fields = Object.keys(data).map(k => `${k} = ?`).join(', ');
  return run(`UPDATE leads SET ${fields} WHERE id = ?`, [...Object.values(data), id]);
}

// ── EMAIL QUEUE ───────────────────────────────────────────────
async function scheduleEmail(leadId, email, step, scheduledFor) {
  return run(
    `INSERT OR IGNORE INTO email_queue (lead_id, email, step, scheduled_for, status)
     VALUES (?, ?, ?, ?, 'pending')`,
    [leadId, email, step, scheduledFor.toISOString()]
  );
}

async function getDueEmails() {
  return all(
    `SELECT * FROM email_queue
     WHERE status = 'pending' AND scheduled_for <= datetime('now')
     ORDER BY scheduled_for ASC LIMIT 20`
  );
}

async function markEmailSent(id, subject, body) {
  await run(
    `UPDATE email_queue SET status='sent', sent_at=datetime('now'), subject=?, body=? WHERE id=?`,
    [subject, body, id]
  );
  const job = await get('SELECT * FROM email_queue WHERE id=?', [id]);
  if (job) {
    await run(
      'INSERT INTO email_log (email, subject, step) VALUES (?,?,?)',
      [job.email, subject, job.step]
    );
  }
}

// ── SUBSCRIBERS ───────────────────────────────────────────────
async function addSubscriber(data) {
  return run(
    `INSERT OR REPLACE INTO subscribers (email, name, stripe_customer_id, stripe_subscription_id, plan, amount)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.email, data.name || '', data.stripe_customer_id, data.stripe_subscription_id, data.plan, data.amount]
  );
}

async function getAllSubscribers() {
  return all("SELECT * FROM subscribers WHERE status='active'");
}

// ── SOCIAL CONTENT ────────────────────────────────────────────
async function saveSocialContent(data) {
  return run(
    `INSERT INTO social_content (platform, content, topic_summary, status, scheduled_for)
     VALUES (?, ?, ?, ?, ?)`,
    [data.platform, data.content, data.topic_summary, data.status, data.scheduled_for?.toISOString()]
  );
}

async function getRecentPosts(platform, limit = 20) {
  return all(
    'SELECT * FROM social_content WHERE platform=? ORDER BY created_at DESC LIMIT ?',
    [platform, limit]
  );
}

async function getDueSocialContent() {
  return all(
    `SELECT * FROM social_content
     WHERE status='queued' AND scheduled_for <= datetime('now')
     ORDER BY scheduled_for ASC LIMIT 5`
  );
}

async function markPostPublished(id, success) {
  return run(
    `UPDATE social_content SET status=?, published_at=datetime('now') WHERE id=?`,
    [success ? 'published' : 'failed', id]
  );
}

// ── SUPPORT ───────────────────────────────────────────────────
async function addSupportInquiry(data) {
  return run(
    'INSERT INTO support_inbox (email, subject, message) VALUES (?, ?, ?)',
    [data.email, data.subject, data.message]
  );
}

async function getPendingSupport() {
  return all("SELECT * FROM support_inbox WHERE status='pending' ORDER BY created_at ASC LIMIT 10");
}

async function markSupportResolved(id, response) {
  return run(
    "UPDATE support_inbox SET status='resolved', response=? WHERE id=?",
    [response, id]
  );
}

// ── AD COPY ───────────────────────────────────────────────────
async function saveAdCopy(data) {
  return run('INSERT INTO ad_copy (platform, audience, copy) VALUES (?, ?, ?)', [data.platform, data.audience, data.copy]);
}

async function getLatestAdCopy() {
  return all("SELECT * FROM ad_copy WHERE status='new' ORDER BY created_at DESC LIMIT 8");
}

async function getLastAdGeneration() {
  const row = await get("SELECT value FROM settings WHERE key='last_ad_generation'");
  return row?.value;
}

async function setLastAdGeneration(date) {
  return run("INSERT OR REPLACE INTO settings (key, value) VALUES ('last_ad_generation', ?)", [date.toISOString()]);
}

// ── STATS ─────────────────────────────────────────────────────
async function getWeeklyStats() {
  const [totals, weekLeads, dayLeads, subs, emailStats, topSource] = await Promise.all([
    get('SELECT COUNT(*) as total FROM leads'),
    get("SELECT COUNT(*) as count FROM leads WHERE created_at >= datetime('now', '-7 days')"),
    get("SELECT COUNT(*) as count FROM leads WHERE created_at >= datetime('now', '-1 day')"),
    get("SELECT COUNT(*) as count, SUM(amount) as mrr FROM subscribers WHERE status='active'"),
    get("SELECT COUNT(*) as sent, SUM(opened) as opened FROM email_log WHERE sent_at >= datetime('now', '-7 days')"),
    get("SELECT source, COUNT(*) as count FROM leads GROUP BY source ORDER BY count DESC LIMIT 1"),
  ]);

  return {
    total_leads: totals?.total || 0,
    leads_this_week: weekLeads?.count || 0,
    leads_today: dayLeads?.count || 0,
    active_subscribers: subs?.count || 0,
    mrr: subs?.mrr || 0,
    arr: (subs?.mrr || 0) * 12,
    emails_sent_week: emailStats?.sent || 0,
    email_open_rate: emailStats?.sent ? Math.round((emailStats.opened / emailStats.sent) * 100) : 0,
    top_source: topSource?.source || 'website',
    conversion_rate: totals?.total ? ((subs?.count / totals.total) * 100).toFixed(1) : 0,
  };
}

async function getAdminStats() {
  return getWeeklyStats();
}

// ── ERROR LOG ─────────────────────────────────────────────────
async function logError(task, error) {
  return run('INSERT INTO error_log (task, error) VALUES (?, ?)', [task, error]);
}

// ── UNSUBSCRIBE ───────────────────────────────────────────────
async function unsubscribe(token) {
  return run("UPDATE leads SET converted=-1 WHERE unsubscribe_token=?", [token]);
}

module.exports = {
  addLead, getLead, getLeadByEmail, getAllLeads, getUnprocessedLeads, updateLead,
  scheduleEmail, getDueEmails, markEmailSent,
  addSubscriber, getAllSubscribers,
  saveSocialContent, getRecentPosts, getDueSocialContent, markPostPublished,
  addSupportInquiry, getPendingSupport, markSupportResolved,
  saveAdCopy, getLatestAdCopy, getLastAdGeneration, setLastAdGeneration,
  getWeeklyStats, getAdminStats, logError, unsubscribe,
};
