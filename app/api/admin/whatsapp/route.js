import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { checkConnection } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

// Save the WhatsApp Cloud API details, then test them
export async function PUT(req) {
  const { phoneNumberId, accessToken, verifyToken } = await req.json();
  const patch = {};
  if (phoneNumberId?.trim()) patch.phoneNumberId = phoneNumberId.trim();
  if (accessToken?.trim()) patch.accessToken = accessToken.trim();
  if (verifyToken?.trim()) patch.verifyToken = verifyToken.trim();
  await store.saveWa(patch);
  return NextResponse.json(await checkConnection());
}

export async function POST() {
  return NextResponse.json(await checkConnection());
}
