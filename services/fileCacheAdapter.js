const fs = require('fs');
const path = require('path');
const os = require('os');

const CACHE_DIR = path.join(os.tmpdir(), 'top4theory-cache');
try {
  fs.mkdirSync(CACHE_DIR, { recursive: true });
} catch {
  // Ignore if tmpdir is read-only
}

function safeFilename(key) {
  return String(key).replace(/[^a-zA-Z0-9._-]/g, '_') + '.json';
}

async function get(namespace, key) {
  try {
    const filePath = path.join(CACHE_DIR, `${namespace}_${safeFilename(key)}`);
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed.expiresAt && Date.now() > parsed.expiresAt) {
      fs.unlinkSync(filePath);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

async function set(namespace, key, value, ttlMs) {
  try {
    const filePath = path.join(CACHE_DIR, `${namespace}_${safeFilename(key)}`);
    const payload = JSON.stringify({
      expiresAt: ttlMs ? Date.now() + ttlMs : 0,
      value
    });
    fs.writeFileSync(filePath, payload, 'utf8');
  } catch {
    // Non-fatal
  }
}

module.exports = { get, set };
