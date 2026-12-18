import { NextResponse } from 'next/server';
import store from '@/lib/store';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ leads: await store.listLeads() });
}

export async function PATCH(req) {
  const { id, status } = await req.json();
  return NextResponse.json({ lead: await store.updateLead(id, { status }) });
}
