# Melonleaf Round 1 – Coding Questions and Answers

Nov 27, 2026 · @Shubham Suryawanshi

These are the coding questions most likely to fit a 30-minute Node.js, TypeScript and React round, each with a working answer and its complexity. Companion to the main interview prep doc.

## How to solve a coding question in 30 minutes

1. Repeat the problem and ask one clarifying question (input size, duplicates, empty input).
2. Say the simple approach first, then the better one, with time and space complexity.
3. Write clean code with clear names, talking as you go.
4. Test with one normal example and one edge case (empty array, one element, negative numbers).
5. If you get stuck, say what you are thinking. A clear approach with a small bug scores better than silence.

---

## 1. JavaScript output questions

### Q1. What does this print?

```js
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log(i), 0);
}
```

**Answer:** `3 3 3`. `var` is function scoped, so all three callbacks share one `i`, and it is already 3 when the timers fire. Changing `var` to `let` prints `0 1 2`, because `let` creates a new binding for each loop iteration.

### Q2. What do these print?

```js
console.log(a);
var a = 1;

console.log(b);
let b = 2;
```

**Answer:** The first prints `undefined` because `var` declarations are hoisted and initialised with `undefined`. The second throws `ReferenceError`, because `let` is hoisted but sits in the temporal dead zone until its declaration line runs.

### Q3. Predict the output.

```js
console.log(0.1 + 0.2 === 0.3);
console.log(typeof null);
console.log([] + []);
console.log([1, 2, 3] + [4]);
console.log('5' - 2, '5' + 2);
```

**Answer:** `false` (floating point error: the sum is 0.30000000000000004), `'object'` (a long-standing language quirk), `''` (both arrays become empty strings), `'1,2,34'` (arrays become strings and are concatenated), and `3 '52'` (minus converts to numbers, plus concatenates when one side is a string).

### Q4. What is the output, and why?

```js
const obj = {
  name: 'A',
  regular() { return this.name; },
  arrow: () => this.name,
};
console.log(obj.regular(), obj.arrow());
```

**Answer:** `'A' undefined`. A regular method gets `this` from how it is called (`obj`). An arrow function has no `this` of its own and uses the one from where it was defined, which here is the module scope, not `obj`.

### Q5. What does this print?

```js
async function f() {
  console.log('1');
  await null;
  console.log('2');
}
console.log('3');
f();
console.log('4');
```

**Answer:** `3 1 4 2`. `f()` runs synchronously until its first `await`, so it prints 1. The rest of the function is queued as a microtask, so 4 prints first and 2 comes last.

---

## 2. Arrays and strings

### Q6. Valid parentheses

Given a string of `()[]{}`, check if brackets are balanced.

```ts
function isValid(s: string): boolean {
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  const stack: string[] = [];
  for (const ch of s) {
    if (ch in pairs) {
      if (stack.pop() !== pairs[ch]) return false;
    } else {
      stack.push(ch);
    }
  }
  return stack.length === 0;
}
```

**Complexity:** O(n) time, O(n) space. Push opening brackets; every closing bracket must match the most recent opening one.

### Q7. First non-repeating character

```ts
function firstUnique(s: string): number {
  const count = new Map<string, number>();
  for (const ch of s) count.set(ch, (count.get(ch) ?? 0) + 1);
  for (let i = 0; i < s.length; i++) {
    if (count.get(s[i]) === 1) return i;
  }
  return -1;
}
```

**Complexity:** O(n) time, O(k) space where k is the alphabet size. Two passes: count, then find the first with count 1.

### Q8. Is it a palindrome (ignore case and non-alphanumeric characters)?

```ts
function isPalindrome(s: string): boolean {
  let l = 0, r = s.length - 1;
  const isAlnum = (c: string) => /[a-z0-9]/i.test(c);
  while (l < r) {
    while (l < r && !isAlnum(s[l])) l++;
    while (l < r && !isAlnum(s[r])) r--;
    if (s[l].toLowerCase() !== s[r].toLowerCase()) return false;
    l++; r--;
  }
  return true;
}
```

**Complexity:** O(n) time, O(1) space. Two pointers from both ends, skipping characters that do not count.

### Q9. Maximum subarray sum (Kadane)

```ts
function maxSubArray(nums: number[]): number {
  let best = nums[0], current = nums[0];
  for (let i = 1; i < nums.length; i++) {
    current = Math.max(nums[i], current + nums[i]);
    best = Math.max(best, current);
  }
  return best;
}
```

