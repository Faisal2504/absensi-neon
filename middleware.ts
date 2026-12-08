import { NextResponse } from 'next/server';
export function middleware() {
  const res = NextResponse.next();
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  return res;
}
export const config = { matcher: ['/', '/karyawan/:path*', '/admin-login/:path*', '/api/:path*'] };
