import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { generateReply } from '@/lib/agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Playground: ask the AI a question the way a student would, nothing is sent on WhatsApp.
export async function POST(req) {
  const { text, draft } = await req.json();
  try {
    const settings = { ...(await store.getSettings()), ...(draft || {}) };
    const t0 = Date.now();
    const out = await generateReply(settings, [{ dir: 'in', text }]);
    return NextResponse.json({ ...out, ms: Date.now() - t0 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
