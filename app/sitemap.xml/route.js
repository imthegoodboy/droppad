import { HOME, INFO, infoPages, siteHost } from '../site';

export function GET(request) {
  const urls = siteHost(request) === 'info.droppad.space' ? Object.values(infoPages).map(({ path }) => `${INFO}${path}`) : [`${HOME}/`];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((url) => `  <url><loc>${url}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
