// ============================================================
// LedgrAI — AUTONOMOUS SCHEDULER
// Runs 24/7. You never touch this. It just works.
//
// SCHEDULE:
// Every 5 min  → Process new leads (score + segment)
// Every 1 hour → Send due emails in sequences
// Every 6 hours → Generate & queue social content
// Every day 9am → Post social content automatically
// Every Monday  → Generate + email weekly business report
// Every 15 min  → Check for customer support emails
// ============================================================

require('dotenv').config();
const brain = require('./brain');
const db = require('../src/database');
const mailer = require('../src/mailer');
const poster = require('../src/social');

// ── TASK QUEUE ────────────────────────────────────────────────
const queue = {
  tasks: [],
  add(name, fn, intervalMs, runImmediately = false) {
    this.tasks.push({ name, fn, intervalMs, lastRun: runImmediately ? 0 : Date.now() });
    console.log(`📅 Scheduled: ${name} every ${Math.round(intervalMs/60000)} min`);
  },
  start() {
    console.log('\n🤖 Autonomous scheduler started. Running forever.\n');
    setInterval(() => this.tick(), 60 * 1000); // check every minute
    this.tick(); // run immediately
  },
  async tick() {
    const now = Date.now();
    for (const task of this.tasks) {
      if (now - task.lastRun >= task.intervalMs) {
        task.lastRun = now;
        try {
          await task.fn();
        } catch (err) {
          console.error(`❌ Task failed [${task.name}]:`, err.message);
          db.logError(task.name, err.message);
        }
      }
    }
  }
};

// ══════════════════════════════════════════════════════════════
// TASK 1: PROCESS NEW LEADS (every 5 minutes)
// Scores every new signup with AI, segments them, prioritizes
// ══════════════════════════════════════════════════════════════
async function processNewLeads() {
  const newLeads = await db.getUnprocessedLeads();
  if (newLeads.length === 0) return;

  console.log(`🔍 Processing ${newLeads.length} new leads...`);

  for (const lead of newLeads) {
    const analysis = await brain.analyzeLead(lead);

    await db.updateLead(lead.id, {
      score: analysis.score,
      segment: analysis.segment,
      likely_pain: analysis.likely_pain,
      best_angle: analysis.best_angle,
      priority: analysis.priority,
      processed: 1,
    });

    // High priority leads get immediate personalized email
    if (analysis.priority === 'high' && analysis.follow_up_timing === 'immediate') {
      await triggerEmailStep(lead, 0);
    } else {
      // Schedule step 0 for normal processing
      await db.scheduleEmail(lead.id, lead.email, 0, new Date());
    }

    console.log(`  ✅ Lead scored: ${lead.email} → ${analysis.score}/100 (${analysis.priority})`);
  }
}

// ══════════════════════════════════════════════════════════════
// TASK 2: SEND EMAIL SEQUENCES (every hour)
// AI writes personalized email for each lead at each step
// Sequence: Day 0, 1, 3, 7, 14
// ══════════════════════════════════════════════════════════════
const EMAIL_DELAYS_DAYS = [0, 1, 3, 7, 14];

async function processEmailQueue() {
  const dueEmails = await db.getDueEmails();
  if (dueEmails.length === 0) return;

  console.log(`📧 Sending ${dueEmails.length} emails...`);

  for (const job of dueEmails) {
    const lead = await db.getLead(job.lead_id);
    if (!lead) continue;

    // AI writes a unique email for this specific person
    const { subject, body } = await brain.writePersonalizedEmail(lead, job.step);
    if (!subject || !body) continue;

    const success = await mailer.send({
      to: lead.email,
      subject,
      body,
      unsubscribeUrl: `${process.env.APP_URL}/unsubscribe?token=${lead.unsubscribe_token}`,
    });

    if (success) {
      await db.markEmailSent(job.id, subject, body);

      // Schedule next step if there is one
      const nextStep = job.step + 1;
      if (nextStep < EMAIL_DELAYS_DAYS.length) {
        const nextDate = new Date();
        nextDate.setDate(nextDate.getDate() + EMAIL_DELAYS_DAYS[nextStep]);
        await db.scheduleEmail(lead.id, lead.email, nextStep, nextDate);
      }

      console.log(`  ✅ Sent step ${job.step} to ${lead.email}: "${subject}"`);
    }
  }
}

