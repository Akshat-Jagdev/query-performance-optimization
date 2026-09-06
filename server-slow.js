// server-slow.js — the "BEFORE" baseline: an intentionally slow API.
//
// Two classic performance problems are simulated here:
//   1. N+1 queries  — one "database query" per row, run SEQUENTIALLY.
//   2. No caching   — every request recomputes the same result from scratch.
//
// Run:  node server-slow.js   (listens on port 4001)

const http = require('http');

// 100 rows of fake data (pretend this is a database table)
const ITEMS = Array.from({ length: 100 }, (_, i) => ({
  id: i + 1,
  name: `Item ${i + 1}`,
  category: ['electronics', 'books', 'clothing', 'toys'][i % 4],
  price: 10 + ((i * 7) % 90),
}));

// Simulates a database query that takes 5ms per row.
function fakeQuery(item) {
  return new Promise((resolve) => setTimeout(() => resolve(item), 5));
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');

  // GET /api/items — the N+1 problem: 100 sequential 5ms queries = ~500ms per request
  if (url.pathname === '/api/items') {
    const results = [];
    for (const item of ITEMS) {
      results.push(await fakeQuery(item)); // sequential await = slow
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(results));
    return;
  }

  // GET /api/search?q=... — linear scan, no index, no caching
  if (url.pathname === '/api/search') {
    const q = (url.searchParams.get('q') || '').toLowerCase();
    const results = ITEMS.filter((i) => i.name.toLowerCase().includes(q));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(results));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'text/plain' });
  res.end('Not found');
});

const PORT = process.env.PORT || 4001;
server.listen(PORT, () => console.log(`SLOW server on http://localhost:${PORT}`));
