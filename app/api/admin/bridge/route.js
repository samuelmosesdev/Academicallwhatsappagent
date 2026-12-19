import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { bridgeCall } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// Live link status + QR code for the dashboard
export async function GET() {
  const wa = await store.getWa();
  if (!wa.bridgeUrl) return NextResponse.json({ state: 'not_set' });
  try {
    return NextResponse.json(await bridgeCall(wa, '/status'));
  } catch (e) {
    return NextResponse.json({ state: 'unreachable', error: e.message });
  }
}

// { action: 'pair', phone } -> 8-character pairing code    { action: 'logout' } -> unlink the number
export async function POST(req) {
  const { action, phone } = await req.json();
  const wa = await store.getWa();
  try {
    if (action === 'pair') return NextResponse.json(await bridgeCall(wa, '/pair', { phone }));
    if (action === 'logout') return NextResponse.json(await bridgeCall(wa, '/logout', {}));
    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
