import { NextResponse } from 'next/server';
import { createSession, safeCompare } from '@/lib/session';

export async function POST(req) {
  const { email, password } = await req.json().catch(() => ({}));
  const okEmail = process.env.ADMIN_EMAIL;
  const okPass = process.env.ADMIN_PASSWORD;
  if (!okEmail || !okPass) {
    return NextResponse.json({ error: 'ADMIN_EMAIL and ADMIN_PASSWORD are not set in the environment variables yet.' }, { status: 500 });
  }
  const good = safeCompare(String(email || '').trim().toLowerCase(), okEmail.trim().toLowerCase()) & safeCompare(password, okPass);
  if (!good) {
    await new Promise((r) => setTimeout(r, 700));
    return NextResponse.json({ error: 'Email or password is wrong.' }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set('acad_session', await createSession(okEmail), {
    httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 7 * 24 * 3600,
  });
  return res;
}
