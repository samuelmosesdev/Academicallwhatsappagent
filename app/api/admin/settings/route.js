import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { digits } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ settings: await store.getSettings() });
}

export async function PUT(req) {
  const b = await req.json();
  const keys = ['businessName', 'assistantName', 'aiEnabled', 'pauseAfterHandoff', 'tone', 'salesNumber', 'handoffMessage', 'geminiModel', 'knowledge', 'corrections'];
  const patch = {};
  for (const k of keys) if (k in b) patch[k] = b[k];
  if ('salesNumber' in patch) patch.salesNumber = digits(patch.salesNumber);
  if ('corrections' in patch) patch.corrections = (patch.corrections || []).filter((c) => c.q?.trim() || c.a?.trim());
  return NextResponse.json({ settings: await store.saveSettings(patch) });
}
