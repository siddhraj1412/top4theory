require('dotenv').config();
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const TMDB_API_KEY = process.env.TMDB_API_KEY;
if (!TMDB_API_KEY || TMDB_API_KEY === 'your_tmdb_api_key_here') {
  console.error('TMDB_API_KEY missing in .env');
  process.exit(1);
}

const RAW_ANCHORS = [
  "1|F|Franchise/Tutorial|How to Train Your Dragon; How to Train Your Dragon 2; How to Train Your Dragon: The Hidden World; Almost Famous",
  "1|B|Film Bro|Goodfellas; Coming to America; Gladiator; The Godfather Part II",
  "2|C|Quirky|Sinners (2025); Catch Me If You Can; Fantastic Mr. Fox; Ratatouille",
  "2|B|Casual|The Shawshank Redemption; The Matrix; Saving Private Ryan; Star Wars",
  "3|C|Red Flag|Fight Club; Marty Supreme; Superman (2025); Everything Everywhere All at Once",
  "3|B|Film Bro S&S|The Wolf of Wall Street; Gladiator; Troy (2004); Home Alone",
  "3|B|Casual|Star Wars; The Godfather; Jaws; Schindler's List",
  "4|B|Biopic|The Social Network; Oppenheimer; The Prestige; Seven Samurai",
  "4|B|Comfort Watch|Freaky Friday (2003); Before I Fall; School of Rock; Mrs. Doubtfire",
  "4|B|Blockbuster|Blade Runner 2049; The Dark Knight; The Lord of the Rings: The Return of the King; Pulp Fiction",
  "4|A|Fantasy|Princess Mononoke; Shrek 2; Sinners (2025); Gladiator",
  "4|C|Nerd|Star Wars; Star Trek II: The Wrath of Khan; Back to the Future; The Wizard of Oz",
  "4|C|80s Fantasy|Labyrinth; The NeverEnding Story; The Princess Bride; It's a Wonderful Life",
  "5|B|Millennial|Donnie Darko; Jennifer's Body; The Perks of Being a Wallflower; The Shining",
  "5|A|Psychedelic Nerd|The Matrix; Fear and Loathing in Las Vegas; The NeverEnding Story; The Good, the Bad and the Ugly",
  "5|A|Cinephile|Pulp Fiction; The Birdcage (1996); The Deer Hunter; Princess Mononoke",
  "5|C|Art Connoisseur|La Haine; Barry Lyndon; The Passion of Joan of Arc; Paris, Texas",
  "5|S|Arthouse Nerd|Star Wars; All That Jazz; Excalibur; Blue Velvet",
  "5|S|Psychedelic Film Bro|The Godfather; Paris, Texas; 3 Women; Persona",
  "6|A|Psychedelic|Perfect Blue; Mulholland Drive; Requiem for a Dream; The Lord of the Rings: The Return of the King",
  "6|S|Legendary Directors|E.T. the Extra-Terrestrial; Indiana Jones and the Last Crusade; Mulholland Drive; Eyes Wide Shut",
  "6|B|Comedy|The Big Lebowski; Clueless; Terminator 2: Judgment Day; The Last Detail",
  "6|A|Film School|An American Werewolf in London; Phantom Thread; Quadrophenia; Indiana Jones and the Last Crusade",
  "7|S|Enlightened|The Holy Mountain; Love Exposure; The Tree of Life; Wedding Crashers",
  "7|A|Cinephile|2001: A Space Odyssey; Vertigo; Taxi Driver; The Big Lebowski",
  "7|C|Old Head 50s|East of Eden; Rebel Without a Cause; A Place in the Sun; The Wild One",
  "7|A|Dad|Lincoln; Casablanca; Chinatown; House (1977)",
  "8|S|Cinephile|The Seventh Seal; Andrei Rublev; Mishima: A Life in Four Chapters; Mean Girls",
  "8|S|Cinephile|Barry Lyndon; Scenes from a Marriage; A Woman Under the Influence; Serial Mom",
  "8|S|Horror/Romance|The Shining; Get Out; Steel Magnolias; The Graduate",
  "8|A|Connoisseur|Sunset Boulevard; Psycho; Back to the Future; The Talented Mr. Ripley",
  "9|S|Cinephile|Cinema Paradiso; In the Mood for Love; Red Sorghum; The Godfather",
  "9|B|Film Bro|The Good, the Bad and the Ugly; Taxi Driver; Blow Out; Rio Bravo",
  "9|S|Brain Rot|Sharknado; Sharknado 2: The Second One; Sharknado 3: Oh Hell No!; Morbius",
  "9|C|Shrek|Shrek; Shrek 2; Shrek the Third; Shrek Forever After"
];

