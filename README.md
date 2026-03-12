# LedgrAI — 3 Steps. Then Never Touch It Again.

## STEP 1: Sign Up for 4 Free Accounts (30 minutes total)

### A) Anthropic API — The AI Brain ($0 to start, ~$3/month later)
1. Go to: **console.anthropic.com**
2. Sign up → Verify email
3. Go to: API Keys → Create Key
4. Copy the key (starts with `sk-ant-`)
5. Paste into `.env` as `ANTHROPIC_API_KEY`

### B) Stripe — How You Get Paid (free, 2.9% per transaction)
1. Go to: **stripe.com** → Create account
2. Complete identity verification (5 min)
3. Dashboard → Products → Create 3 products:
   - "LedgrAI Starter" → $9/month recurring
   - "LedgrAI Growth"  → $29/month recurring
   - "LedgrAI Pro"     → $49/month recurring
4. Copy each Price ID (starts with `price_`) → paste into `.env`
5. Developers → API Keys → Copy Secret Key → paste as `STRIPE_SECRET_KEY`
6. Developers → Webhooks → Add endpoint:
   `https://YOUR-DOMAIN.railway.app/stripe/webhook`
   Select: `checkout.session.completed` and `customer.subscription.deleted`
7. Copy Webhook Secret → paste as `STRIPE_WEBHOOK_SECRET`

### C) Gmail App Password — Free Email Sending
1. Go to: **myaccount.google.com/security**
2. Turn on 2-Step Verification
3. Search "App passwords" → Create one for "Mail"
4. Copy the 16-character password → paste as `SMTP_PASS`
5. Paste your Gmail address as `SMTP_USER`

### D) Railway — Free Hosting ($5/month after free tier)
1. Go to: **railway.app** → Sign up with GitHub
2. (You'll deploy here in Step 3)

---

## STEP 2: Fill In Your .env File (5 minutes)

1. Open the `.env.example` file
2. Rename it to `.env`
3. Fill in all the values from Step 1
4. Fill in `OWNER_EMAIL` with YOUR email (where you get weekly reports)
5. Fill in `ADMIN_KEY` with any random password (your dashboard key)
6. Fill in `APP_URL` with your domain (or Railway URL for now)

That's it. Leave social media keys blank for now — 
system auto-saves posts to a file for manual posting.

---

## STEP 3: Deploy to Railway (10 minutes)

1. Go to **railway.app**
2. New Project → Deploy from GitHub
3. Upload this folder (or push to GitHub first)
4. Click "Variables" → Add ALL your `.env` values one by one
5. Click Deploy
6. Copy your Railway URL (like `ledgrai-production.up.railway.app`)
7. Go back to Stripe → update webhook URL with your Railway URL
8. Update `APP_URL` in Railway variables

**Your system is now live and fully autonomous.**

---

## What Happens Now (You Do Nothing)

```
Every 5 minutes:
  → AI scores and segments every new signup
  → High-value leads get priority treatment

Every hour:
  → AI writes a personalized email for each lead
  → Sends it automatically
  → Schedules the next email in the sequence

Every 6 hours:
  → AI generates fresh social content (never repeats)
  → Queues it for optimal posting times

Every day:
  → Social posts go out automatically
  → TikTok scripts saved for you to film when you want

Every Monday 8am:
  → Full business report emailed to you
  → Conversion analysis with specific fixes
  → Revenue projections

Every 15 minutes:
  → Support emails auto-responded by AI

Every 3 days:
  → Fresh Facebook ad copy generated
  → Emailed to you ready to paste into Ads Manager

When someone pays:
  → Stripe processes payment automatically
  → You get an instant email: "💰 NEW SUBSCRIBER"
  → Customer gets welcome email
  → You do nothing
```

---

## Your Only Weekly Task (Optional — 10 minutes)

Open the manual post queue: `data/manual-post-queue.txt`

This file contains AI-written TikTok scripts ready to film.
Film them on your phone. Post them. That's it.

The more you post → more traffic → more emails → more money.
But even if you do nothing, the email sequences run forever.

---

## Your Admin Dashboard

Go to: `https://your-domain.com/admin`

Enter your `ADMIN_KEY` password.

You'll see:
- Total leads and growth
- MRR (monthly recurring revenue)  
- Conversion rate
- Every single email address
- Revenue math to $10K MRR

---

## The Math

```
Month 1:  50 leads  → 2-3 paying  = $58-87/mo
Month 3:  300 leads → 15 paying   = $435/mo
Month 6:  1,000 leads → 50 paying = $1,450/mo
Month 12: 5,000 leads → 250 paying = $7,250/mo

Fixed costs: ~$8/month total
Everything above that = profit
```

One viral TikTok = 10,000+ views = 500+ leads = $14,500/year.

---

## Total Money Spent to Launch

| Item | Cost |
|------|------|
| Railway hosting | $5/mo |
| Domain (Namecheap) | $12/year = $1/mo |
| Anthropic AI | ~$3/mo at 1,000 leads |
| Everything else | $0 |
| **Total** | **~$9/month** |

You profit from your very first $9 subscriber.
