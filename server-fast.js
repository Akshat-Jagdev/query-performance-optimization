// server-fast.js — the "AFTER": the same API, optimized.
//
// Three fixes, each targeting one cause of slowness:
//   1. BATCH the "queries" in parallel (Promise.all) instead of sequential N+1.
//   2. CACHE results in memory with a TTL so repeated requests are instant.
//   3. PRECOMPUTE a search index once at startup instead of scanning every request.
//
// Run:  node server-fast.js   (listens on port 4002)

const http = require('http');

// Same 100 rows of fake data
const ITEMS = Array.from({ length: 100 }, (_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  category: ['electronics', 'books', 'clothing', 'toys'][i % 4],
  price: 10 + ((i * 7) % 90),
}));

// Fix 3: precompute a search index ONCE at startup (O(1) lookups later)
const searchIndex = new Map();
for (const item of ITEMS) searchIndex.set(item.name.toLowerCase(), item);

// Fix 2: tiny in-memory cache with a TTL (10 seconds)
const cache = new Map();
const CACHE_TTL_MS = 10_000;
function cached(key, compute) {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.t < CACHE_TTL_MS) return hit.value;
  const value = compute();
  cache.set(key, { value, t: Date.now() });
  return value;
}

// Simulates a database query that takes 5ms per row (same as slow version)
function fakeQuery(item) {
  return new Promise((resolve) => setTimeout(() => resolve(item), 5));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // GET /api/items — Fix 1: run all 100 queries in PARALLEL (~5ms), then cache
  if (url.pathname === '/api/items') {
    const body = cached('items', () => Promise.all(ITEMS.map(fakeQuery)));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(await body));
    return;
  }

  // GET /api/search?q=... — Fix 3: O(1) index lookup, cached per query
  if (url.pathname === '/api/search') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const results = cached(`search:${q}`, () => {
      const item = searchIndex.get(q);
      return item ? [item] : [];
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(results));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

const PORT = process.env.PORT || 4002;
server.listen(PORT, () => console.log(`FAST server on http://localhost:${PORT}`));