// Explicit year hints for ambiguous titles so TMDB resolves the intended film
const YEAR_HINTS = {
  "How to Train Your Dragon": 2010,
  "How to Train Your Dragon 2": 2014,
  "How to Train Your Dragon: The Hidden World": 2019,
  "Almost Famous": 2000,
  "Goodfellas": 1990,
  "Coming to America": 1988,
  "Gladiator": 2000,
  "The Godfather Part II": 1974,
  "Catch Me If You Can": 2002,
  "Fantastic Mr. Fox": 2009,
  "Ratatouille": 2007,
  "The Shawshank Redemption": 1994,
  "The Matrix": 1999,
  "Saving Private Ryan": 1998,
  "Star Wars": 1977,
  "Fight Club": 1999,
  "Marty Supreme": 2025,
  "Everything Everywhere All at Once": 2022,
  "The Wolf of Wall Street": 2013,
  "Home Alone": 1990,
  "The Godfather": 1972,
  "Jaws": 1975,
  "Schindler's List": 1993,
  "The Social Network": 2010,
  "Oppenheimer": 2023,
  "The Prestige": 2006,
  "Seven Samurai": 1954,
  "Before I Fall": 2017,
  "School of Rock": 2003,
  "Mrs. Doubtfire": 1993,
  "Blade Runner 2049": 2017,
  "The Dark Knight": 2008,
  "The Lord of the Rings: The Return of the King": 2003,
  "Pulp Fiction": 1994,
  "Princess Mononoke": 1997,
  "Shrek 2": 2004,
  "Star Trek II: The Wrath of Khan": 1982,
  "Back to the Future": 1985,
  "The Wizard of Oz": 1939,
  "Labyrinth": 1986,
  "The NeverEnding Story": 1984,
  "The Princess Bride": 1987,
  "It's a Wonderful Life": 1946,
  "Donnie Darko": 2001,
  "Jennifer's Body": 2009,
  "The Perks of Being a Wallflower": 2012,
  "The Shining": 1980,
  "Fear and Loathing in Las Vegas": 1998,
  "The Good, the Bad and the Ugly": 1966,
  "The Deer Hunter": 1978,
  "La Haine": 1995,
  "Barry Lyndon": 1975,
  "The Passion of Joan of Arc": 1928,
  "Paris, Texas": 1984,
  "All That Jazz": 1979,
  "Excalibur": 1981,
  "Blue Velvet": 1986,
  "3 Women": 1977,
  "Persona": 1966,
  "Perfect Blue": 1997,
  "Mulholland Drive": 2001,
  "Requiem for a Dream": 2000,
  "E.T. the Extra-Terrestrial": 1982,
  "Indiana Jones and the Last Crusade": 1989,
  "Eyes Wide Shut": 1999,
  "The Big Lebowski": 1998,
  "Clueless": 1995,
  "Terminator 2: Judgment Day": 1991,
  "The Last Detail": 1973,
  "An American Werewolf in London": 1981,
  "Phantom Thread": 2017,
  "Quadrophenia": 1979,
  "The Holy Mountain": 1973,
  "Love Exposure": 2008,
  "The Tree of Life": 2011,
  "Wedding Crashers": 2005,
  "2001: A Space Odyssey": 1968,
  "Vertigo": 1958,
  "Taxi Driver": 1976,
  "East of Eden": 1955,
  "Rebel Without a Cause": 1955,
  "A Place in the Sun": 1951,
  "The Wild One": 1953,
  "Lincoln": 2012,
  "Casablanca": 1942,
  "Chinatown": 1974,
  "The Seventh Seal": 1957,
  "Andrei Rublev": 1966,
  "Mishima: A Life in Four Chapters": 1985,
  "Mean Girls": 2004,
  "Scenes from a Marriage": 1974,
  "A Woman Under the Influence": 1974,
  "Serial Mom": 1994,
  "Get Out": 2017,
  "Steel Magnolias": 1989,
  "The Graduate": 1967,
  "Sunset Boulevard": 1950,
  "Psycho": 1960,
  "The Talented Mr. Ripley": 1999,
  "Cinema Paradiso": 1988,
  "In the Mood for Love": 2000,
  "Red Sorghum": 1988,
  "Blow Out": 1981,
  "Rio Bravo": 1959,
  "Sharknado": 2013,
  "Sharknado 2: The Second One": 2014,
  "Sharknado 3: Oh Hell No!": 2015,
  "Morbius": 2022,
  "Shrek": 2001,
  "Shrek the Third": 2007,
  "Shrek Forever After": 2010
};