**Complexity:** O(n) time, O(1) space. At each element decide whether to extend the running subarray or start a new one at this element. For `[-2,1,-3,4,-1,2,1,-5,4]` the answer is 6 (`[4,-1,2,1]`).

### Q10. Merge overlapping intervals

```ts
function merge(intervals: number[][]): number[][] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  const result: number[][] = [sorted[0]];
  for (let i = 1; i < sorted.length; i++) {
    const last = result[result.length - 1];
    if (sorted[i][0] <= last[1]) {
      last[1] = Math.max(last[1], sorted[i][1]);
    } else {
      result.push(sorted[i]);
    }
  }
  return result;
}
```

**Complexity:** O(n log n) because of the sort. `[[1,3],[2,6],[8,10]]` becomes `[[1,6],[8,10]]`.

### Q11. Binary search

```ts
function binarySearch(arr: number[], target: number): number {
  let lo = 0, hi = arr.length - 1;
  while (lo <= hi) {
    const mid = lo + Math.floor((hi - lo) / 2);
    if (arr[mid] === target) return mid;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid - 1;
  }
  return -1;
}
```

**Complexity:** O(log n) time, O(1) space. The array must be sorted. Computing `mid` as `lo + (hi - lo) / 2` avoids overflow in languages with fixed-size integers.

### Q12. Flatten a nested array

```ts
function flatten(arr: any[]): any[] {
  return arr.reduce(
    (acc, item) => acc.concat(Array.isArray(item) ? flatten(item) : item),
    [],
  );
}
// flatten([1,[2,[3,[4]]]]) -> [1,2,3,4]
```

The built-in alternative is `arr.flat(Infinity)`. Mention it, but be ready to write the recursive version.

### Q13. Deep clone an object

```ts
function deepClone<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return new Date(value.getTime()) as any;
  if (Array.isArray(value)) return value.map(deepClone) as any;
  const out: any = {};
  for (const key of Object.keys(value as object)) {
    out[key] = deepClone((value as any)[key]);
  }
  return out;
}
```

In production use `structuredClone(obj)`, available in Node 17+. `JSON.parse(JSON.stringify(obj))` loses `Date`, `undefined`, functions, `Map` and `Set`, and fails on circular references.

### Q14. Reverse a linked list

```ts
class ListNode { constructor(public val: number, public next: ListNode | null = null) {} }

function reverseList(head: ListNode | null): ListNode | null {
  let prev: ListNode | null = null;
  let cur = head;
  while (cur) {
    const next = cur.next;
    cur.next = prev;
    prev = cur;
    cur = next;
  }
  return prev;
}
```

**Complexity:** O(n) time, O(1) space. Save `next`, point `cur` backwards, then move both pointers forward.

---

## 3. Async JavaScript and Node.js

### Q15. Implement `Promise.all`

```ts
function promiseAll<T>(promises: Promise<T>[]): Promise<T[]> {
  return new Promise((resolve, reject) => {
    if (promises.length === 0) return resolve([]);
    const results: T[] = new Array(promises.length);
    let done = 0;
    promises.forEach((p, i) => {
      Promise.resolve(p).then((value) => {
        results[i] = value;
        if (++done === promises.length) resolve(results);
      }, reject);
    });
  });
}
```

Key points: results keep input order (assign by index, not push), the first rejection rejects the whole promise, and `Promise.resolve(p)` lets plain values work too.

### Q16. Retry an async function with exponential backoff

```ts
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function retry<T>(fn: () => Promise<T>, attempts = 5, baseMs = 500): Promise<T> {
  let lastError: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (i === attempts - 1) break;
      const delay = baseMs * 2 ** i + Math.random() * 100; // jitter
      await sleep(delay);
    }
  }
  throw lastError;
}
```

In real code, retry only transient errors (timeouts, 429, 5xx) and pass the error to a `shouldRetry` callback.

### Q17. Run async tasks with a concurrency limit

Process 1,000 API calls but only 5 at a time.

```ts
async function runWithLimit<T>(tasks: (() => Promise<T>)[], limit: number): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let next = 0;

  async function worker() {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await tasks[i]();
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}
```

Each worker pulls the next task when it finishes one, so there are never more than `limit` running. `next++` is safe because JavaScript runs one piece of synchronous code at a time.

### Q18. Add a timeout to a promise

```ts
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timed out')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
```

Note that `Promise.race` does not cancel the original work. For HTTP calls pass an `AbortController` signal so the request is really cancelled.

### Q19. Throttle a function

```ts
function throttle<T extends (...args: any[]) => void>(fn: T, ms: number) {
  let last = 0;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    if (now - last >= ms) {
      last = now;
      fn(...args);
    }
  };
}
```

