import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { generateSuggestions } from '@/lib/agent';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(req) {
  const { phone } = await req.json();
  try {
    const settings = await store.getSettings();
    const history = await store.getMessages(phone, 14);
    return NextResponse.json({ suggestions: await generateSuggestions(settings, history) });
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
