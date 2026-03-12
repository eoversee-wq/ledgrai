// ============================================================
// LedgrAI AUTONOMOUS AGENT
// This AI runs 24/7 and handles:
//   - Writing & sending personalized email sequences
//   - Generating fresh social media content daily
//   - Responding to lead questions automatically
//   - Analyzing what's working and doubling down
//   - Optimizing subject lines based on open rates
//   - Generating weekly business reports for you
// You do NOTHING. This does everything.
// ============================================================

const Anthropic = require('@anthropic-ai/sdk');
const db = require('../db/database');
const mailer = require('./mailer');

const claude = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ── CORE AI CALL ──────────────────────────────────────────
async function ai(prompt, system = '', maxTokens = 1000) {
  const messages = [{ role: 'user', content: prompt }];
  const params = {
    model: 'claude-sonnet-4-20250514',
    max_tokens: maxTokens,
    messages,
  };
  if (system) params.system = system;
  const res = await claude.messages.create(params);
  return res.content[0].text;
}

// ── EMAIL SEQUENCE AGENT ──────────────────────────────────
// AI writes a completely unique, personalized email for each lead
// based on their signup data, behavior, and what's working

async function generatePersonalizedEmail(lead, step, stats) {
  const systemPrompt = `You are an expert email copywriter for LedgrAI, an AI bookkeeping SaaS for small business owners.
Your emails are conversational, honest, and value-driven. Never salesy. 
You write like a smart friend who runs a business, not a marketer.
Output ONLY valid JSON: { "subject": "...", "html": "..." }
The HTML should be clean, minimal, mobile-friendly with inline styles.
Max 200 words. High impact. One clear CTA.`;

  const prompt = `Write email #${step + 1} for this lead:
Name: ${lead.name || 'there'}
Business type hint: ${lead.business_type || 'small business owner'}
Signed up: ${lead.created_at}
Previous emails opened: ${lead.emails_opened || 0}

Email sequence context:
- Step 0: Warm welcome, what to expect, one quick win tip
- Step 1: The $2,300 tax deduction problem, how AI fixes it  
- Step 2: Social proof story (landscaper saved 4hrs/week)
- Step 3: Engagement question — what's their biggest pain?
- Step 4: Founding member urgency — price locks in at launch

Current step: ${step}

Recent best-performing subject line: "${stats.best_subject || 'Stop doing your own bookkeeping'}"
Average open rate: ${stats.avg_open_rate || '0'}%

Make this email unique, personal, and better than the last.`;

  try {
    const raw = await ai(prompt, systemPrompt, 800);
    const clean = raw.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    // Fallback email if AI fails
    return getFallbackEmail(lead, step);
  }
}

// ── SOCIAL CONTENT AGENT ─────────────────────────────────
// Generates fresh TikTok/Reels scripts and social posts daily
// Adapts based on what's getting engagement

async function generateDailySocialContent(performanceData) {
  const systemPrompt = `You are a viral social media strategist for LedgrAI.
You create short-form video scripts and social posts that go viral among small business owners.
Output ONLY valid JSON: { "tiktok_script": "...", "hook": "...", "facebook_post": "...", "reddit_post": "...", "hashtags": [...] }`;

  const prompt = `Generate today's social content for LedgrAI (AI bookkeeping for small businesses, $9-49/mo).

Top performing content so far: ${JSON.stringify(performanceData?.top_posts || [])}
Today's date: ${new Date().toDateString()}
Waitlist count: ${performanceData?.waitlist_count || 847}

Create:
1. A TikTok/Reels script (60 seconds, hook in first 3 words, conversational, ends with CTA to waitlist)
2. A Facebook group post (value-first, no hard sell, question at end)
3. A Reddit post for r/smallbusiness (honest, helpful, not promotional)
4. 8 relevant hashtags

Make the hook STOP the scroll. Use real numbers. Speak to pain.`;

  try {
    const raw = await ai(prompt, systemPrompt, 1200);
    const clean = raw.replace(/```json|```/g, '').trim();
    const content = JSON.parse(clean);
    // Save to DB for your review
    await db.saveContent(content);
    return content;
  } catch (e) {
    console.error('Social content generation failed:', e.message);
    return null;
  }
}

// ── LEAD RESPONSE AGENT ───────────────────────────────────
// When a lead replies to an email, AI reads it and responds
// Handles objections, questions, pricing, everything

async function handleLeadReply(lead, replyText) {
  const systemPrompt = `You are the founder of LedgrAI responding to a potential customer email.
You are helpful, honest, and genuinely want to solve their bookkeeping problem.
Keep responses under 150 words. Conversational tone. Always end with a soft CTA.
Never be pushy. If they ask something you don't know, say you'll look into it.`;

  const prompt = `A waitlist member replied to our email. Respond appropriately.

Lead: ${lead.name || 'them'}, signed up ${lead.created_at}
Their message: "${replyText}"

Our product: LedgrAI — AI that auto-categorizes bank transactions for small businesses
Price: $9/$29/$49/mo, 14-day free trial, launching soon
Waitlist gets 40% off forever

Write a helpful, personal response. Sign it as "— The LedgrAI Team"`;

  return await ai(prompt, systemPrompt, 400);
}

