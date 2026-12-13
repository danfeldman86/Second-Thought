// Basic abuse protection for the API routes.
//
// Limits are kept in memory, so they apply per serverless instance and reset
// when an instance is recycled. That stops casual scripting and runaway loops,
// but not a determined attacker. For a hard guarantee, move the counters to a
// shared store (e.g. Upstash Redis) and keep the same interface.

const buckets = new Map(); // key -> { minuteStart, minuteCount, dayStart, dayCount }
const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

function clientIp(req) {
  const fwd = req.headers['x-forwarded-for'];
  if (fwd) return String(fwd).split(',')[0].trim();
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

// Only accept browser requests coming from this site itself.
// Requests without an Origin header (curl, scripts) still hit the rate limit.
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function overLimit(key, perMinute, perDay) {
  const now = Date.now();
  let b = buckets.get(key);
  if (!b) {
    b = { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 };
    buckets.set(key, b);
  }
  if (now - b.minuteStart >= MINUTE) { b.minuteStart = now; b.minuteCount = 0; }
  if (now - b.dayStart >= DAY) { b.dayStart = now; b.dayCount = 0; }

  if (b.minuteCount >= perMinute) return { retryAfter: Math.ceil((b.minuteStart + MINUTE - now) / 1000), daily: false };
  if (b.dayCount >= perDay) return { retryAfter: Math.ceil((b.dayStart + DAY - now) / 1000), daily: true };

  b.minuteCount++;
  b.dayCount++;

  // Keep memory bounded on long-lived instances.
  if (buckets.size > 5000) {
    for (const [k, v] of buckets) {
      if (now - v.dayStart >= DAY) buckets.delete(k);
    }
  }
  return null;
}

// Returns true if the request may proceed; otherwise sends the error response.
export function guard(req, res, { name, perMinute, perDay }) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return false;
  }
  if (!sameOrigin(req)) {
    res.status(403).json({ error: 'Forbidden' });
    return false;
  }
  const hit = overLimit(`${name}:${clientIp(req)}`, perMinute, perDay);
  if (hit) {
    res.setHeader('Retry-After', String(hit.retryAfter));
    res.status(429).json({
      error: hit.daily
        ? "You've reached today's limit. Come back tomorrow for more."
        : 'Slow down a little. Try again in a minute.',
    });
    return false;
  }
  return true;
}

// Test hook
export function _resetGuard() {
  buckets.clear();
}
