const sharp = require('sharp');
const axios = require('axios');
const https = require('https');
const { getCached, setCached, dedupe, TTL } = require('./cache');

const keepAliveAgent = new https.Agent({ keepAlive: true, maxSockets: 12 });

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function fetchPosterBuffer(posterPath) {
  if (!posterPath) return null;
  try {
    const url = `https://image.tmdb.org/t/p/w342${posterPath}`;
    const res = await axios.get(url, {
      responseType: 'arraybuffer',
      timeout: 3500,
      httpsAgent: keepAliveAgent
    });
    return await sharp(Buffer.from(res.data))
      .resize(196, 294, { fit: 'cover' })
      .png()
      .toBuffer();
  } catch {
    return null;
  }
}

async function generateOgImage(cacheKey, analysis, movies) {
  const cachedB64 = await getCached('og', cacheKey);
  if (cachedB64) {
    return Buffer.from(cachedB64, 'base64');
  }

  return dedupe(`og:${cacheKey}`, async () => {
    const posterBuffers = await Promise.all(
      (movies || []).slice(0, 4).map(m => fetchPosterBuffer(m.poster_path))
    );

    const buildName = escapeXml(analysis.build?.displayName || analysis.build?.name || 'Custom Build');
    const levelTitle = escapeXml(analysis.levelTitle || 'Fresh Spawn');
    const levelLabel = escapeXml(analysis.levelLabel || `Level ${analysis.level}`);
    const tierLetter = escapeXml(analysis.tier || 'B');
    const filmsLine = escapeXml((movies || []).slice(0, 4).map(m => {
      const role = (analysis.filmRoles || []).find(r => Number(r.tmdb_id) === Number(m.id));
      const badges = (role?.itemTypes || []).filter(type => /Rare Drop|Legendary/i.test(type));
      return badges.length ? `${m.title} [${badges.join(', ')}]` : m.title;
    }).join('  |  '));

    const svg = `
      <svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
        <rect width="1200" height="630" fill="#14181c"/>
        <rect x="28" y="28" width="1144" height="574" rx="12" fill="#1b2127" stroke="#2d3840" stroke-width="2"/>

        <text x="64" y="74" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="700" letter-spacing="3">TOP 4 THEORY</text>

        <text x="64" y="468" fill="#e1e3e5" font-family="Inter, Arial, sans-serif" font-size="44" font-weight="800">${levelLabel}: ${levelTitle}</text>

        <rect x="920" y="424" width="216" height="58" rx="8" fill="#00c030"/>
        <text x="1028" y="463" text-anchor="middle" fill="#14181c" font-family="Inter, Arial, sans-serif" font-size="28" font-weight="900">${tierLetter} TIER</text>

        <text x="64" y="514" fill="#00c030" font-family="Inter, Arial, sans-serif" font-size="26" font-weight="700">${buildName}</text>
        <text x="64" y="546" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="500">${filmsLine.slice(0, 88)}</text>

        <text x="64" y="584" fill="#678" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600">top4theory.vercel.app</text>
        <text x="1136" y="584" text-anchor="end" fill="#678" font-family="Inter, Arial, sans-serif" font-size="16" font-weight="600">by ViewNote</text>
      </svg>
    `;

    const composites = [];
    const startX = 140;
    const gap = 44;
    const posterW = 196;
    posterBuffers.forEach((buf, idx) => {
      if (buf) {
        composites.push({
          input: buf,
          left: startX + idx * (posterW + gap),
          top: 96
        });
      }
    });

    const outBuffer = await sharp(Buffer.from(svg))
      .composite(composites)
      .png({ compressionLevel: 8 })
      .toBuffer();

    await setCached('og', cacheKey, outBuffer.toString('base64'), TTL.OG_MS);
    return outBuffer;
  });
}

module.exports = { generateOgImage };