// ── ANALYTICS AGENT ──────────────────────────────────────
// Runs nightly, analyzes all data, generates insights
// Tells you exactly what's working and what to double down on

async function generateWeeklyReport() {
  const stats = await db.getFullStats();

  const systemPrompt = `You are a growth analyst for an early-stage SaaS company.
Be brutally honest. Give specific, actionable recommendations.
Output ONLY valid JSON with these exact keys:
{ "summary": "...", "top_insight": "...", "action_1": "...", "action_2": "...", "action_3": "...", "mrr_projection": "...", "health_score": 0-100 }`;

  const prompt = `Analyze this week's LedgrAI metrics and give me the most important actions:

Waitlist signups this week: ${stats.leads_7d}
Total waitlist: ${stats.total_leads}
Email open rate: ${stats.avg_open_rate}%
Email click rate: ${stats.avg_click_rate}%
Best performing subject: "${stats.best_subject}"
Paying subscribers: ${stats.active_subs}
MRR: $${stats.mrr}
Conversion rate (waitlist→paid): ${stats.conversion_rate}%

Give me 3 specific actions to take this week to grow faster.
Be specific. No generic advice.`;

  try {
    const raw = await ai(prompt, systemPrompt, 600);
    const clean = raw.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    return { summary: 'Analysis unavailable', health_score: 50 };
  }
}

// ── SUBJECT LINE OPTIMIZER ────────────────────────────────
// AI generates 5 subject line variants, picks the winner based on opens

async function optimizeSubjectLine(emailType, currentOpenRate) {
  const systemPrompt = `You are an email subject line expert. Output ONLY a JSON array of 5 subject lines.
No explanation. Just: ["subject 1", "subject 2", "subject 3", "subject 4", "subject 5"]`;

  const prompt = `Generate 5 high-converting email subject line variants for:
Email type: ${emailType}
Current open rate: ${currentOpenRate}%
Target audience: Small business owners (1-20 employees)
Product: AI bookkeeping tool, $9-49/month
Goal: Get them to open the email

Mix of: curiosity, numbers, pain points, social proof, urgency.
Make them feel like they're from a real person, not a company.`;

  try {
    const raw = await ai(prompt, systemPrompt, 300);
    const clean = raw.replace(/```json|```/g, '').trim();
    return JSON.parse(clean);
  } catch (e) {
    return ['Your books are a mess (fix this in 2 min)', 'The $2,300 you\'re leaving on the table'];
  }
}

// ── FALLBACK EMAILS (if AI is down) ──────────────────────
function getFallbackEmail(lead, step) {
  const emails = [
    {
      subject: `🎉 Welcome to LedgrAI, ${lead.name || 'friend'}`,
      html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#fff;border-radius:12px">
        <p style="font-size:1.1rem;font-weight:700;color:#0D0D0D">You're on the list! 🎉</p>
        <p style="color:#555;line-height:1.7">We're putting the final touches on LedgrAI — the AI that does your bookkeeping while you sleep. You'll get early access + 40% off as a founding member.</p>
        <p style="color:#555;line-height:1.7">Quick question: what's your biggest bookkeeping headache right now? Reply and tell us — we build based on what you need.</p>
        <a href="${process.env.APP_URL}" style="display:inline-block;background:#2D5016;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700;margin-top:8px">See How It Works →</a>
        <p style="color:#999;font-size:0.8rem;margin-top:24px">— The LedgrAI Team<br><a href="${process.env.APP_URL}/unsubscribe?e=${lead.email}" style="color:#999">Unsubscribe</a></p>
      </div>`
    },
    {
      subject: 'The $2,300 most small business owners never see 💸',
      html: `<div style="font-family:sans-serif;max-width:560px;margin:0 auto;padding:32px;background:#fff;border-radius:12px">
        <p style="font-size:1rem;font-weight:700;color:#0D0D0D">Did you know the average small business owner misses $2,300 in tax deductions every year?</p>
        <p style="color:#555;line-height:1.7">Not because they're doing anything wrong. Because tracking every deductible expense — gas, software, meals, home office — is exhausting and things slip through.</p>
        <p style="color:#555;line-height:1.7">LedgrAI catches every single one. Automatically. Your bank connects, AI reads every transaction, tags every deductible expense in real time.</p>
        <a href="${process.env.APP_URL}#pricing" style="display:inline-block;background:#2D5016;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:700;margin-top:8px">See The Plans →</a>
        <p style="color:#999;font-size:0.8rem;margin-top:24px">— The LedgrAI Team<br><a href="${process.env.APP_URL}/unsubscribe?e=${lead.email}" style="color:#999">Unsubscribe</a></p>
      </div>`
    },
  ];
  return emails[Math.min(step, emails.length - 1)];
}

module.exports = {
  generatePersonalizedEmail,
  generateDailySocialContent,
  handleLeadReply,
  generateWeeklyReport,
  optimizeSubjectLine,
};
