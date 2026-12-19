import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { handleIncoming } from '@/lib/agent';
import { safeCompare } from '@/lib/session';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// The QR bridge posts every new WhatsApp message here.
export async function POST(req) {
  const wa = await store.getWa();
  if (!wa.bridgeSecret || !safeCompare(req.headers.get('x-bridge-secret') || '', wa.bridgeSecret)) {
    return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  }
  const m = await req.json().catch(() => null);
  if (!m?.from) return NextResponse.json({ error: 'Bad message' }, { status: 400 });
  await handleIncoming({ from: m.from, name: m.name || '', id: m.id, text: m.text || '', type: m.type || 'text' });
  return NextResponse.json({ ok: true });
}
