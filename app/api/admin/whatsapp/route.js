import { NextResponse } from 'next/server';
import store from '@/lib/store';
import { checkConnection } from '@/lib/whatsapp';

export const dynamic = 'force-dynamic';

// Save connection details (either the Cloud API details or the QR bridge address), then test them
export async function PUT(req) {
  const b = await req.json();
  const patch = {};
  if (b.provider === 'bridge' || b.provider === 'cloud') patch.provider = b.provider;
  if (b.phoneNumberId?.trim()) patch.phoneNumberId = b.phoneNumberId.trim();
  if (b.accessToken?.trim()) patch.accessToken = b.accessToken.trim();
  if (b.verifyToken?.trim()) patch.verifyToken = b.verifyToken.trim();
  if (b.bridgeUrl?.trim()) {
    let u = b.bridgeUrl.trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
    patch.bridgeUrl = u;
  }
  if (b.bridgeSecret?.trim()) patch.bridgeSecret = b.bridgeSecret.trim();
  await store.saveWa(patch);
  return NextResponse.json(await checkConnection());
}

export async function POST() {
  return NextResponse.json(await checkConnection());
}
