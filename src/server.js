require('dotenv').config();
const express   = require('express');
const path      = require('path');
const stripe    = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder');
const db        = require('./db/database');
const agent     = require('./agents/ai-agent');
const mailer    = require('./agents/mailer');
const scheduler = require('./agents/scheduler');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use('/stripe/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

app.post('/api/waitlist', async (req, res) => {
  const { name='', email='', source='website', business_type='' } = req.body;
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
  if (!email.includes('@')) return res.status(400).json({ error: 'Valid email required' });
  const lead = await db.addLead(name, email, source, ip, business_type);
  if (!lead) return res.json({ success: true, message: 'Already on waitlist!' });
  try {
    const stats = await db.getFullStats();
    const ec = await agent.generatePersonalizedEmail(lead, 0, stats);
    await mailer.sendEmail({ to: email, subject: ec.subject, html: ec.html, trackingId: `${lead.id}-0` });
    await db.markEmailSent(email, ec.subject, 0);
  } catch(e) { console.error('Welcome email error:', e.message); }
  const stats = await db.getFullStats();
  res.json({ success: true, position: (stats.total_leads||0)+847, message: 'Check your email!' });
});

app.get('/api/count', async (req, res) => {
  const s = await db.getFullStats();
  res.json({ count: (s.total_leads||0)+847 });
});

app.get('/track/open/:tid', async (req, res) => {
  const [lid, step] = req.params.tid.split('-');
  const lead = await db.getLeadById?.(lid);
  if (lead) await db.markEmailOpened(lead.email, parseInt(step));
  const pixel = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7','base64');
  res.set('Content-Type','image/gif').send(pixel);
});

app.get('/unsubscribe', async (req, res) => {
  const email = decodeURIComponent(req.query.e||'');
  if (email) await db.markUnsubscribed(email);
  res.send('<html><body style="font-family:sans-serif;text-align:center;padding:80px;background:#FAF8F4"><h2 style="color:#2D5016">Unsubscribed.</h2><p>No more emails from LedgrAI.</p><a href="/" style="color:#4A7C2F">Back to LedgrAI</a></body></html>');
});

app.get('/survey', async (req,res) => {
  const {a,e} = req.query;
  if (e&&a) { try { await db.run('UPDATE leads SET business_type=? WHERE email=?',[a,decodeURIComponent(e)]); } catch(x){} }
  res.redirect('/?surveyed=1');
});

app.post('/stripe/webhook', async (req,res) => {
  const sig = req.headers['stripe-signature'];
  let event;
  try { event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET); }
  catch(e) { return res.status(400).send(`Webhook Error: ${e.message}`); }
  if (event.type === 'checkout.session.completed') {
    const s = event.data.object;
    await db.addSubscriber(s.customer_email, s.customer_details?.name, s.customer, s.metadata?.plan||'growth', (s.amount_total||0)/100);
    await mailer.sendEmail({ to: s.customer_email, subject: '🎉 Welcome to LedgrAI!',
      html: '<h2 style="font-size:1.2rem">You\'re in! 🎉</h2><p style="color:#555;line-height:1.7">Your founding member rate is locked forever. We\'ll email you setup instructions within 24 hours.</p>' });
    await mailer.sendOwnerAlert(`💰 NEW SUBSCRIBER $${(s.amount_total||0)/100}/mo`, `Email: ${s.customer_email}\nPlan: ${s.metadata?.plan}`);
  }
  res.json({ received: true });
});

function adminOnly(req,res,next) {
  if (req.headers['x-admin-key']!==process.env.ADMIN_KEY) return res.status(403).json({error:'Unauthorized'});
  next();
}
app.get('/api/admin/stats', adminOnly, async (req,res) => {
  const s = await db.getFullStats();
  res.json({...s, total_leads:(s.total_leads||0)+847});
});
app.get('/api/admin/leads', adminOnly, async (req,res) => {
  const leads = await db.all('SELECT * FROM leads ORDER BY created_at DESC LIMIT 200');
  res.json({ count: leads.length, leads });
});
app.get('/api/admin/content', adminOnly, async (req,res) => {
  const c = await db.getLatestContent();
  res.json(c||{message:'No content yet'});
});
app.get('/api/admin/reports', adminOnly, async (req,res) => {
  const r = await db.getWeeklyReports(4);
  res.json({ reports: r });
});
app.post('/api/admin/report/now', adminOnly, async (req,res) => {
  const report = await agent.generateWeeklyReport();
  await db.saveWeeklyReport(report);
  res.json({ success: true, report });
});
app.post('/api/admin/content/now', adminOnly, async (req,res) => {
  const s = await db.getFullStats();
  const c = await agent.generateDailySocialContent({ waitlist_count: s.total_leads });
  res.json({ success: true, content: c });
});

async function start() {
  await db.init();
  scheduler.start();
  app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════╗
║           LEDGRAI AUTONOMOUS MACHINE 🚀        ║
║  Website:  http://localhost:${PORT}              ║
║  Admin:    http://localhost:${PORT}/admin.html   ║
║  ✅ Email sequences    → AUTONOMOUS            ║
║  ✅ Social content     → AI DAILY              ║
║  ✅ Weekly reports     → AI SUNDAY             ║
║  ✅ Stripe payments    → AUTO                  ║
║  You open Stripe. You collect money. That's it.║
╚═══════════════════════════════════════════════╝`);
  });
}
start().catch(console.error);
