# LEDGRAI — 3 STEPS. THEN YOU'RE DONE FOREVER.
# ══════════════════════════════════════════════

## STEP 1 — GET YOUR 3 FREE KEYS (20 minutes)

### Key 1: Anthropic API (the AI brain)
1. Go to: console.anthropic.com
2. Sign up (free)
3. Click "API Keys" → "Create Key"
4. Copy it → paste into .env as ANTHROPIC_API_KEY
5. Add $10 credit (lasts months — 1000 AI emails costs ~$0.30)

### Key 2: Stripe (collect money)
1. Go to: stripe.com
2. Sign up (free — they take 2.9% only when you earn)
3. Dashboard → Developers → API Keys
4. Copy "Secret key" → paste into .env as STRIPE_SECRET_KEY
5. Create 3 products:
   - "LedgrAI Starter" → $9/month recurring
   - "LedgrAI Growth"  → $29/month recurring
   - "LedgrAI Pro"     → $49/month recurring

### Key 3: Resend (send emails)
1. Go to: resend.com
2. Sign up (free — 3,000 emails/month free forever)
3. API Keys → Create API Key
4. Copy it → paste into .env as RESEND_API_KEY
5. Add your domain for sending (or use their free subdomain)

---

## STEP 2 — DEPLOY TO RAILWAY (5 minutes, free)

1. Go to: github.com → Create free account → New repository
   Name it: ledgrai
   
2. Upload this entire folder to the repo:
   - Drag and drop all files into GitHub's upload page
   
3. Go to: railway.app → Sign in with GitHub
   
4. Click "New Project" → "Deploy from GitHub repo" → select ledgrai
   
5. Click "Variables" → Add each line from your .env file
   
6. Click "Deploy" — Railway gives you a URL like:
   ledgrai.up.railway.app
   
7. Go to: namecheap.com → Buy ledgrai.com (~$12/year)
   Point DNS to Railway (they give you exact instructions)

8. Back in Railway → Settings → Add custom domain → ledgrai.com

That's it. Your site is live. The machine is running.

---

## STEP 3 — TEST IT (2 minutes)

1. Go to your live site
2. Enter YOUR email in the waitlist form
3. Check your inbox — you should get an AI-written welcome email within 60 seconds
4. Go to: yoursite.com/admin.html
5. Enter your ADMIN_KEY
6. You should see yourself as lead #1

**If all 3 work, you're done. Forever.**

---

## WHAT HAPPENS NEXT (you do nothing)

Every 15 minutes:
→ System checks who's due for their next email
→ AI writes them a personalized message
→ Email sends automatically

Every morning:
→ AI generates a TikTok script for today
→ AI generates a Facebook post
→ Saves it to your admin dashboard to copy/post

Every evening:
→ You get an email: "X new leads today, $X MRR"

Every Sunday:
→ Full AI analysis of your business
→ 3 specific actions to grow faster
→ Revenue projections

When someone pays:
→ Stripe webhook fires instantly
→ They get a welcome email
→ You get a "💰 NEW SUBSCRIBER" alert
→ Their subscription auto-renews monthly

You never touch the code again.
You open Stripe.
You collect money.

---

## TOTAL MONTHLY COSTS

| Service     | Cost              |
|-------------|-------------------|
| Railway     | Free (then $5/mo) |
| Domain      | $1/mo             |
| Resend      | Free (3k emails)  |
| Anthropic   | ~$2/mo            |
| Stripe      | 2.9% of revenue   |
| **TOTAL**   | **~$8/mo fixed**  |

First dollar comes in → you're profitable.

---

## THE MATH

100 subscribers × $29 avg = $2,900 MRR
Cost to serve them: $8/month
Profit margin: 99.7%

That's the machine.