Debounce waits until calls stop for `ms` (search box input). Throttle runs at most once per `ms` (scroll or resize handlers).

### Q20. Memoize a function

```ts
function memoize<A extends unknown[], R>(fn: (...args: A) => R) {
  const cache = new Map<string, R>();
  return (...args: A): R => {
    const key = JSON.stringify(args);
    if (cache.has(key)) return cache.get(key)!;
    const result = fn(...args);
    cache.set(key, result);
    return result;
  };
}
```

The cache grows without limit, so for long-running services add a size limit or TTL (see the LRU cache below).

### Q21. Build a simple EventEmitter

```ts
class Emitter {
  private handlers = new Map<string, Set<(...a: any[]) => void>>();

  on(event: string, fn: (...a: any[]) => void) {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(fn);
    return () => this.off(event, fn);
  }
  off(event: string, fn: (...a: any[]) => void) {
    this.handlers.get(event)?.delete(fn);
  }
  emit(event: string, ...args: any[]) {
    this.handlers.get(event)?.forEach((fn) => fn(...args));
  }
}
```

In Node use the built-in `events` module. This version returns an unsubscribe function from `on`, which is handy in React effects.

### Q22. Implement a rate limiter (token bucket)

```ts
class TokenBucket {
  private tokens: number;
  private last = Date.now();
  constructor(private capacity: number, private refillPerSec: number) {
    this.tokens = capacity;
  }
  tryTake(): boolean {
    const now = Date.now();
    this.tokens = Math.min(this.capacity, this.tokens + ((now - this.last) / 1000) * this.refillPerSec);
    this.last = now;
    if (this.tokens >= 1) { this.tokens -= 1; return true; }
    return false;
  }
}
// per-user limiter: 10 requests burst, refill 2 per second
```

The bucket allows bursts up to `capacity` and a steady rate of `refillPerSec`. With several servers the counters must live in a shared store such as Redis (a Lua script or `INCR` with `EXPIRE`) instead of in memory.

### Q23. Count lines of a huge file without loading it into memory

```ts
import { createReadStream } from 'fs';
import { createInterface } from 'readline';

async function countLines(path: string): Promise<number> {
  const rl = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let count = 0;
  for await (const _ of rl) count++;
  return count;
}
```

The stream reads in small chunks, so memory stays flat whether the file is 1 MB or 10 GB.

### Q24. Write an Express middleware that logs request time and a central error handler

```ts
import { randomUUID } from 'crypto';

app.use((req, res, next) => {
  const id = randomUUID();
  const start = process.hrtime.bigint();
  res.setHeader('x-request-id', id);
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(JSON.stringify({ id, method: req.method, url: req.originalUrl, status: res.statusCode, ms }));
  });
  next();
});

// error handler: four arguments, registered after all routes
app.use((err: any, req: any, res: any, _next: any) => {
  const status = err.status ?? 500;
  res.status(status).json({ message: status === 500 ? 'Internal error' : err.message });
});
```

Points worth saying: structured JSON logs, a request ID to trace one request across logs, and never leaking internal error details on a 500.

---

## 4. Data structure design

### Q25. Implement an LRU cache

```ts
class LRUCache<K, V> {
  private map = new Map<K, V>();
  constructor(private capacity: number) {}

  get(key: K): V | undefined {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key)!;
    this.map.delete(key);
    this.map.set(key, value); // move to most recent
    return value;
  }

  put(key: K, value: V): void {
    if (this.map.has(key)) this.map.delete(key);
    else if (this.map.size >= this.capacity) {
      const oldest = this.map.keys().next().value as K;
      this.map.delete(oldest);
    }
    this.map.set(key, value);
  }
}
```

**Complexity:** O(1) for both operations. A JavaScript `Map` remembers insertion order, so the first key is always the least recently used. The classic alternative is a hash map plus a doubly linked list.

---

## 5. React coding

### Q26. Write a `useDebounce` hook and use it for search

```tsx
import { useEffect, useState } from 'react';

function useDebounce<T>(value: T, delay = 400): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function Search() {
  const [query, setQuery] = useState('');
  const debounced = useDebounce(query);
  // fetch when `debounced` changes, not on every keystroke
  return <input value={query} onChange={(e) => setQuery(e.target.value)} />;
}
```

The cleanup function cancels the previous timer on every change, so only the last value after the pause gets through.

### Q27. Write a data fetching hook with loading, error and cancellation

```tsx
import { useEffect, useState } from 'react';

function useFetch<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(url, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((err) => { if (err.name !== 'AbortError') setError(err.message); })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [url]);

  return { data, error, loading };
}
```

