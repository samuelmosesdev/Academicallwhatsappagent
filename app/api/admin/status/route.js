import { NextResponse } from 'next/server';
import store, { storeType } from '@/lib/store';
import { geminiConfigured } from '@/lib/gemini';
import { checkConnection } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET() {
  const wa = await store.getWa();
  const conn = wa.phoneNumberId ? await checkConnection().catch(() => ({ connected: false })) : { connected: false };
  return NextResponse.json({
    gemini: geminiConfigured(),
    model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    store: storeType,
    whatsapp: { ...conn, phoneNumberId: wa.phoneNumberId, hasToken: Boolean(wa.accessToken), verifyToken: wa.verifyToken },
    appSecret: Boolean(process.env.WHATSAPP_APP_SECRET),
  });
}
