import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('./outputs/', import.meta.url)));
const port = Number(process.env.PORT || 4173);
try {
  const envFile = await readFile(resolve(root, '..', '.env'), 'utf8');
  for (const line of envFile.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, '$2');
  }
} catch {}
const fsqKey = process.env.FSQ_API_KEY;
const allowedOrigins = new Set((process.env.CORS_ORIGINS || '').split(',').map(origin => origin.trim()).filter(Boolean));
const mimeTypes = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };

async function searchFoursquare(url) {
  if (!fsqKey) return { status: 503, body: { error: 'Foursquare API key is not configured. Set FSQ_API_KEY in .env and restart the server.' } };
  const location = url.searchParams.get('location')?.trim();
  const latitude = url.searchParams.get('latitude');
  const longitude = url.searchParams.get('longitude');
  if ((!location && (!latitude || !longitude)) || (location && location.length > 250)) {
    return { status: 400, body: { error: 'Provide a city/state or a latitude and longitude.' } };
  }
  const query = new URLSearchParams({ query: 'pizza', sort: location ? 'RELEVANCE' : 'DISTANCE', limit: '20', fields: 'fsq_place_id,name,location,website,categories,distance' });
  if (location) query.set('near', location);
  if (latitude && longitude) { query.set('ll', `${latitude},${longitude}`); query.set('radius', '25000'); }
  try {
    const response = await fetch(`https://places-api.foursquare.com/places/search?${query}`, {
      headers: { Authorization: `Bearer ${fsqKey}`, 'X-Places-Api-Version': '2025-06-17', Accept: 'application/json' },
      signal: AbortSignal.timeout(12000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return { status: response.status, body: { error: data.message || data.error?.message || `Foursquare returned HTTP ${response.status}.` } };
    return { status: 200, body: {
      places: (data.results || []).map(p => ({
        id: p.fsq_place_id, name: p.name,
        url: p.website || '', location: p.location?.formatted_address || [p.location?.address, p.location?.locality, p.location?.region, p.location?.postcode].filter(Boolean).join(', '),
        distance: p.distance, categories: (p.categories || []).map(c => c.name)
      }))
    } };
  } catch (error) {
    return { status: 502, body: { error: error.name === 'TimeoutError' ? 'Foursquare search timed out. Try again.' : 'Could not reach Foursquare. Check the connection and try again.' } };
  }
}

createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const origin = req.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (url.pathname === '/api/fsq/search' && req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (url.pathname === '/api/fsq/search' && req.method === 'GET') {
    const result = await searchFoursquare(url);
    res.writeHead(result.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify(result.body));
    return;
  }
  const relative = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const file = resolve(root, relative);
  if (file !== root && !file.startsWith(root + sep)) {
    res.writeHead(403); res.end('Forbidden'); return;
  }
  try {
    const contents = await readFile(file);
    res.writeHead(200, { 'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(contents);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Not found');
  }
}).listen(port, () => console.log(`Good Pie is running at http://localhost:${port}`));
