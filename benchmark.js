// benchmark.js — starts BOTH servers, fires the same requests at each,
// and prints a before/after comparison. This is the "test" that produces
// the quantifiable number for your resume.
//
// Run:  node benchmark.js

const { spawn } = require('child_process');

const SLOW_PORT = 4001;
const FAST_PORT = 4002;
const REQUESTS = Number(process.argv[2] || 20); // requests per server

function startServer(file, port) {
  const child = spawn('node', [file], { env: { ...process.env, PORT: String(port) } });
  return new Promise((resolve) => {
    child.stdout.on('data', () => resolve(child)); // resolve once it logs "listening"
  });
}

async function measure(port, path) {
  const latencies = [];
  // Warm-up request (skip cold-start skew)
  await fetch(`http://localhost:${port}${path}`);

  const wallStart = Date.now();
  for (let i = 0; i < REQUESTS; i++) {
    const t0 = performance.now();
    await fetch(`http://localhost:${port}${path}`);
    latencies.push(performance.now() - t0);
  }
  const wallMs = Date.now() - wallStart;

  const sorted = [...latencies].sort((a, b) => a - b);
  const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  const p95 = sorted[Math.floor(sorted.length * 0.95)];
  return { avg, p95, rps: Math.round((REQUESTS / wallMs) * 1000) };
}

function fmt(ms) {
  return ms < 1 ? `${(ms * 1000).toFixed(0)}µs` : `${ms.toFixed(1)}ms`;
}

async function main() {
  console.log('Starting servers...');
  const slow = await startServer('server-slow.js', SLOW_PORT);
  const fast = await startServer('server-fast.js', FAST_PORT);

  const slowItems = await measure(SLOW_PORT, '/api/items');
  const fastItems = await measure(FAST_PORT, '/api/items');

  console.log(`\nEndpoint: /api/items  (${REQUESTS} requests each)\n`);
  console.log('┌──────────┬────────────┬──────────┬────────────┐');
  console.log('│ server   │ avg latency│ p95      │ throughput │');
  console.log('├──────────┼────────────┼──────────┼────────────┤');
  console.log(`│ SLOW     │ ${fmt(slowItems.avg).padEnd(10)}│ ${fmt(slowItems.p95).padEnd(8)}│ ${String(slowItems.rps).padEnd(10)}│`);
  console.log(`│ FAST     │ ${fmt(fastItems.avg).padEnd(10)}│ ${fmt(fastItems.p95).padEnd(8)}│ ${String(fastItems.rps).padEnd(10)}│`);
  console.log('└──────────┴────────────┴──────────┴────────────┘');

  const reduction = ((1 - fastItems.avg / slowItems.avg) * 100).toFixed(1);
  const speedup = (slowItems.avg / fastItems.avg).toFixed(1);
  console.log(`\nResult: latency reduced ${reduction}% (${speedup}x faster), throughput ${fastItems.rps / slowItems.rps}x`);

  slow.kill();
  fast.kill();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
