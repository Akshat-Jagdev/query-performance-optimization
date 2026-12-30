# Performance Optimization

A before/after demo of two common API performance problems — **N+1 queries** and **no caching**. The database is simulated with a 5 ms delay per query. It ships two versions of the same API and a benchmark that measures the difference.

---

## The problem

Real-world APIs get slow for a few recurring reasons. This project simulates two of them:

1. **N+1 queries** — the code fetches a list, then runs *one more query per row* (N rows → N+1 queries). If each query takes 5ms and there are 100 rows, that's **500ms per request** just waiting on the database.
2. **No caching** — every request recomputes the same result from scratch, even when nothing changed.

A slow API means slow pages, angry users, and higher server costs.

---

## How it works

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
| **Parallel** | `Promise.all(ITEMS.map(fakeQuery))` runs all 100 queries at once | about one 5ms wait instead of 100 in a row |
| **Cache** | `cached(key, compute)` stores results in a `Map` with a 10s TTL | repeated requests are instant |
| **Index** | `searchIndex` Map is built **once at startup** | search becomes O(1) instead of O(n) |

### The benchmark (`benchmark.js`)
- Starts both servers (slow on port 4001, fast on 4002).
- Fires the same N requests at each, measures **avg latency**, **p95 latency**, and **throughput** (requests/second).
- Prints a comparison table and the headline number: **% latency reduction**.

---

## How to run

```bash
git clone https://github.com/Akshat-Jagdev/query-performance-optimization.git
cd query-performance-optimization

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
│ SLOW     │ 576.5ms    │ 592.1ms  │ 2          │
│ FAST     │ 2.0ms      │ 2.3ms    │ 500        │
└──────────┴────────────┴──────────┴────────────┘
```

Measured on an Apple M1, 30 December 2026, 20 requests to each server. Do not read the ratio as a general speed-up: the query delay is simulated, and after the first request the fast server answers from its cache. Against a real database, the usual fix for N+1 is one joined or `IN (...)` query, not 100 parallel ones.

---

## File structure

```
query-performance-optimization/
├── server-slow.js    # the "before" — N+1 queries, no caching
├── server-fast.js    # the "after" — parallel, cached, indexed
├── benchmark.js      # measures both and prints the comparison
└── README.md         # this file
```