async function triggerEmailStep(lead, step) {
  const sendAt = new Date();
  if (EMAIL_DELAYS_DAYS[step] > 0) {
    sendAt.setDate(sendAt.getDate() + EMAIL_DELAYS_DAYS[step]);
  }
  await db.scheduleEmail(lead.id, lead.email, step, sendAt);
}

// ══════════════════════════════════════════════════════════════
// TASK 3: GENERATE SOCIAL CONTENT (every 6 hours)
// AI writes fresh posts for TikTok, Facebook, Reddit
// Never repeats an angle
// ══════════════════════════════════════════════════════════════
async function generateSocialContent() {
  const platforms = ['tiktok', 'facebook', 'reddit', 'twitter'];
  console.log('📱 Generating social content...');

  for (const platform of platforms) {
    // Get recently used angles to avoid repetition
    const recentPosts = await db.getRecentPosts(platform, 20);
    const recentTopics = recentPosts.map(p => p.topic_summary || '');

    const content = await brain.generateDailySocialContent(platform, recentTopics);
    if (!content) continue;

    // Extract a topic summary for deduplication
    const topicSummary = await brain.ai(
      'Extract a 5-word topic summary from this social post. Return ONLY 5 words.',
      content
    );

    await db.saveSocialContent({
      platform,
      content,
      topic_summary: topicSummary?.trim(),
      status: 'queued',
      scheduled_for: getNextPostTime(platform),
    });

    console.log(`  ✅ Generated ${platform} content: "${topicSummary?.trim()}"`);
  }
}

function getNextPostTime(platform) {
  const now = new Date();
  // Best posting times by platform
  const bestHours = {
    tiktok: [7, 14, 21],    // 7am, 2pm, 9pm
    facebook: [9, 13, 17],  // 9am, 1pm, 5pm
    reddit: [8, 12, 16],    // 8am, 12pm, 4pm
    twitter: [8, 12, 17, 20], // 8am, 12pm, 5pm, 8pm
  };
  const hours = bestHours[platform] || [9, 14];
  const nextHour = hours.find(h => h > now.getHours()) || hours[0];
  const nextPost = new Date(now);
  if (nextHour <= now.getHours()) nextPost.setDate(nextPost.getDate() + 1);
  nextPost.setHours(nextHour, 0, 0, 0);
  return nextPost;
}

// ══════════════════════════════════════════════════════════════
// TASK 4: POST SOCIAL CONTENT (every hour, checks schedule)
// Automatically posts queued content at optimal times
// ══════════════════════════════════════════════════════════════
async function postScheduledContent() {
  const dueContent = await db.getDueSocialContent();
  if (dueContent.length === 0) return;

  console.log(`📤 Posting ${dueContent.length} scheduled posts...`);

  for (const post of dueContent) {
    const success = await poster.post(post.platform, post.content);

    await db.markPostPublished(post.id, success);

    if (success) {
      console.log(`  ✅ Posted to ${post.platform}`);
    } else {
      console.log(`  ⚠️  ${post.platform} posting failed — saved to manual queue`);
      // Save to a file for manual posting as fallback
      const fs = require('fs');
      fs.appendFileSync('./data/manual-post-queue.txt',
        `\n[${new Date().toISOString()}] ${post.platform.toUpperCase()}\n${post.content}\n---\n`
      );
    }
  }
}

