import { NextResponse } from 'next/server';
import { verifySession } from '@/lib/session';

export async function middleware(req) {
  const token = req.cookies.get('acad_session')?.value;
  const session = await verifySession(token);
  if (session) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }
  const url = req.nextUrl.clone();
  url.pathname = '/login';
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/dashboard/:path*', '/api/admin/:path*'] };