function parseTitleAndYear(raw) {
  const m = raw.trim().match(/^(.+?)\s*\((\d{4})\)$/);
  if (m) return { title: m[1].trim(), year: parseInt(m[2], 10) };
  const title = raw.trim();
  return { title, year: YEAR_HINTS[title] || null };
}

async function resolveFilm(raw) {
  const { title, year } = parseTitleAndYear(raw);
  const params = new URLSearchParams({
    api_key: TMDB_API_KEY,
    query: title,
    include_adult: 'false',
    language: 'en-US'
  });
  if (year) params.set('primary_release_year', String(year));

  let searchRes = await axios.get(`https://api.themoviedb.org/3/search/movie?${params.toString()}`, { timeout: 8000 });
  let results = searchRes.data.results || [];
  if (results.length === 0 && year) {
    params.delete('primary_release_year');
    searchRes = await axios.get(`https://api.themoviedb.org/3/search/movie?${params.toString()}`, { timeout: 8000 });
    results = searchRes.data.results || [];
  }

  if (results.length === 0) {
    throw new Error(`No TMDB results for "${raw}"`);
  }

  let best = results[0];
  if (year) {
    const exactYear = results.find(r => r.release_date && parseInt(r.release_date.slice(0, 4), 10) === year);
    if (exactYear) best = exactYear;
    else {
      const closeYear = results.find(r => r.release_date && Math.abs(parseInt(r.release_date.slice(0, 4), 10) - year) <= 1);
      if (closeYear) best = closeYear;
    }
  }

  const detailRes = await axios.get(
    `https://api.themoviedb.org/3/movie/${best.id}?api_key=${TMDB_API_KEY}&append_to_response=credits,keywords`,
    { timeout: 8000 }
  );
  const d = detailRes.data;
  const directors = (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name);
  const keywords = (d.keywords?.keywords || []).map(k => k.name.toLowerCase());
  const genres = (d.genres || []).map(g => g.name);
  const countries = (d.production_countries || []).map(c => c.iso_3166_1);
  const releaseYear = d.release_date ? parseInt(d.release_date.slice(0, 4), 10) : year || 0;

  return {
    query: raw,
    tmdb_id: d.id,
    title: d.title,
    original_title: d.original_title,
    release_year: releaseYear,
    runtime: d.runtime || 0,
    vote_average: d.vote_average || 0,
    vote_count: d.vote_count || 0,
    popularity: d.popularity || 0,
    original_language: d.original_language || 'en',
    genres,
    directors,
    countries,
    keywords,
    belongs_to_collection: d.belongs_to_collection ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name } : null,
    poster_path: d.poster_path || null
  };
}

async function main() {
  const parsedAnchors = RAW_ANCHORS.map((line, idx) => {
    const [levelStr, tier, build, filmsStr] = line.split('|');
    const films = filmsStr.split(';').map(s => s.trim());
    return { id: idx + 1, level: parseInt(levelStr, 10), tier: tier.trim(), build: build.trim(), films };
  });

  const uniqueFilmQueries = [...new Set(parsedAnchors.flatMap(a => a.films))];
  console.log(`Resolving ${uniqueFilmQueries.length} unique films across ${parsedAnchors.length} anchors...`);

  const filmMap = {};
  const batchSize = 6;
  for (let i = 0; i < uniqueFilmQueries.length; i += batchSize) {
    const batch = uniqueFilmQueries.slice(i, i + batchSize);
    const resolved = await Promise.all(batch.map(q => resolveFilm(q)));
    for (const r of resolved) {
      filmMap[r.query] = r;
    }
    process.stdout.write(`Resolved ${Math.min(i + batchSize, uniqueFilmQueries.length)}/${uniqueFilmQueries.length}\r`);
  }
  console.log('');

  const anchorsOut = parsedAnchors.map(a => ({
    ...a,
    resolvedFilms: a.films.map(q => filmMap[q])
  }));

  fs.mkdirSync(path.join(process.cwd(), 'dev'), { recursive: true });
  fs.writeFileSync(
    path.join(process.cwd(), 'dev', 'anchors_resolved.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), filmCount: uniqueFilmQueries.length, anchors: anchorsOut }, null, 2)
  );
  console.log('Saved dev/anchors_resolved.json');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
