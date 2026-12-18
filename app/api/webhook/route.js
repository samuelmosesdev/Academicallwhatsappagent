import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { handleIncoming } from '@/lib/agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Meta calls this once when you press "Verify and save" on the webhook page.
export async function GET(req) {
  const p = new URL(req.url).searchParams;
  const wa = await store.getWa();
  if (p.get('hub.mode') === 'subscribe' && p.get('hub.verify_token') === wa.verifyToken) {
    return new Response(p.get('hub.challenge'), { status: 200 });
  }
  return new Response('Forbidden', { status: 403 });
}

// WhatsApp calls this for every new message.
export async function POST(req) {
  const raw = await req.text();

  const secret = process.env.WHATSAPP_APP_SECRET;
  if (secret) {
    const sig = req.headers.get('x-hub-signature-256') || '';
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(raw).digest('hex');
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
      return new Response('Bad signature', { status: 401 });
    }
  }

  let body;
  try { body = JSON.parse(raw); } catch { return NextResponse.json({ ok: true }); }

  const jobs = [];
  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const names = {};
      (v.contacts || []).forEach((c) => (names[c.wa_id] = c.profile?.name));
      for (const m of v.messages || []) {
        jobs.push(
          handleIncoming({
            from: m.from,
            name: names[m.from] || '',
            id: m.id,
            type: m.type,
            text: m.type === 'text' ? m.text?.body || '' : m.button?.text || m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '',
          }).catch((e) => console.error('webhook job failed', e))
        );
      }
    }
  }
  await Promise.all(jobs);
  return NextResponse.json({ ok: true });
}
