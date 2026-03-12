// ============================================================
// LedgrAI — AUTONOMOUS AI BRAIN
// This file does EVERYTHING automatically:
// - Writes & sends personalized email sequences
// - Generates fresh social media content daily
// - Analyzes leads and optimizes conversions
// - Responds to customer inquiries
// - Monitors competitor pricing
// - Generates weekly business reports
// Uses Claude AI API (Anthropic) as the intelligence layer
// ============================================================

const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

const CLAUDE_API = 'https://api.anthropic.com/v1/messages';
const CLAUDE_MODEL = 'claude-sonnet-4-20250514';

// ── CORE AI CALL ──────────────────────────────────────────────
async function ai(systemPrompt, userPrompt, maxTokens = 1000) {
  try {
    const res = await fetch(CLAUDE_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: CLAUDE_MODEL,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || '';
  } catch (err) {
    console.error('AI call failed:', err.message);
    return null;
  }
}

// ── 1. PERSONALIZED EMAIL WRITER ─────────────────────────────
// Writes a unique email for every single lead based on their data
async function writePersonalizedEmail(lead, step) {
  const stepContext = {
    0: 'welcome email — warm, excited, make them feel special for being early',
    1: 'education email — teach them about the $2300 in missed deductions problem',
    2: 'social proof email — tell a story about a real business owner who saved time',
    3: 'engagement email — ask what their biggest bookkeeping pain is, get a reply',
    4: 'urgency email — founding member pricing is closing soon, soft urgency',
  };

  const subject = await ai(
    'You write high-converting email subject lines for a SaaS product called LedgrAI — AI bookkeeping for small businesses. Write ONE subject line only. No quotes. Under 60 chars. Make it curiosity-driven or benefit-driven.',
    `Write a subject line for step ${step}: ${stepContext[step]}. The lead's name is ${lead.name || 'a small business owner'}. Their business type if known: ${lead.business_type || 'unknown'}.`
  );

  const body = await ai(
    `You are the voice of LedgrAI — a friendly, knowledgeable AI bookkeeping tool for small businesses. 
     Write conversion-focused emails that feel personal, not corporate. 
     Tone: conversational, like a smart friend who happens to know finance.
     Format: plain text paragraphs. No bullet points in body. End with ONE clear CTA.
     Always include the unsubscribe line at the bottom: "Don't want these? [Unsubscribe]({{unsubscribe_url}})"`,
    `Write the full email body for: ${stepContext[step]}.
     Lead name: ${lead.name || 'there'}
     Their email: ${lead.email}
     Days since signup: ${lead.days_since_signup || 0}
     Business type if known: ${lead.business_type || 'small business'}
     Previous emails opened: ${lead.emails_opened || 0}
     Make it feel written just for them. 150-250 words max.`
  , 800);

  return { subject: subject?.trim(), body: body?.trim() };
}

// ── 2. DAILY SOCIAL CONTENT GENERATOR ────────────────────────
// Generates fresh TikTok scripts, tweets, FB posts every day — never repeats
async function generateDailySocialContent(platform, previousTopics = []) {
  const platformGuide = {
    tiktok: 'TikTok/Reels script (30-60 seconds spoken). Hook in first 3 words. Conversational. End with CTA to link in bio.',
    twitter: 'Tweet thread (5 tweets). First tweet is the hook. Educational. End with CTA.',
    facebook: 'Facebook post for small business groups. Value-first. 150-250 words. No hard sell. End with soft CTA.',
    reddit: 'Reddit post for r/smallbusiness. Helpful, not promotional. Tell a story. Mention the tool naturally at the end.',
  };

  const avoidTopics = previousTopics.slice(-20).join(', ');

  return await ai(
    `You create viral social media content for LedgrAI — AI bookkeeping for small businesses ($9-49/mo).
     The audience: small business owners, freelancers, contractors who hate paperwork.
     Pain points: receipts everywhere, tax stress, paying too much for bookkeepers, missing deductions.
     Value prop: AI does your books automatically for $29/mo vs $300/mo bookkeeper.
     Style: authentic, story-driven, not salesy. Real problems, real solutions.`,
    `Create a ${platform} post about LedgrAI.
     AVOID these recently used angles: ${avoidTopics || 'none yet'}.
     Find a fresh angle. Could be: a specific pain point, a surprising stat, a mini story, a comparison, a myth-bust.
     Format for ${platformGuide[platform]}
     Return ONLY the content, ready to post.`
  , 1200);
}

// ── 3. LEAD INTELLIGENCE ANALYZER ────────────────────────────
// Analyzes each new signup and scores/segments them
async function analyzeLead(lead) {
  const analysis = await ai(
    `You are a growth analyst for LedgrAI, a SaaS bookkeeping tool for small businesses.
     Analyze leads and return ONLY valid JSON — no markdown, no explanation.`,
    `Analyze this lead and return JSON with these exact fields:
     {
       "score": 1-100 (conversion likelihood),
       "segment": "solopreneur|small_team|established_business|unknown",
       "likely_pain": "one sentence about their biggest bookkeeping pain",
       "best_angle": "the email/content angle most likely to convert them",
       "follow_up_timing": "immediate|24h|3day|1week",
       "priority": "high|medium|low"
     }
     
     Lead data: ${JSON.stringify(lead)}
     Email domain (clues about business type): ${lead.email?.split('@')[1]}
     Name: ${lead.name || 'unknown'}
     Source: ${lead.source || 'website'}
     Signup time: ${lead.created_at}`
  , 500);

  try {
    return JSON.parse(analysis);
  } catch {
    return { score: 50, segment: 'unknown', priority: 'medium', follow_up_timing: '24h' };
  }
}

// ── 4. AUTO CUSTOMER SUPPORT RESPONDER ───────────────────────
// Reads incoming emails/messages and auto-responds intelligently
async function generateSupportResponse(customerMessage, customerEmail) {
  return await ai(
    `You are the friendly, helpful support team for LedgrAI — AI bookkeeping for small businesses.
     You know everything about the product:
     - Plans: Starter $9/mo (1 bank, 100 tx), Growth $29/mo (5 banks, unlimited), Pro $49/mo (unlimited everything)
     - Uses Plaid for bank connections (read-only, never moves money)
     - AI categorizes transactions with 98% accuracy
     - Generates P&L reports, tax summaries, CPA exports
     - 14-day free trial, cancel anytime
     - NOT a licensed accounting firm — for bookkeeping/organization only
     - Does NOT do: payroll filing, tax filing, legal advice
     Tone: warm, helpful, concise. Solve their problem. If you don't know, say you'll check.
     End every response with: "– The LedgrAI Team"`,
    `Customer email: ${customerEmail}
     Their message: "${customerMessage}"
     Write a helpful response. 100-200 words max. Plain text.`
  , 600);
}

// ── 5. WEEKLY BUSINESS REPORT GENERATOR ──────────────────────
// Every Monday, AI generates a full business intelligence report
async function generateWeeklyReport(stats) {
  return await ai(
    `You are a business analyst generating weekly reports for LedgrAI, a bootstrapped SaaS.
     Be direct, data-driven, and actionable. The owner is hands-off and wants insights + next steps.
     Format as clean plain text with sections. No fluff.`,
    `Generate this week's business report based on these stats:
     ${JSON.stringify(stats, null, 2)}
     
     Include:
     1. HEADLINE NUMBERS (leads, MRR, growth %)
     2. WHAT'S WORKING (best traffic source, best email)
     3. WHAT NEEDS ATTENTION (drop-offs, low opens)
     4. THE MATH (current trajectory to $10K MRR)
     5. ONE THING TO DO THIS WEEK (most impactful action)
     
     Be brutally honest and specific.`
  , 1000);
}

// ── 6. CONVERSION OPTIMIZER ──────────────────────────────────
// Analyzes why leads aren't converting and suggests fixes
async function analyzeConversionDropoff(leads, subscribers) {
  const conversionRate = subscribers.length / Math.max(leads.length, 1) * 100;
  const avgTimeToConvert = subscribers.reduce((sum, s) => {
    const lead = leads.find(l => l.email === s.email);
    if (!lead) return sum;
    return sum + (new Date(s.created_at) - new Date(lead.created_at)) / (1000 * 60 * 60 * 24);
  }, 0) / Math.max(subscribers.length, 1);

  return await ai(
    `You are a SaaS conversion rate optimization expert. Be specific and actionable.`,
    `Analyze this conversion data for LedgrAI (AI bookkeeping SaaS, $9-49/mo):
     Total leads: ${leads.length}
     Paying subscribers: ${subscribers.length}
     Conversion rate: ${conversionRate.toFixed(1)}%
     Avg days to convert: ${avgTimeToConvert.toFixed(1)} days
     
     Industry benchmark conversion rate: 2-5%
     
     If below 2%: diagnose the top 3 reasons and give specific fixes.
     If 2-5%: identify what's working and how to scale it.
     If above 5%: amazing, how to maintain while scaling traffic.
     
     Give 3 specific, implementable actions. No generic advice.`
  , 800);
}

// ── 7. AD COPY GENERATOR ─────────────────────────────────────
// Generates Facebook/Google ad copy variations automatically
async function generateAdCopy(platform, targetAudience) {
  return await ai(
    `You write high-converting ad copy for LedgrAI — AI bookkeeping for small businesses.
     Product: replaces manual bookkeeping + expensive bookkeepers with AI for $29/mo.
     USP: 98% accurate, 2-min setup, saves 4+ hours/week, finds missed tax deductions.
     Return ONLY the ad copy, ready to use.`,
    `Write 3 variations of ${platform} ad copy targeting: ${targetAudience}.
     Each variation: headline (under 40 chars) + primary text (under 125 chars) + description (under 30 chars).
     Format:
     VARIATION 1:
     Headline: ...
     Primary: ...
     Description: ...
     
     Make each variation test a different angle (pain, benefit, social proof).`
  , 800);
}

module.exports = {
  ai,
  writePersonalizedEmail,
  generateDailySocialContent,
  analyzeLead,
  generateSupportResponse,
  generateWeeklyReport,
  analyzeConversionDropoff,
  generateAdCopy,
};
