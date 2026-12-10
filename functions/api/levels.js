const canon = require('../../data/canon.json');

export async function onRequestGet() {
  return new Response(JSON.stringify({ levels: canon.levelTitles || canon.levels, tiers: canon.tiers }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=86400'
    }
  });
}
