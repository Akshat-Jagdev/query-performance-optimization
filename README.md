# 01 · Performance Optimization

A before/after demo of the two most common API performance problems — **N+1 queries** and **no caching** — and how to fix them. It ships two versions of the same API and a benchmark that measures the difference. This is the project that produces a real, quantifiable number for your resume.

---

## The problem (why this matters)

Real-world APIs get slow for a few recurring reasons. This project simulates two of them:

1. **N+1 queries** — the code fetches a list, then runs *one more query per row* (N rows → N+1 queries). If each query takes 5ms and there are 100 rows, that's **500ms per request** just waiting on the database.
2. **No caching** — every request recomputes the same result from scratch, even when nothing changed.

A slow API means slow pages, angry users, and higher server costs. Fixing it is a classic, interview-friendly achievement.

---

## The logic (A → Z)

### The slow version (`server-slow.js`)
- Has 100 rows of fake "items" in memory.
- `fakeQuery(item)` simulates a database call that takes **5ms**.
- `GET /api/items` loops over all 100 items and `await`s each query **one at a time**:
  ```
  for (item of ITEMS) { results.push(await fakeQuery(item)); }
  ```
  → 100 × 5ms = **~500ms** per request.
- `GET /api/search` scans the whole array on every request (no index, no cache).

### The fast version (`server-fast.js`)
Three fixes, each targeting one cause:

| Fix | What it does | Why it's fast |
|---|---|---|
| **Batch** | `Promise.all(ITEMS.map(fakeQuery))` runs all 100 queries **in parallel** | 5ms total instead of 500ms |
| **Cache** | `cached(key, compute)` stores results in a `Map` with a 10s TTL | repeated requests are instant |
| **Index** | `searchIndex` Map is built **once at startup** | search becomes O(1) instead of O(n) |

### The benchmark (`benchmark.js`)
- Starts both servers (slow on port 4001, fast on 4002).
- Fires the same N requests at each, measures **avg latency**, **p95 latency**, and **throughput** (requests/second).
- Prints a comparison table and the headline number: **% latency reduction**.

---

## How to run

```bash
cd ~/Desktop/projects/01-performance-optimization

# Option A: run the benchmark (starts both servers, measures, stops)
node benchmark.js

# Option B: run each server manually and hit it with curl
node server-slow.js   # then: curl http://localhost:4001/api/items
node server-fast.js   # then: curl http://localhost:4002/api/items
```

No `npm install` needed — it uses only Node's built-in modules.

---

## How to read the output

```
┌──────────┬────────────┬──────────┬────────────┐
│ server   │ avg latency│ p95      │ throughput │
├──────────┼────────────┼──────────┼────────────┤
│ SLOW     │ 500.0ms    │ 500.0ms  │ 2          │
│ FAST     │ 5.0ms      │ 5.0ms    │ 200        │
└──────────┴────────────┴──────────┴────────────┘

Result: latency reduced 99.0% (100.0x faster), throughput 100x
```

The exact numbers depend on your machine, but the FAST server should be **~99% faster** and handle **~100x more requests per second**.

---

## The resume bullet (use the real number from your run)

> **Reduced API response time from 500ms to 5ms (99% faster) and increased throughput 100x** by batching N+1 database queries in parallel, adding an in-memory cache with TTL, and precomputing a search index.

Swap in the numbers your benchmark actually prints — that's the honest, defensible version.

---

## File structure

```
01-performance-optimization/
├── server-slow.js    # the "before" — N+1 queries, no caching
├── server-fast.js    # the "after" — batched, cached, indexed
├── benchmark.js      # measures both and prints the comparison
└── README.md         # this file
```
