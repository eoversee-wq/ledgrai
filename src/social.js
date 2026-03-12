// ============================================================
// LedgrAI — Social Media Auto-Poster
// Auto-posts to: Reddit (free API), Twitter/X, Facebook Pages
// Falls back to manual queue if API unavailable
// ============================================================

require('dotenv').config();
const fetch = (...args) => import('node-fetch').then(({default: f}) => f(...args));

// ── REDDIT POSTER ────────────────────────────────────────────
// Reddit API is FREE and doesn't require payment
async function postToReddit(content) {
  if (!process.env.REDDIT_CLIENT_ID) {
    return { success: false, reason: 'No Reddit credentials' };
  }

  try {
    // Get access token
    const tokenRes = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'LedgrAI/1.0',
      },
      body: 'grant_type=password&username=' + process.env.REDDIT_USERNAME +
            '&password=' + process.env.REDDIT_PASSWORD,
    });

    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) return { success: false, reason: 'Reddit auth failed' };

    // Extract title and body from content
    const lines = content.split('\n');
    const title = lines[0].replace(/^[#*]+\s*/, '').substring(0, 300);
    const body = lines.slice(1).join('\n').trim();

    // Post to subreddit
    const subreddits = ['smallbusiness', 'Entrepreneur', 'freelance'];
    const subreddit = subreddits[Math.floor(Math.random() * subreddits.length)];

    const postRes = await fetch('https://oauth.reddit.com/api/submit', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'LedgrAI/1.0',
      },
      body: new URLSearchParams({
        sr: subreddit,
        kind: 'self',
        title,
        text: body,
        nsfw: 'false',
        spoiler: 'false',
      }),
    });

    const postData = await postRes.json();
    if (postData.success === false) return { success: false, reason: postData.message };

    return { success: true, url: postData.jquery?.[10]?.[3]?.[0] };
  } catch (err) {
    return { success: false, reason: err.message };
  }
}

// ── TWITTER/X POSTER ─────────────────────────────────────────
async function postToTwitter(content) {
  if (!process.env.TWITTER_BEARER_TOKEN) {
    return { success: false, reason: 'No Twitter credentials' };
  }

  try {
    // Split into thread if too long
    const maxLen = 280;
    const tweets = [];
    const paragraphs = content.split('\n\n').filter(p => p.trim());

    let current = '';
    for (const para of paragraphs) {
      if ((current + '\n\n' + para).length > maxLen) {
        if (current) tweets.push(current.trim());
        current = para;
      } else {
        current = current ? current + '\n\n' + para : para;
      }
    }
    if (current) tweets.push(current.trim());

    // Post first tweet
    const firstRes = await fetch('https://api.twitter.com/2/tweets', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.TWITTER_BEARER_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: tweets[0]?.substring(0, 280) }),
    });

    const firstData = await firstRes.json();
    if (!firstData.data?.id) return { success: false, reason: 'Twitter post failed' };

    return { success: true, tweet_id: firstData.data.id };
  } catch (err) {
    return { success: false, reason: err.message };
  }
}

// ── FACEBOOK POSTER ──────────────────────────────────────────
async function postToFacebook(content) {
  if (!process.env.FACEBOOK_PAGE_TOKEN || !process.env.FACEBOOK_PAGE_ID) {
    return { success: false, reason: 'No Facebook credentials' };
  }

  try {
    const res = await fetch(
      `https://graph.facebook.com/v18.0/${process.env.FACEBOOK_PAGE_ID}/feed`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: content.substring(0, 63206), // FB limit
          access_token: process.env.FACEBOOK_PAGE_TOKEN,
        }),
      }
    );

    const data = await res.json();
    if (data.error) return { success: false, reason: data.error.message };
    return { success: true, post_id: data.id };
  } catch (err) {
    return { success: false, reason: err.message };
  }
}

// ── SAVE TO MANUAL QUEUE (fallback) ──────────────────────────
function saveToManualQueue(platform, content) {
  const fs = require('fs');
  const path = require('path');
  const queueFile = path.join(__dirname, '../data/manual-post-queue.txt');

  const entry = `\n${'='.repeat(60)}\n[${new Date().toISOString()}] POST TO: ${platform.toUpperCase()}\n${'='.repeat(60)}\n${content}\n`;

  fs.appendFileSync(queueFile, entry);
  console.log(`  📋 Saved to manual queue: ${queueFile}`);
}

// ── MAIN POSTER ───────────────────────────────────────────────
async function post(platform, content) {
  let result;

  switch (platform) {
    case 'reddit':
      result = await postToReddit(content);
      break;
    case 'twitter':
      result = await postToTwitter(content);
      break;
    case 'facebook':
      result = await postToFacebook(content);
      break;
    case 'tiktok':
      // TikTok requires video, so we save to manual queue with script
      result = { success: false, reason: 'TikTok requires video upload' };
      break;
    default:
      result = { success: false, reason: `Unknown platform: ${platform}` };
  }

  if (!result.success) {
    // Save to manual queue as fallback
    saveToManualQueue(platform, content);
    console.log(`  ⚠️  ${platform}: ${result.reason} → saved to manual queue`);
    return false;
  }

  console.log(`  ✅ Posted to ${platform}:`, result.url || result.post_id || result.tweet_id || 'OK');
  return true;
}

module.exports = { post, postToReddit, postToTwitter, postToFacebook };
