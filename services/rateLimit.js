const buckets = new Map();

/**
 * Simple in-memory per-IP sliding-window rate limiter.
 */
function createRateLimiter({ windowMs = 60 * 1000, max = 30 } = {}) {
  return function rateLimitMiddleware(req, res, next) {
    const ip =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.ip ||
      req.socket?.remoteAddress ||
      'unknown';

    const now = Date.now();
    let entry = buckets.get(ip);

    if (!entry || now > entry.resetAt) {
      entry = { count: 0, resetAt: now + windowMs };
    }

    entry.count += 1;
    buckets.set(ip, entry);

    // Prevent unbounded map growth
    if (buckets.size > 5000) {
      for (const [k, v] of buckets.entries()) {
        if (now > v.resetAt) buckets.delete(k);
      }
    }

    const remaining = Math.max(0, max - entry.count);
    res.setHeader('X-RateLimit-Limit', String(max));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (entry.count > max) {
      const retrySec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      res.setHeader('Cache-Control', 'no-store');
      return res.status(429).json({
        error: 'Rate limit exceeded',
        message: `Too many requests. Please wait ${retrySec}s and try again.`
      });
    }

    next();
  };
}

module.exports = { createRateLimiter };
