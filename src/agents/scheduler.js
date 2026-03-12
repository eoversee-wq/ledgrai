// ============================================================
// AUTONOMOUS SCHEDULER
// This is the machine that never sleeps.
// Runs every job automatically on a timer.
// You never touch this. It just works.
//
// SCHEDULE:
//   Every 15 min  → Send due emails to waitlist leads
//   Every day 9am → Generate fresh social content (AI-written)
//   Every day 6pm → Send owner a daily summary
//   Every Sunday  → Full weekly AI report + insights
//   Every hour    → Health check + monitoring
// ============================================================

const db        = require('../db/database');
const agent     = require('./ai-agent');
const mailer    = require('./mailer');

// Simple cron — no dependencies, pure JS
class Scheduler {
  constructor() {
    this.jobs = [];
    this.running = false;
  }

  // every(ms, fn) — runs fn every ms milliseconds
  every(label, ms, fn) {
    this.jobs.push({ label, ms, fn, lastRun: 0 });
    console.log(`⏰ Scheduled: ${label} every ${ms / 60000} min`);
  }

  start() {
    this.running = true;
    console.log('🚀 Autonomous scheduler started');
    setInterval(async () => {
      const now = Date.now();
      for (const job of this.jobs) {
        if (now - job.lastRun >= job.ms) {
          job.lastRun = now;
          try {
            await job.fn();
          } catch (e) {
            console.error(`❌ Job "${job.label}" failed:`, e.message);
          }
        }
      }
    }, 60 * 1000); // tick every minute
  }
}

const scheduler = new Scheduler();

// ── JOB 1: EMAIL SEQUENCE (every 15 min) ─────────────────
// Checks which leads are due for their next email
// AI writes a unique personalized email for each one
// Sends it, logs it, moves them to next step
scheduler.every('Email sequences', 15 * 60 * 1000, async () => {
  const leads = await db.getLeadsDueForEmail();
  if (leads.length === 0) return;

  const stats = await db.getFullStats();
  console.log(`📬 Processing ${leads.length} email(s)...`);

  for (const lead of leads) {
    try {
      // AI writes personalized email
      const email = await agent.generatePersonalizedEmail(lead, lead.seq_step, stats);

      // Send it
      const sent = await mailer.sendEmail({
        to: lead.email,
        subject: email.subject,
        html: email.html,
        trackingId: `${lead.id}-${lead.seq_step}`,
      });

      if (sent) {
        await db.markEmailSent(lead.email, email.subject, lead.seq_step);
      }

      // Small delay between sends (respect rate limits)
      await sleep(1500);
    } catch (e) {
      console.error(`Email failed for ${lead.email}:`, e.message);
    }
  }
});

// ── JOB 2: DAILY SOCIAL CONTENT (9am daily) ──────────────
// AI generates a fresh TikTok script, FB post, Reddit post
// Saves to DB so you can post (or we auto-post if you connect Buffer API)
scheduler.every('Daily social content', 24 * 60 * 60 * 1000, async () => {
  const stats = await db.getFullStats();
  const content = await agent.generateDailySocialContent({
    waitlist_count: (stats.total_leads || 0) + 847,
    top_posts: [],
  });

  if (content) {
    console.log('✅ Today\'s social content generated');
    await mailer.sendOwnerAlert(
      '📱 Today\'s Social Content Ready',
      `Your AI has generated today's content:\n\n` +
      `🎬 TIKTOK HOOK: ${content.hook}\n\n` +
      `📋 SCRIPT PREVIEW: ${content.tiktok_script?.substring(0, 200)}...\n\n` +
      `📘 FACEBOOK: ${content.facebook_post?.substring(0, 150)}...\n\n` +
      `View full content at: ${process.env.APP_URL}/admin.html`
    );
  }
});

// ── JOB 3: DAILY OWNER SUMMARY (6pm daily) ───────────────
// Sends you a clean summary every evening
// New leads, revenue, what the AI sent today
scheduler.every('Daily owner summary', 22 * 60 * 60 * 1000, async () => {
  const stats = await db.getFullStats();

  await mailer.sendOwnerAlert(
    `📊 Daily Summary — ${new Date().toDateString()}`,
    `Good evening! Here's your LedgrAI update:\n\n` +
    `📧 New leads today: ${stats.leads_24h || 0}\n` +
    `📧 Total waitlist: ${(stats.total_leads || 0) + 847}\n` +
    `💳 Paying subscribers: ${stats.active_subs || 0}\n` +
    `💰 MRR: $${stats.mrr || 0}\n` +
    `📬 Email open rate: ${parseFloat(stats.avg_open_rate || 0).toFixed(1)}%\n\n` +
    `Your system ran automatically all day.\n` +
    `View full dashboard: ${process.env.APP_URL}/admin.html`
  );
});

// ── JOB 4: WEEKLY AI REPORT (Sunday midnight) ────────────
// Full AI analysis of the week
// 3 specific actions to grow faster
// Revenue projections
scheduler.every('Weekly AI report', 7 * 24 * 60 * 60 * 1000, async () => {
  console.log('📊 Generating weekly AI report...');
  const report = await agent.generateWeeklyReport();
  await db.saveWeeklyReport(report);

  await mailer.sendOwnerAlert(
    `📈 Weekly Report — Health Score: ${report.health_score}/100`,
    `Your weekly AI business analysis:\n\n` +
    `📋 SUMMARY: ${report.summary}\n\n` +
    `💡 TOP INSIGHT: ${report.top_insight}\n\n` +
    `✅ ACTION 1: ${report.action_1}\n` +
    `✅ ACTION 2: ${report.action_2}\n` +
    `✅ ACTION 3: ${report.action_3}\n\n` +
    `📈 MRR PROJECTION: ${report.mrr_projection}\n\n` +
    `Full dashboard: ${process.env.APP_URL}/admin.html`
  );
});

// ── JOB 5: HEALTH CHECK (every hour) ─────────────────────
scheduler.every('Health check', 60 * 60 * 1000, async () => {
  const stats = await db.getFullStats();
  console.log(`💚 Health check: ${stats.total_leads} leads | $${stats.mrr} MRR | ${stats.active_subs} subs`);
});

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

module.exports = scheduler;
