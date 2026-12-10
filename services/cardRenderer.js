const sharp = require('sharp');
const axios = require('axios');

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLines(text, maxChars, maxLines) {
  const words = String(text || '').trim().split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if ((cur + ' ' + w).trim().length <= maxChars) {
      cur = (cur + ' ' + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length === maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].slice(0, Math.max(0, maxChars - 3)) + '...';
  }
  return lines;
}

async function fetchPosterDataUri(posterPath) {
  if (!posterPath) return null;
  try {
    const url = `https://image.tmdb.org/t/p/w500${posterPath}`;
    const res = await axios.get(url, { responseType: 'arraybuffer', timeout: 4000 });
    const b64 = Buffer.from(res.data).toString('base64');
    return `data:image/jpeg;base64,${b64}`;
  } catch (_) {
    return null;
  }
}

async function renderCard({ films, result, size = 'card', siteDomain = 'top4theory.vercel.app', name = '' }) {
  const isStory = size === 'story';
  const headerTitle = name && String(name).trim() ? `${String(name).trim()}'s TOP 4` : 'TOP 4 THEORY';
  const W = 1080;
  const H = isStory ? 1920 : 1350;
  const pad = 72;
  const topY = isStory ? 260 : 72;
  const botY = isStory ? H - 260 : H - 64;

  const posterDataUris = await Promise.all((films || []).slice(0, 4).map(f => fetchPosterDataUri(f.poster_path)));

  const pw = isStory ? 222 : 216;
  const ph = Math.round(pw * 1.5);
  const gap = Math.round((W - pad * 2 - pw * 4) / 3);
  const posterY = topY + 46;

  let y = posterY + ph + (isStory ? 64 : 56);

  const posterSvg = (films || []).slice(0, 4).map((f, i) => {
    const px = pad + i * (pw + gap);
    const uri = posterDataUris[i];
    const titleLines = wrapLines(f.title || '', 18, 2);
    const itemTypes = f.itemTypes || [];
    const isFeatured = type => /Rare Drop|Legendary|Future Legendary|DLC item|Mod item|Wild Card|OP item|Versatility|Generalist|Shield|Starter Pack|Mid-Game|Tutorial|Custom-Crafted|Guilty Pleasure Shield/i.test(type);
    const chips = [...itemTypes.filter(isFeatured), ...itemTypes.filter(type => !isFeatured(type))].slice(0, isStory ? 5 : 4);
    return `
      <rect x="${px}" y="${posterY}" width="${pw}" height="${ph}" fill="#242c34" stroke="#2c3440" stroke-width="2" />
      ${uri ? `<image href="${uri}" x="${px}" y="${posterY}" width="${pw}" height="${ph}" preserveAspectRatio="xMidYMid slice" />` : ''}
      <text x="${px}" y="${posterY + ph + 24}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="600">${esc(titleLines[0] || '')}</text>
      ${titleLines[1] ? `<text x="${px}" y="${posterY + ph + 44}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="16">${esc(titleLines[1])}</text>` : ''}
      ${chips.map((chip, tagIndex) => `<text x="${px}" y="${posterY + ph + 66 + tagIndex * 16}" fill="${/Rare Drop|Legendary|Future Legendary/i.test(chip) ? '#f2c75c' : /DLC item/i.test(chip) ? '#40bcf4' : /Mod item/i.test(chip) ? '#c5a3ff' : '#9ad49a'}" font-family="Inter, Arial, sans-serif" font-size="12">${esc(chip)}</text>`).join('')}
    `;
  }).join('');

  // Hero block: huge Level numeral left, Tier square right
  const heroY = y + (isStory ? 44 : 24);
  const numSize = isStory ? 240 : 210;
  const tierSize = isStory ? 190 : 170;
  const tierX = W - pad - tierSize;
  const tierY = heroY + 10;

  y = heroY + numSize + 36;

  const buildName = esc((result.build?.displayName || result.build?.name || 'Cinema Build').slice(0, 32));
  const descLines = wrapLines(result.build?.description || '', 54, 2);

  y += 56;
  const descY = y;
  y += descLines.length * 36 + 32;

  // Keep the card readable while the story can show more of the complete build.
  const perks = (result.perks || []).slice(0, isStory ? 8 : 4);
  const perksSvg = perks.map((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = pad + col * 476;
    const py = y + row * 48;
    return `
      <rect x="${px}" y="${py}" width="460" height="38" rx="4" fill="#1b2127" stroke="#2c3440" stroke-width="1.5" />
      <text x="${px + 14}" y="${py + 25}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="17" font-weight="600">${esc(p.name.slice(0, 36))}</text>
    `;
  }).join('');
  if (perks.length) {
    y += Math.ceil(perks.length / 2) * 48 + 32;
  }

  const rareDrops = (result.rareDrops || []).map(drop => `Rare Drop: ${drop.title}`);
  const specials = result.specialPairs || [];
  const quoteAbilities = (result.quoteSpamItems || []).length
    ? [`Quote ability: ${(result.quoteSpamItems || []).join(', ')}`]
    : [];
  const effects = [...rareDrops, ...specials, ...quoteAbilities];
  const effectLines = effects.flatMap(item => wrapLines(item, 72, 1)).slice(0, isStory ? 8 : 3);
  const effectSvg = effectLines.map((line, index) => `<text x="${pad}" y="${y + index * 28 + 20}" fill="#e1e3e5" font-family="Inter, Arial, sans-serif" font-size="18">${esc(line)}</text>`).join('');
  y += effectLines.length * 28 + (effectLines.length ? 24 : 0);

  // 3 strongest stat bars
  // Stat bars: 6 on story, 3 on card
  const allStats = [...(result.stats || [])].sort((a, b) => b.value - a.value);
  const topStats = isStory ? allStats.slice(0, 6) : allStats.slice(0, 3);
  const statsSvg = topStats.map((st, idx) => {
    const sy = y + idx * (isStory ? 62 : 54);
    const barW = W - pad * 2;
    const fillW = Math.round((barW * Math.max(0, Math.min(100, st.value))) / 100);
    return `
      <text x="${pad}" y="${sy}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="600">${esc(st.label)}</text>
      <rect x="${pad}" y="${sy + 12}" width="${barW}" height="12" rx="2" fill="#242c34" />
      <rect x="${pad}" y="${sy + 12}" width="${fillW}" height="12" rx="2" fill="#00c030" />
    `;
  }).join('');
  y += topStats.length * (isStory ? 62 : 54) + (isStory ? 28 : 32);

  const topEnemy = (result.enemies || [])[0];
  const weakLine = topEnemy
    ? `Weak to: ${esc(topEnemy.faction)} (<tspan fill="#ee7000">${esc(topEnemy.severity)}</tspan>)`
    : esc(result.secretBossNote || 'No active faction counters');

  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${W}" height="${H}" fill="#14181c" />
    <text x="${pad}" y="${topY + 20}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="3">${esc(headerTitle)}</text>
    <text x="${W - pad}" y="${topY + 20}" text-anchor="end" fill="#667788" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="600" letter-spacing="2">LEVEL SYSTEM</text>
    ${posterSvg}
    <text x="${pad}" y="${heroY + 18}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="700" letter-spacing="2">LEVEL</text>
    <text x="${pad}" y="${heroY + numSize - 24}" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="${numSize}" font-weight="800">${esc(result.levelIsSourceNumbered === false ? '—' : result.level)}</text>
    <text x="${pad}" y="${heroY + numSize + 14}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="30" font-weight="600">${esc(result.levelTitle || '')}</text>

    <rect x="${tierX}" y="${tierY}" width="${tierSize}" height="${tierSize}" rx="6" fill="#00c030" />
    <text x="${tierX + tierSize / 2}" y="${tierY + tierSize * 0.68}" text-anchor="middle" fill="#14181c" font-family="Inter, Arial, sans-serif" font-size="${Math.round(tierSize * 0.6)}" font-weight="800">${esc(result.tier)}</text>
    <text x="${tierX + tierSize / 2}" y="${tierY + tierSize + 28}" text-anchor="middle" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="18" font-weight="700" letter-spacing="2">TIER</text>

    <text x="${pad}" y="${descY - 36}" fill="#00c030" font-family="Inter, Arial, sans-serif" font-size="54" font-weight="800">${buildName}</text>
    ${descLines.map((ln, idx) => `<text x="${pad}" y="${descY + idx * 34}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="26">${esc(ln)}</text>`).join('')}

    ${perksSvg}
    ${effectSvg}
    ${statsSvg}

    <text x="${pad}" y="${y + 10}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="600">${weakLine}</text>
    <text x="${pad}" y="${y + 52}" fill="#40bcf4" font-family="Inter, Arial, sans-serif" font-size="24" font-weight="700">Find your Level at ${esc(siteDomain)}</text>

    <text x="${pad}" y="${botY}" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="600">${esc(siteDomain)}</text>
    <text x="${W - pad}" y="${botY}" text-anchor="end" fill="#99aabb" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="600">by ViewNote</text>
  </svg>`;

  return await sharp(Buffer.from(svg)).png().toBuffer();
}

module.exports = { renderCard };
