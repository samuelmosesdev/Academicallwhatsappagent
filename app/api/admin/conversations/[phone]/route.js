import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { sendText } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  const conversation = await store.getConversation(params.phone);
  const messages = await store.getMessages(params.phone, 150);
  if (conversation?.unread) await store.upsertConversation(params.phone, { unread: 0 });
  return NextResponse.json({ conversation, messages });
}

// Send a reply from the dashboard
export async function POST(req, { params }) {
  const { text } = await req.json();
  if (!text?.trim()) return NextResponse.json({ error: 'Type a message first.' }, { status: 400 });
  try {
    await sendText(params.phone, text.trim());
  } catch (e) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
  const message = await store.addMessage(params.phone, { dir: 'out', text: text.trim(), by: 'human' });
  await store.upsertConversation(params.phone, { lastAt: Date.now(), lastText: text.trim(), unread: 0 });
  return NextResponse.json({ message });
}

// Change AI on/off for this chat, name, or tag
export async function PATCH(req, { params }) {
  const patch = await req.json();
  const allowed = {};
  for (const k of ['mode', 'tag', 'name']) if (k in patch) allowed[k] = patch[k];
  return NextResponse.json({ conversation: await store.upsertConversation(params.phone, allowed) });
}