// ══════════════════════════════════════════════════════════════
// TASK 5: WEEKLY BUSINESS REPORT (every Monday 8am)
// AI analyzes all data and emails you a full report
// ══════════════════════════════════════════════════════════════
async function sendWeeklyReport() {
  const now = new Date();
  if (now.getDay() !== 1 || now.getHours() !== 8) return; // Only Monday 8am

  console.log('📊 Generating weekly business report...');

  const stats = await db.getWeeklyStats();
  const report = await brain.generateWeeklyReport(stats);

  if (!report) return;

  // Email the report to the owner
  await mailer.send({
    to: process.env.OWNER_EMAIL,
    subject: `📊 LedgrAI Weekly Report — ${new Date().toLocaleDateString()}`,
    body: report,
    isOwnerReport: true,
  });

  // Also run conversion analysis
  const leads = await db.getAllLeads();
  const subscribers = await db.getAllSubscribers();
  const conversionAnalysis = await brain.analyzeConversionDropoff(leads, subscribers);

  await mailer.send({
    to: process.env.OWNER_EMAIL,
    subject: `🔍 Conversion Analysis — ${new Date().toLocaleDateString()}`,
    body: conversionAnalysis,
    isOwnerReport: true,
  });

  console.log('  ✅ Weekly report sent to owner');
}

// ══════════════════════════════════════════════════════════════
// TASK 6: AUTO-RESPOND TO SUPPORT INQUIRIES (every 15 min)
// Reads the support inbox, AI responds to every email
// ══════════════════════════════════════════════════════════════
async function processSupport() {
  const pendingInquiries = await db.getPendingSupport();
  if (pendingInquiries.length === 0) return;

  console.log(`💬 Processing ${pendingInquiries.length} support inquiries...`);

  for (const inquiry of pendingInquiries) {
    const response = await brain.generateSupportResponse(
      inquiry.message,
      inquiry.email
    );

    if (!response) continue;

    await mailer.send({
      to: inquiry.email,
      subject: `Re: ${inquiry.subject || 'Your LedgrAI question'}`,
      body: response,
    });

    await db.markSupportResolved(inquiry.id, response);
    console.log(`  ✅ Responded to support inquiry from ${inquiry.email}`);
  }
}

// ══════════════════════════════════════════════════════════════
// TASK 7: GENERATE FRESH AD COPY (every 3 days)
// Creates new Facebook/Google ad variations to test
// ══════════════════════════════════════════════════════════════
async function generateAdCopy() {
  const lastGenerated = await db.getLastAdGeneration();
  const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
  if (lastGenerated && new Date(lastGenerated) > threeDaysAgo) return;

  console.log('🎯 Generating new ad copy...');

  const audiences = [
    'small business owners who hate paperwork',
    'freelancers stressed about taxes',
    'restaurant and retail owners',
    'contractors and tradespeople',
  ];

  for (const audience of audiences) {
    const copy = await brain.generateAdCopy('facebook', audience);
    if (copy) {
      await db.saveAdCopy({ platform: 'facebook', audience, copy, created_at: new Date() });
    }
  }

  await db.setLastAdGeneration(new Date());

  // Email new ads to owner
  const allNewAds = await db.getLatestAdCopy();
  await mailer.send({
    to: process.env.OWNER_EMAIL,
    subject: '🎯 New Ad Copy Ready — Upload to Facebook Ads Manager',
    body: `Your AI just generated fresh ad copy. Copy these into Facebook Ads Manager:\n\n${allNewAds.map(a => `AUDIENCE: ${a.audience}\n${a.copy}`).join('\n\n---\n\n')}`,
    isOwnerReport: true,
  });

  console.log('  ✅ Ad copy generated and emailed to owner');
}

// ══════════════════════════════════════════════════════════════
// START ALL TASKS
// ══════════════════════════════════════════════════════════════
queue.add('Process New Leads',        processNewLeads,         5 * 60 * 1000,   true);
queue.add('Email Sequences',          processEmailQueue,       60 * 60 * 1000,  true);
queue.add('Generate Social Content',  generateSocialContent,   6 * 60 * 60 * 1000);
queue.add('Post Social Content',      postScheduledContent,    60 * 60 * 1000);
queue.add('Weekly Business Report',   sendWeeklyReport,        60 * 60 * 1000);
queue.add('Support Auto-Responder',   processSupport,          15 * 60 * 1000);
queue.add('Generate Ad Copy',         generateAdCopy,          24 * 60 * 60 * 1000);

queue.start();

module.exports = queue;