The `AbortController` stops an old request from overwriting newer data when `url` changes quickly (a race condition). In a real app, mention that React Query or SWR gives caching and retries on top of this.

### Q28. Find the bugs in this component

```tsx
function Counter({ items }) {
  const [count, setCount] = useState(0);
  const add = () => { setCount(count + 1); setCount(count + 1); };
  return (
    <div>
      <button onClick={add}>{count}</button>
      {items.map((item) => <li>{item.name}</li>)}
    </div>
  );
}
```

**Answer:** Two bugs. First, both `setCount(count + 1)` calls use the same stale `count`, so a click adds 1, not 2. Use the functional form: `setCount((c) => c + 1)` twice. Second, list items need a stable `key`: `<li key={item.id}>`. Using the array index as a key breaks when the list is reordered or filtered. Also, `<li>` should be inside a `<ul>`.

---

## 6. SQL and MongoDB

Assume tables `customers(id, name)`, `orders(id, customer_id, total, created_at)` and `employees(id, name, dept, salary)`.

### Q29. Customers who have never placed an order

```sql
SELECT c.id, c.name
FROM customers c
LEFT JOIN orders o ON o.customer_id = c.id
WHERE o.id IS NULL;
```

### Q30. Second highest salary (handles ties and no second value)

```sql
SELECT MAX(salary) AS second_highest
FROM employees
WHERE salary < (SELECT MAX(salary) FROM employees);
```

For the Nth highest, use `DENSE_RANK() OVER (ORDER BY salary DESC)` and filter on the rank.

### Q31. Top 3 earners in each department

```sql
SELECT * FROM (
  SELECT name, dept, salary,
         DENSE_RANK() OVER (PARTITION BY dept ORDER BY salary DESC) AS rnk
  FROM employees
) t
WHERE rnk <= 3;
```

### Q32. Find duplicate emails

```sql
SELECT email, COUNT(*) AS times
FROM users
GROUP BY email
HAVING COUNT(*) > 1;
```

`WHERE` filters rows before grouping; `HAVING` filters groups after aggregation.

### Q33. Running total of order amounts per day

```sql
SELECT created_at::date AS day,
       SUM(total) AS daily_total,
       SUM(SUM(total)) OVER (ORDER BY created_at::date) AS running_total
FROM orders
GROUP BY created_at::date
ORDER BY day;
```

### Q34. MongoDB aggregation: total spend and order count per customer, highest first

```js
db.orders.aggregate([
  { $match: { status: 'completed' } },
  { $group: { _id: '$customerId', totalSpend: { $sum: '$total' }, orders: { $sum: 1 } } },
  { $sort: { totalSpend: -1 } },
  { $limit: 10 },
  { $lookup: { from: 'customers', localField: '_id', foreignField: '_id', as: 'customer' } },
]);
```

Put `$match` first so it can use an index and reduce the documents the later stages process.

---

## 7. NestJS

### Q35. Create a POST endpoint with validation

```ts
// create-order.dto.ts
export class CreateOrderDto {
  @IsString() @IsNotEmpty() customerId: string;
  @IsArray() @ArrayMinSize(1) items: string[];
  @IsNumber() @Min(1) total: number;
}

// orders.controller.ts
@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Post()
  create(@Body() dto: CreateOrderDto) {
    return this.orders.create(dto);
  }
}

// main.ts
app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
```

`whitelist: true` strips properties not in the DTO, and `transform: true` converts payloads into DTO instances and types. Invalid input returns 400 before the service runs.

### Q36. Write an interceptor that logs how long each request takes

```ts
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  intercept(ctx: ExecutionContext, next: CallHandler): Observable<any> {
    const start = Date.now();
    const req = ctx.switchToHttp().getRequest();
    return next.handle().pipe(
      tap(() => console.log(`${req.method} ${req.url} ${Date.now() - start}ms`)),
    );
  }
}
```

Register it with `@UseInterceptors(TimingInterceptor)` on a controller or globally with `app.useGlobalInterceptors(...)`. Request order in Nest: middleware, guards, interceptors (before), pipes, handler, interceptors (after), exception filters on errors.

---

## Last-minute checklist

- Be able to write from memory: valid parentheses, two sum, LRU cache, debounce, retry with backoff, and a `useDebounce` or `useFetch` hook.
- Know the output of the closure, hoisting and `async/await` ordering questions.
- For every solution say the time and space complexity out loud.
- Write the simple version first if you are unsure, then improve it.
- Test your code with an empty input and one normal example before saying you are done.
