import { NextResponse } from 'next/server';
import { INFO, infoPages, siteHost } from './app/site';

export function proxy(request) {
  const host = siteHost(request);
  const path = request.nextUrl.pathname;
  if (host === 'info.droppad.space') {
    if (path === '/') return NextResponse.rewrite(new URL('/about', request.url));
    if (path === '/about') return NextResponse.redirect(`${INFO}/`, 308);
  } else if (host === 'droppad.space' || host === 'www.droppad.space' || host === 'droppad.vercel.app') {
    const page = infoPages[path.slice(1)];
    if (page) return NextResponse.redirect(`${INFO}${page.path}`, 308);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/', '/about', '/how-to-use', '/faq', '/privacy'] };
