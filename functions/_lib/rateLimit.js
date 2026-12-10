// Best-effort KV rate limiter for Cloudflare Pages Functions
async function checkRateLimit(request, env, bucket, limitPerMin) {
  if (!env.CACHE) return { allowed: true };
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || 'unknown';
  const minute = Math.floor(Date.now() / 60000);
  const key = `rl:${bucket}:${ip}:${minute}`;
  try {
    const current = parseInt((await env.CACHE.get(key)) || '0', 10);
    if (current >= limitPerMin) {
      return { allowed: false };
    }
    await env.CACHE.put(key, String(current + 1), { expirationTtl: 120 });
    return { allowed: true };
  } catch (_) {
    return { allowed: true };
  }
}

module.exports = { checkRateLimit };
