// Shared 1200x630 OG image layout spec (framework-free)
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;

const PALETTE = {
  bg: '#14181c',
  surface: '#1b2127',
  border: '#2c3440',
  textPrimary: '#ffffff',
  textSecondary: '#9ab',
  textMuted: '#678',
  accentGreen: '#00c030',
  accentBlue: '#40bcf4',
  accentOrange: '#ee7000'
};

function getTierColor(tier) {
  switch (tier) {
    case 'S': return '#ee7000';
    case 'A': return '#00c030';
    case 'B': return '#40bcf4';
    case 'C': return '#9ab';
    case 'F': return '#678';
    default: return '#9ab';
  }
}

function buildOgSpec(analysis) {
  const movies = Array.isArray(analysis?.movies) ? analysis.movies.slice(0, 4) : [];
  return {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    palette: PALETTE,
    tierColor: getTierColor(analysis?.tier),
    headerLabel: 'TOP 4 THEORY',
    levelText: `Level ${analysis?.level || '?'} - ${analysis?.levelTitle || ''}`,
    tierText: `${analysis?.tier || '?'} Tier`,
    buildName: analysis?.build?.name || 'Cinema Build',
    movies: movies.map((m, i) => ({
      slot: i + 1,
      title: m.title || '',
      posterPath: m.poster_path || null,
      posterUrl: m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : null
    })),
    footerLeft: 'top4theory.vercel.app',
    footerRight: 'by ViewNote'
  };
}

module.exports = {
  OG_WIDTH,
  OG_HEIGHT,
  PALETTE,
  getTierColor,
  buildOgSpec
};
