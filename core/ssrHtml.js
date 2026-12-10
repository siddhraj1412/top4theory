// Shared SSR HTML helper for /r/:ids (framework-free, safe for Express & Cloudflare Pages)
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function injectSsrTags(indexHtml, { idsString, analysis, siteUrl }) {
  const baseUrl = (siteUrl || 'https://top4theory.vercel.app').replace(/\/+$/, '');
  const canonicalUrl = `${baseUrl}/r/${idsString}`;
  const ogImageUrl = `${baseUrl}/r/${idsString}/og.png`;

  const titles = (analysis?.movies || []).map(m => m.title).filter(Boolean).join(', ');
  const levelLabel = analysis.levelLabel || `Level ${analysis.level}`;
  const pageTitle = `${levelLabel} ${analysis.tier}-Tier: ${analysis.build?.displayName || analysis.build?.name || 'Cinema Build'} | Top 4 Theory`;
  const description = `Top 4: ${titles}. ${levelLabel} (${analysis.levelTitle}), ${analysis.tier} Tier, ${analysis.build?.displayName || analysis.build?.name || ''}.`;

  const metaTags = [
    `<title>${escapeHtml(pageTitle)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">`,
    `<meta property="og:title" content="${escapeHtml(pageTitle)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:image" content="${escapeHtml(ogImageUrl)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(pageTitle)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${escapeHtml(ogImageUrl)}">`
  ].join('\n  ');

  const safeJson = JSON.stringify(analysis).replace(/</g, '\\u003c');
  const ssrScript = `<script>window.__INITIAL_ANALYSIS__ = ${safeJson};</script>`;

  let html = indexHtml.replace(/<title>.*?<\/title>/i, metaTags);
  html = html.replace('</body>', `${ssrScript}\n</body>`);
  return html;
}

module.exports = {
  escapeHtml,
  injectSsrTags
};
