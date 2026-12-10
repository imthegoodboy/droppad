import { HOME, INFO, siteHost } from '../site';

export function GET(request) {
  const host = siteHost(request);
  const origins = host === 'info.droppad.space' ? [INFO] : [HOME, INFO];
  const sitemaps = origins.map((origin) => `Sitemap: ${origin}/sitemap.xml`).join('\n');
  return new Response(`User-agent: *\nAllow: /\nDisallow: /api/\n${sitemaps}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
