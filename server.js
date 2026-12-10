require('dotenv').config();
const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes/api');
const { analyzeMovieIds, parseIdsParam } = require('./routes/api');
const { generateOgImage } = require('./services/ogImage');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(cors());
app.use(express.json({ limit: '32kb' }));

// API Routes
app.use('/api', apiRoutes);

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderFriendlyInvalidPage(res, status, message) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Build Not Found - Top 4 Theory</title>
  <link rel="stylesheet" href="/style.css">
</head>
<body>
  <div class="container" style="text-align:center; padding-top:80px;">
    <h1 class="logo">🎬 Top 4 <span class="highlight">Theory</span></h1>
    <p class="tagline" style="margin: 16px 0 28px;">${escapeHtml(message)}</p>
    <a href="/" class="analyze-btn" style="display:inline-block; text-decoration:none; padding:14px 28px;">Build Your Own Top 4</a>
  </div>
</body>
</html>`);
}

// OG Image route for /r/:ids/og.png (1200x630 PNG, cached)
app.get('/r/:ids/og.png', async (req, res) => {
  try {
    const ids = parseIdsParam(req.params.ids);
    if (!ids) {
      res.setHeader('Cache-Control', 'no-store');
      return res.status(400).send('Invalid film IDs');
    }

    const result = await analyzeMovieIds(ids);
    const pngBuffer = await generateOgImage(result.orderedKey, result.analysis, result.movies);
    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.send(pngBuffer);
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).send('OG image unavailable');
  }
});

// Permanent SSR result route /r/:ids
app.get('/r/:ids', async (req, res) => {
  try {
    const ids = parseIdsParam(req.params.ids);
    if (!ids) {
      return renderFriendlyInvalidPage(res, 400, 'That Top 4 link is invalid. Pick 4 films to generate a fresh build.');
    }

    const result = await analyzeMovieIds(ids);
    const orderedKey = result.orderedKey;

    const indexPath = path.join(__dirname, 'public', 'index.html');
    let html = fs.readFileSync(indexPath, 'utf8');

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const pageUrl = `${baseUrl}/r/${orderedKey}`;
    const ogImgUrl = `${baseUrl}/r/${orderedKey}/og.png`;

    const a = result.analysis;
    const title = `Level ${a.level} ${a.levelTitle} | ${a.tier} Tier (${a.build.shortName}) - Top 4 Theory`;
    const desc = `${a.build.description} Top 4: ${result.movies.map(m => m.title).join(', ')}.`;

    const metaBlock = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(desc)}">
    <meta property="og:title" content="${escapeHtml(title)}">
    <meta property="og:description" content="${escapeHtml(desc)}">
    <meta property="og:image" content="${escapeHtml(ogImgUrl)}">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta property="og:url" content="${escapeHtml(pageUrl)}">
    <meta property="og:type" content="website">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(title)}">
    <meta name="twitter:description" content="${escapeHtml(desc)}">
    <meta name="twitter:image" content="${escapeHtml(ogImgUrl)}">
    <script>window.__PRELOADED_RESULT__ = ${JSON.stringify(result).replace(/</g, '\\u003c')};</script>`;

    html = html.replace(/<!-- OG_META_START -->[\s\S]*?<!-- OG_META_END -->/, metaBlock);
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
    return res.send(html);
  } catch {
    return renderFriendlyInvalidPage(res, 404, 'Could not load one or more films in that Top 4 link.');
  }
});

// Serve Static Frontend
app.use(express.static(path.join(__dirname, 'public')));

// Fallback to index.html for unknown non-API routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;
