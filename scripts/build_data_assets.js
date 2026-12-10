require('dotenv').config();
const fs = require('fs');
const path = require('path');
const https = require('https');
const axios = require('axios');

const TMDB_API_KEY = process.env.TMDB_API_KEY;
if (!TMDB_API_KEY || TMDB_API_KEY === 'your_tmdb_api_key_here') {
  console.error('TMDB_API_KEY missing in .env');
  process.exit(1);
}

const agent = new https.Agent({ keepAlive: true, maxSockets: 12 });

const YEAR_HINTS = {
  "How to Train Your Dragon": 2010,
  "How to Train Your Dragon 2": 2014,
  "How to Train Your Dragon: The Hidden World": 2019,
  "Almost Famous": 2000,
  "Goodfellas": 1990,
  "Coming to America": 1988,
  "Gladiator": 2000,
  "The Godfather Part II": 1974,
  "The Odyssey (2026)": 2026,
  "The Wild Robot": 2024,
  "Avengers: Infinity War": 2018,
  "Avatar": 2009,
  "Sinners (2025)": 2025,
  "Catch Me If You Can": 2002,
  "Fantastic Mr. Fox": 2009,
  "Ratatouille": 2007,
  "The Shawshank Redemption": 1994,
  "The Matrix": 1999,
  "Saving Private Ryan": 1998,
  "Star Wars": 1977,
  "Fight Club": 1999,
  "Marty Supreme": 2025,
  "Superman (2025)": 2025,
  "Everything Everywhere All at Once": 2022,
  "Nosferatu (2024)": 2024,
  "Spider-Man: Into the Spider-Verse": 2018,
  "Spider-Man: Across the Spider-Verse": 2023,
  "The Wolf of Wall Street": 2013,
  "Troy": 2004,
  "Home Alone": 1990,
  "The Godfather": 1972,
  "Jaws": 1975,
  "Schindler's List": 1993,
  "Citizen Kane": 1941,
  "The Social Network": 2010,
  "Oppenheimer": 2023,
  "The Prestige": 2006,
  "Seven Samurai": 1954,
  "Freaky Friday (2003)": 2003,
  "Before I Fall": 2017,
  "School of Rock": 2003,
  "Mrs. Doubtfire": 1993,
  "Blade Runner 2049": 2017,
  "The Dark Knight": 2008,
  "The Lord of the Rings: The Return of the King": 2003,
  "Pulp Fiction": 1994,
  "Princess Mononoke": 1997,
  "Shrek 2": 2004,
  "Rushmore": 1998,
  "Valley Girl (1983)": 1983,
  "Blades of Glory": 2007,
  "Sixteen Candles": 1984,
  "Star Trek II: The Wrath of Khan": 1982,
  "Back to the Future": 1985,
  "The Wizard of Oz": 1939,
  "The Incredibles": 2004,
  "Robin Hood (1973)": 1973,
  "Willy Wonka & the Chocolate Factory": 1971,
  "Labyrinth": 1986,
  "The NeverEnding Story": 1984,
  "The Princess Bride": 1987,
  "It's a Wonderful Life": 1946,
  "Rudy": 1993,
  "Bull Durham": 1988,
  "Armageddon": 1998,
  "Donnie Darko": 2001,
  "Jennifer's Body": 2009,
  "The Perks of Being a Wallflower": 2012,
  "The Shining": 1980,
  "Total Recall (1990)": 1990,
  "Challengers": 2024,
  "Glengarry Glen Ross": 1992,
  "Dawn of the Planet of the Apes": 2014,
  "Clerks": 1994,
  "Return of the Jedi": 1983,
  "Looney Tunes: Back in Action": 2003,
  "Fanboys": 2009,
  "Fear and Loathing in Las Vegas": 1998,
  "The Good, the Bad and the Ugly": 1966,
  "Forrest Gump": 1994,
  "Vertigo": 1958,
  "St. Elmo's Fire": 1985,
  "Girls Just Want to Have Fun": 1985,
  "Zoolander": 2001,
  "Romy and Michele's High School Reunion": 1997,
  "Gone Girl": 2014,
  "Lady Bird": 2017,
  "The Worst Person in the World": 2021,
  "Twilight": 2008,
  "Hook": 1991,
  "Interview with the Vampire": 1994,
  "The Birdcage": 1996,
  "The Deer Hunter": 1978,
  "Rosemary's Baby": 1968,
  "Boogie Nights": 1997,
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
  "Bram Stoker's Dracula": 1992,
  "The Crow": 1994,
  "The Rocky Horror Picture Show": 1975,
  "Scarface": 1983,
  "Police Academy": 1984,
  "Police Academy 2": 1985,
  "Police Academy 3": 1986,
  "Police Academy 4": 1987,
  "E.T. the Extra-Terrestrial": 1982,
  "Indiana Jones and the Last Crusade": 1989,
  "Eyes Wide Shut": 1999,
  "The Big Lebowski": 1998,
  "Clueless": 1995,
  "Terminator 2: Judgment Day": 1991,
  "The Last Detail": 1973,
  "Akira": 1988,
  "Bad Boys": 1995,
  "Rounders": 1998,
  "Devil in a Blue Dress": 1995,
  "Blended": 2014,
  "Saltburn": 2023,
  "Suddenly, Last Summer": 1959,
  "An American Werewolf in London": 1981,
  "Phantom Thread": 2017,
  "Quadrophenia": 1979,
  "Eternal Sunshine of the Spotless Mind": 2004,
  "When Harry Met Sally": 1989,
  "Dekalog": 1989,
  "Flubber": 1997,
  "Lincoln": 2012,
  "Casablanca": 1942,
  "Chinatown": 1974,
  "House (1977)": 1977,
  "The Holy Mountain": 1973,
  "Love Exposure": 2008,
  "The Tree of Life": 2011,
  "Wedding Crashers": 2005,
  "East of Eden": 1955,
  "Rebel Without a Cause": 1955,
  "A Place in the Sun": 1951,
  "The Wild One": 1953,
  "2001: A Space Odyssey": 1968,
  "Taxi Driver": 1976,
  "The Dreamers": 2003,
  "The Seventh Seal": 1957,
  "Andrei Rublev": 1966,
  "Mishima: A Life in Four Chapters": 1985,
  "Mean Girls": 2004,
  "Scenes from a Marriage": 1974,
  "A Woman Under the Influence": 1974,
  "Serial Mom": 1994,
  "Sunset Boulevard": 1950,
  "Psycho": 1960,
  "The Talented Mr. Ripley": 1999,
  "Wicked (2024)": 2024,
  "Nashville": 1975,
  "The Grand Budapest Hotel": 2014,
  "Get Out": 2017,
  "Steel Magnolias": 1989,
  "The Graduate": 1967,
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
  "Shrek Forever After": 2010,
  "Interstellar": 2014,
  "Inception": 2010,
  "Star Wars: Episode III - Revenge of the Sith": 2005,
  "The Simpsons Movie": 2007,
  "The Cabinet of Dr. Caligari": 1920,
  "Fast & Furious 6": 2013,
  "The Searchers": 1956,
  "I Saw the TV Glow": 2024,
  "The Babadook": 2014,
  "We Need to Talk About Kevin": 2011,
  "I Origins": 2014,
  "Drive": 2011,
  "Blade Runner": 1982,
  "Quest for Fire": 1981,
  "Old Yeller": 1957,
  "Once Around": 1991,
  "Once Upon a Time in Hollywood": 2019,
  "Do the Right Thing": 1989,
  "The Goonies": 1985,
  "The Muppet Christmas Carol": 1992,
  "Raiders of the Lost Ark": 1981,
  "Indiana Jones and the Temple of Doom": 1984,
  "Butch Cassidy and the Sundance Kid": 1969,
  "True Grit": 1969,
  "3:10 to Yuma": 2007,
  "There Will Be Blood": 2007,
  "Rear Window": 1954,
  "North by Northwest": 1959,
  "Raging Bull": 1980,
  "Dancer in the Dark": 2000,
  "Star Wars: Episode II - Attack of the Clones": 2002,
  "The Empire Strikes Back": 1980
};

const EXPANDED_ANCHORS = [
  "1|F|Tutorial Franchise|How to Train Your Dragon; How to Train Your Dragon 2; How to Train Your Dragon: The Hidden World; Almost Famous",
  "1|B|Film Bro|Goodfellas; Coming to America; Gladiator; The Godfather Part II",
  "2|C|Recency Bias|The Odyssey (2026); The Wild Robot; Avengers: Infinity War; Avatar",
  "2|C|Quirky|Sinners (2025); Catch Me If You Can; Fantastic Mr. Fox; Ratatouille",
  "2|B|Casual|The Shawshank Redemption; The Matrix; Saving Private Ryan; Star Wars",
  "3|C|Red Flag|Fight Club; Marty Supreme; Superman (2025); Everything Everywhere All at Once",
  "3|C|Recency Bias|Sinners (2025); Nosferatu (2024); Spider-Man: Into the Spider-Verse; Spider-Man: Across the Spider-Verse",
  "3|B|Film Bro Swords and Sandals|The Wolf of Wall Street; Gladiator; Troy; Home Alone",
  "3|B|Casual|Star Wars; The Godfather; Jaws; Schindler's List",
  "3|B|IMDb Starter Pack|The Godfather; The Godfather Part II; The Shawshank Redemption; Citizen Kane",
  "4|B|Biopic Merchant|The Social Network; Oppenheimer; The Prestige; Seven Samurai",
  "4|B|Comfort Watch|Freaky Friday (2003); Before I Fall; School of Rock; Mrs. Doubtfire",
  "4|B|Blockbuster Connoisseur|Blade Runner 2049; The Dark Knight; The Lord of the Rings: The Return of the King; Pulp Fiction",
  "4|A|Fantasy Enthusiast|Princess Mononoke; Shrek 2; Sinners (2025); Gladiator",
  "4|B|Comedy Connoisseur|Rushmore; Valley Girl (1983); Blades of Glory; Sixteen Candles",
  "4|C|Nerd|Star Wars; Star Trek II: The Wrath of Khan; Back to the Future; The Wizard of Oz",
  "4|B|Animation Enthusiast|The Incredibles; Fantastic Mr. Fox; Robin Hood (1973); Willy Wonka & the Chocolate Factory",
  "4|C|80s Fantasy|Labyrinth; The NeverEnding Story; The Princess Bride; It's a Wonderful Life",
  "4|C|Jock|Rudy; Bull Durham; Mrs. Doubtfire; Armageddon",
  "5|B|Millennial Nostalgia|Donnie Darko; Jennifer's Body; The Perks of Being a Wallflower; The Shining",
  "5|C|Advanced Casual|Total Recall (1990); Challengers; Glengarry Glen Ross; Dawn of the Planet of the Apes",
  "5|C|Star Wars Fanboy|Clerks; Return of the Jedi; Looney Tunes: Back in Action; Fanboys",
  "5|A|Psychedelic Nerd|The Matrix; Fear and Loathing in Las Vegas; The NeverEnding Story; The Good, the Bad and the Ugly",
  "5|A|Modded Starter Pack|The Shawshank Redemption; Forrest Gump; Vertigo; St. Elmo's Fire",
  "5|B|Guilty Pleasure|Girls Just Want to Have Fun; The Princess Bride; Zoolander; Romy and Michele's High School Reunion",
  "5|B|Zoomer|Gone Girl; Lady Bird; The Worst Person in the World; Twilight",
  "5|A|Boomer Nostalgia Fantasy Hybrid|Almost Famous; Forrest Gump; Hook; Interview with the Vampire",
  "5|A|Cinephile|Pulp Fiction; The Birdcage; The Deer Hunter; Princess Mononoke",
  "5|A|Edgelord Cinephile Hybrid|Rosemary's Baby; Boogie Nights; The Shining; Pulp Fiction",
  "5|C|Art Connoisseur|La Haine; Barry Lyndon; The Passion of Joan of Arc; Paris, Texas",
  "5|S|Arthouse Nerd Hybrid|Star Wars; All That Jazz; Excalibur; Blue Velvet",
  "5|S|Psychedelic Film Bro|The Godfather; Paris, Texas; 3 Women; Persona",
  "6|A|Psychedelic|Perfect Blue; Mulholland Drive; Requiem for a Dream; The Lord of the Rings: The Return of the King",
  "6|A|Gothic Frat|Bram Stoker's Dracula; The Crow; The Rocky Horror Picture Show; Scarface",
  "6|F|Single Franchise|Police Academy; Police Academy 2; Police Academy 3; Police Academy 4",
  "6|S|Legendary Directors|E.T. the Extra-Terrestrial; Indiana Jones and the Last Crusade; Mulholland Drive; Eyes Wide Shut",
  "6|B|Comedy Connoisseur|The Big Lebowski; Clueless; Terminator 2: Judgment Day; The Last Detail",
  "6|B|Action Connoisseur|Akira; Bad Boys; Rounders; Devil in a Blue Dress",
  "6|A|Guilty Pleasure|Blended; Saltburn; Suddenly, Last Summer; The NeverEnding Story",
  "6|A|Film School|An American Werewolf in London; Phantom Thread; Quadrophenia; Indiana Jones and the Last Crusade",
  "6|A|Quirky|Eternal Sunshine of the Spotless Mind; When Harry Met Sally; Dekalog; Flubber",
  "7|A|Cinephile Dad|Lincoln; Casablanca; Chinatown; House (1977)",
  "7|S|Enlightened|The Holy Mountain; Love Exposure; The Tree of Life; Wedding Crashers",
  "7|C|Old Head 1950s Purist|East of Eden; Rebel Without a Cause; A Place in the Sun; The Wild One",
  "7|A|Cinephile|2001: A Space Odyssey; Vertigo; Taxi Driver; The Big Lebowski",
  "7|A|Old Head|Casablanca; The Wizard of Oz; Home Alone; The Dreamers",
  "8|S|Cinephile with Shield|The Seventh Seal; Andrei Rublev; Mishima: A Life in Four Chapters; Mean Girls",
  "8|S|Cinephile with Shield|Barry Lyndon; Scenes from a Marriage; A Woman Under the Influence; Serial Mom",
  "8|A|Film Connoisseur|Sunset Boulevard; Psycho; Back to the Future; The Talented Mr. Ripley",
  "8|A|Self-Credit Pattern|Wicked (2024); Nashville; The Grand Budapest Hotel; 2001: A Space Odyssey",
  "8|S|Horror Romance Hybrid|The Shining; Get Out; Steel Magnolias; The Graduate",
  "9|S|Cinephile with Universal Classic|Cinema Paradiso; In the Mood for Love; Red Sorghum; The Godfather",
  "9|B|Film Bro|The Good, the Bad and the Ugly; Taxi Driver; Blow Out; Rio Bravo",
  "9|S|Unironic Brain Rot|Sharknado; Sharknado 2: The Second One; Sharknado 3: Oh Hell No!; Morbius",
  "9|C|Single Franchise Meme|Shrek; Shrek 2; Shrek the Third; Shrek Forever After",
  "?|C|Director Fanboy|Interstellar; Inception; Star Wars: Episode III - Revenge of the Sith; The Simpsons Movie",
  "?|A|Jack of All Trades Hybrid|The Cabinet of Dr. Caligari; Fast & Furious 6; The Searchers; I Saw the TV Glow",
  "?|B|Edgelord|The Babadook; We Need to Talk About Kevin; I Origins; Drive",
  "?|A|Nerd|2001: A Space Odyssey; Star Wars; Blade Runner; Quest for Fire",
  "?|A|Dad Movie|Jaws; The Matrix; Old Yeller; Once Around",
  "?|C|Boomer Nostalgia Hangout|Once Upon a Time in Hollywood; Boogie Nights; Almost Famous; Do the Right Thing",
  "?|F|Childhood Nostalgia|The Goonies; The Incredibles; The Muppet Christmas Carol; Willy Wonka & the Chocolate Factory"
];

function parseTitleAndYear(raw) {
  const m = raw.trim().match(/^(.+?)\s*\((\d{4})\)$/);
  if (m) return { title: m[1].trim(), year: parseInt(m[2], 10) };
  const title = raw.trim();
  return { title, year: YEAR_HINTS[title] || null };
}

function normalizeMovie(d) {
  const directors = (d.credits?.crew || []).filter(c => c.job === 'Director').map(c => c.name);
  const writers = (d.credits?.crew || []).filter(c => c.job === 'Writer' || c.job === 'Screenplay').map(c => c.name);
  const cast = (d.credits?.cast || []).slice(0, 5).map(c => c.name);
  const production_companies = (d.production_companies || []).map(c => c.name);
  const keywords = (d.keywords?.keywords || []).map(k => k.name.toLowerCase());
  const genres = (d.genres || []).map(g => g.name);
  const countries = (d.production_countries || []).map(c => c.iso_3166_1);
  const releaseYear = d.release_date ? parseInt(d.release_date.slice(0, 4), 10) : 0;

  return {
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
    writers,
    cast,
    production_companies,
    countries,
    keywords,
    belongs_to_collection: d.belongs_to_collection ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name } : null,
    poster_path: d.poster_path || null
  };
}

async function fetchById(id) {
  const res = await axios.get(
    `https://api.themoviedb.org/3/movie/${id}?api_key=${TMDB_API_KEY}&append_to_response=credits,keywords`,
    { timeout: 8000, httpsAgent: agent }
  );
  return normalizeMovie(res.data);
}

async function resolveTitle(raw) {
  const { title, year } = parseTitleAndYear(raw);
  const params = new URLSearchParams({
    api_key: TMDB_API_KEY,
    query: title,
    include_adult: 'false',
    language: 'en-US'
  });
  if (year) params.set('primary_release_year', String(year));

  let searchRes = await axios.get(`https://api.themoviedb.org/3/search/movie?${params.toString()}`, { timeout: 8000, httpsAgent: agent });
  let results = searchRes.data.results || [];
  if (results.length === 0 && year) {
    params.delete('primary_release_year');
    searchRes = await axios.get(`https://api.themoviedb.org/3/search/movie?${params.toString()}`, { timeout: 8000, httpsAgent: agent });
    results = searchRes.data.results || [];
  }
  if (results.length === 0) {
    // Fallback minimal stub only if unreleased/missing in search
    console.warn(`WARN: No TMDB results for "${raw}"`);
    return null;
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

  const m = await fetchById(best.id);
  m.query = raw;
  return m;
}

async function main() {
  // Load existing anchors to reuse already-resolved films
  const existingPool = new Map();
  const oldAnchorsPath = path.join(process.cwd(), 'dev', 'anchors_resolved.json');
  if (fs.existsSync(oldAnchorsPath)) {
    const oldData = JSON.parse(fs.readFileSync(oldAnchorsPath, 'utf8'));
    for (const a of oldData.anchors || []) {
      for (const f of a.resolvedFilms || []) {
        if (f.cast && f.production_companies) {
          existingPool.set(f.query, f);
        }
      }
    }
  }

  // 1. Resolve all registry_seed + expanded anchor titles
  const registryTitles = [
    "Raiders of the Lost Ark", "Indiana Jones and the Temple of Doom", "Indiana Jones and the Last Crusade",
    "The Matrix", "The Godfather", "Paris, Texas",
    "Back to the Future", "The Big Lebowski", "The Lord of the Rings: The Return of the King", "Mean Girls", "Serial Mom", "Wedding Crashers",
    "Seven Samurai", "The Graduate", "Home Alone", "Casablanca",
    "Perfect Blue", "Mulholland Drive", "Requiem for a Dream", "The Holy Mountain", "Fear and Loathing in Las Vegas", "The NeverEnding Story", "3 Women", "Persona", "House (1977)",
    "Love Exposure", "The Tree of Life", "An American Werewolf in London", "Phantom Thread", "School of Rock", "Chinatown", "Lincoln", "Scarface",
    "The Wolf of Wall Street", "Goodfellas", "The Godfather Part II", "Pulp Fiction", "Taxi Driver", "Fight Club", "Marty Supreme", "Blade Runner 2049", "The Dark Knight", "Gladiator", "Troy",
    "The Babadook", "Drive", "We Need to Talk About Kevin", "I Origins",
    "Freaky Friday (2003)", "Before I Fall", "Mrs. Doubtfire",
    "Once Upon a Time in Hollywood", "Boogie Nights", "Almost Famous", "Do the Right Thing",
    "Bram Stoker's Dracula", "The Crow", "The Rocky Horror Picture Show",
    "Spider-Man: Into the Spider-Verse", "Spider-Man: Across the Spider-Verse",
    "Suddenly, Last Summer", "Red Sorghum", "The Last Detail", "Quest for Fire", "The Talented Mr. Ripley",
    "Butch Cassidy and the Sundance Kid", "True Grit", "3:10 to Yuma", "The Good, the Bad and the Ugly", "There Will Be Blood", "Citizen Kane", "Vertigo", "Rear Window", "Psycho", "North by Northwest", "Raging Bull",
    "Shrek", "Shrek 2", "Terminator 2: Judgment Day", "Clueless",
    "Jaws", "Old Yeller", "Akira", "Rounders", "Dekalog", "Flubber", "Steel Magnolias", "The Shining", "Get Out", "The Social Network", "Oppenheimer", "Dancer in the Dark", "All That Jazz",
    "Star Wars: Episode III - Revenge of the Sith", "Star Wars: Episode II - Attack of the Clones", "The Empire Strikes Back"
  ];

  const parsedAnchors = EXPANDED_ANCHORS.map((line, idx) => {
    const [lvlStr, tier, build, filmsStr] = line.split('|');
    const films = filmsStr.split(';').map(s => s.trim());
    return {
      id: idx + 1,
      level: lvlStr === '?' ? null : parseInt(lvlStr, 10),
      tier: tier.trim(),
      build: build.trim(),
      films
    };
  });

  const allQueries = [...new Set([...registryTitles, ...parsedAnchors.flatMap(a => a.films)])];
  console.log(`Resolving ${allQueries.length} unique titles for items.json + 62 calibration anchors...`);

  const filmByQuery = new Map();
  const toFetch = [];
  for (const q of allQueries) {
    if (existingPool.has(q)) filmByQuery.set(q, existingPool.get(q));
    else toFetch.push(q);
  }

  const batchSize = 8;
  for (let i = 0; i < toFetch.length; i += batchSize) {
    const batch = toFetch.slice(i, i + batchSize);
    const res = await Promise.all(batch.map(q => resolveTitle(q).catch(() => null)));
    res.forEach((m, idx) => {
      if (m) filmByQuery.set(batch[idx], m);
    });
    process.stdout.write(`Resolved titles ${Math.min(i + batchSize, toFetch.length)}/${toFetch.length}\r`);
  }
  console.log('');

  // Build data/items.json keyed by TMDB id
  const itemsRegistry = {};
  const addReg = (title, patch) => {
    const m = filmByQuery.get(title);
    if (!m) return;
    const key = String(m.tmdb_id);
    if (!itemsRegistry[key]) {
      itemsRegistry[key] = {
        tmdb_id: m.tmdb_id,
        title: m.title,
        types: [],
        statBoosts: {},
        shieldsAgainst: [],
        universal: false,
        rareDrop: false,
        wildCard: false,
        quoteSpam: false,
        note: ''
      };
    }
    const cur = itemsRegistry[key];
    if (patch.types) cur.types = [...new Set([...cur.types, ...patch.types])];
    if (patch.statBoosts) cur.statBoosts = { ...cur.statBoosts, ...patch.statBoosts };
    if (patch.shieldsAgainst) cur.shieldsAgainst = [...new Set([...cur.shieldsAgainst, ...patch.shieldsAgainst])];
    if (patch.universal) cur.universal = true;
    if (patch.rareDrop) cur.rareDrop = true;
    if (patch.wildCard) cur.wildCard = true;
    if (patch.quoteSpam) cur.quoteSpam = true;
    if (patch.note && !cur.note) cur.note = patch.note;
  };

  ["Raiders of the Lost Ark", "Indiana Jones and the Temple of Doom", "Indiana Jones and the Last Crusade", "The Matrix", "The Godfather", "Paris, Texas"].forEach(t =>
    addReg(t, { types: ['Universal item'], universal: true, note: 'Universal plug-and-play item that improves cross-build balance.' })
  );
  ["Back to the Future", "The Big Lebowski", "The Lord of the Rings: The Return of the King", "Mean Girls", "Serial Mom", "Wedding Crashers"].forEach(t =>
    addReg(t, { types: ['Shield item'], shieldsAgainst: ['Pretentious Attack'], note: 'Defends arthouse or heavy builds against the Pretentious Attack.' })
  );
  addReg("Seven Samurai", { types: ['Cinephile item'], shieldsAgainst: ['Basic Attack'], statBoosts: { 'Film History': 12 }, note: 'Strong all-round classic that holds up against mid-level snobs.' });
  addReg("The Graduate", { types: ['Classic item'], statBoosts: { 'Film History': 12 }, note: 'Film History booster from New Hollywood.' });
  addReg("Home Alone", { types: ['Comfort item'], note: 'Versatility filler for Film Bro and Old Head builds.' });
  addReg("Casablanca", { types: ['Dad item', 'Classic item'], statBoosts: { 'Film History': 10 }, note: 'Strongest Dad item and golden-age anchor.' });

  ["Perfect Blue", "Mulholland Drive", "Requiem for a Dream", "The Holy Mountain", "Fear and Loathing in Las Vegas", "The NeverEnding Story", "3 Women", "Persona", "House (1977)"].forEach(t =>
    addReg(t, { types: ['Psychedelic item'], statBoosts: { 'Psychedelic Damage': 22 }, note: 'High psychedelic and surrealist damage.' })
  );
  addReg("Love Exposure", { types: ['Arthouse item'], statBoosts: { 'Attention Span': 25 }, note: 'Attention Span booster (4-hour runtime).' });
  addReg("The Tree of Life", { types: ['Arthouse item'], statBoosts: { 'Film Criticism': 12 }, note: 'Cinematography and poetic scale booster.' });
  addReg("An American Werewolf in London", { types: ['Film School item', 'Horror item'], note: 'Film School credit item.' });
  addReg("Phantom Thread", { types: ['Film School item', 'Arthouse item'], note: 'Film School staple.' });
  addReg("School of Rock", { types: ['Comfort item', 'Comedy item'], statBoosts: { 'Happiness': 15 }, note: 'Rock appreciation plus movie-night comfort.' });
  addReg("Chinatown", { types: ['Dad item', 'Cinephile item'], note: 'Neo-noir staple that unlocks Cinephile Dad.' });
  addReg("Lincoln", { types: ['History item', 'Dad item'], note: 'History Buff item, open to accuracy complaints.' });
  addReg("Scarface", { types: ['Film Bro item'], note: 'Frat Bro perk unlock.' });

  ["The Wolf of Wall Street", "Goodfellas", "The Godfather Part II", "Pulp Fiction", "Taxi Driver", "Fight Club", "Marty Supreme", "Blade Runner 2049", "The Dark Knight", "Gladiator", "Troy"].forEach(t =>
    addReg(t, { types: ['Film Bro item'] })
  );
  addReg("The Babadook", { types: ['Edgelord item', 'Horror item'], note: 'Edgelord starter item.' });
  addReg("Drive", { types: ['Edgelord item'], note: 'Edgelord add-on item.' });
  addReg("We Need to Talk About Kevin", { types: ['Edgelord item', 'Rare Drop'], rareDrop: true, note: 'Rare Edgelord add-on.' });
  addReg("I Origins", { types: ['Edgelord item'], note: 'Versatility filler for Edgelord builds.' });

  ["Freaky Friday (2003)", "Before I Fall", "School of Rock", "Mrs. Doubtfire"].forEach(t =>
    addReg(t, { types: ['Comfort item'], statBoosts: { 'Happiness': 14 } })
  );
  ["Once Upon a Time in Hollywood", "Boogie Nights", "Almost Famous", "Do the Right Thing"].forEach(t =>
    addReg(t, { types: ['Hangout item'] })
  );
  ["Bram Stoker's Dracula", "The Crow", "The Rocky Horror Picture Show"].forEach(t =>
    addReg(t, { types: ['Gothic item'] })
  );
  ["Spider-Man: Into the Spider-Verse", "Spider-Man: Across the Spider-Verse"].forEach(t =>
    addReg(t, { types: ['Animation item'], note: 'Legendary modern animation.' })
  );
  ["Suddenly, Last Summer", "Red Sorghum", "The Last Detail", "Before I Fall", "Quest for Fire", "We Need to Talk About Kevin", "The Talented Mr. Ripley"].forEach(t =>
    addReg(t, { types: ['Rare Drop'], rareDrop: true })
  );
  ["Butch Cassidy and the Sundance Kid", "True Grit", "3:10 to Yuma", "The Good, the Bad and the Ugly", "There Will Be Blood", "Citizen Kane", "Vertigo", "Rear Window", "Psycho", "North by Northwest", "Raging Bull"].forEach(t =>
    addReg(t, { wildCard: true })
  );
  ["Shrek", "Shrek 2", "Terminator 2: Judgment Day", "Clueless", "The Big Lebowski", "Mean Girls", "Serial Mom"].forEach(t =>
    addReg(t, { quoteSpam: true })
  );

  fs.writeFileSync(path.join(process.cwd(), 'data', 'items.json'), JSON.stringify(itemsRegistry, null, 2));
  console.log(`Saved data/items.json with ${Object.keys(itemsRegistry).length} items.`);

  // Save expanded anchors
  const anchorsOut = parsedAnchors.map(a => ({
    ...a,
    resolvedFilms: a.films.map(q => filmByQuery.get(q)).filter(Boolean)
  }));
  fs.writeFileSync(
    path.join(process.cwd(), 'dev', 'anchors_resolved.json'),
    JSON.stringify({ generatedAt: new Date().toISOString(), anchors: anchorsOut }, null, 2)
  );
  console.log(`Saved dev/anchors_resolved.json with ${anchorsOut.length} anchors.`);

  // 2. Build stratified respec_pool.json (target 800-1000 films)
  const poolMap = new Map();
  for (const m of filmByQuery.values()) {
    poolMap.set(m.tmdb_id, m);
  }

  const strata = [
    { label: 'pre1960', gte: '1920-01-01', lte: '1959-12-31', pages: [1, 2, 3] },
    { label: '1960s', gte: '1960-01-01', lte: '1969-12-31', pages: [1, 2, 3] },
    { label: '1970s', gte: '1970-01-01', lte: '1979-12-31', pages: [1, 2, 3] },
    { label: '1980s', gte: '1980-01-01', lte: '1989-12-31', pages: [1, 2, 3] },
    { label: '1990s', gte: '1990-01-01', lte: '1999-12-31', pages: [1, 2, 3] },
    { label: '2000s', gte: '2000-01-01', lte: '2009-12-31', pages: [1, 2, 3] },
    { label: '2010s', gte: '2010-01-01', lte: '2019-12-31', pages: [1, 2, 3] },
    { label: '2020s', gte: '2020-01-01', lte: '2026-12-31', pages: [1, 2, 3] }
  ];

  const nonEnLangs = ['ja', 'fr', 'ko', 'it', 'es', 'de'];
  const discoverIds = new Set();

  for (const st of strata) {
    for (const page of st.pages) {
      const url = `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_API_KEY}&sort_by=vote_count.desc&vote_count.gte=250&primary_release_date.gte=${st.gte}&primary_release_date.lte=${st.lte}&page=${page}`;
      const r = await axios.get(url, { timeout: 8000, httpsAgent: agent });
      (r.data.results || []).slice(0, 14).forEach(m => discoverIds.add(m.id));
    }
  }
  for (const lang of nonEnLangs) {
    for (const page of [1, 2]) {
      const url = `https://api.themoviedb.org/3/discover/movie?api_key=${TMDB_API_KEY}&sort_by=vote_average.desc&vote_count.gte=250&with_original_language=${lang}&page=${page}`;
      const r = await axios.get(url, { timeout: 8000, httpsAgent: agent });
      (r.data.results || []).slice(0, 18).forEach(m => discoverIds.add(m.id));
    }
  }

  const missingIds = [...discoverIds].filter(id => !poolMap.has(id)).slice(0, 750);
  console.log(`Fetching full metadata for ${missingIds.length} stratified pool films...`);
  for (let i = 0; i < missingIds.length; i += 10) {
    const batch = missingIds.slice(i, i + 10);
    const res = await Promise.all(batch.map(id => fetchById(id).catch(() => null)));
    res.forEach(m => { if (m) poolMap.set(m.tmdb_id, m); });
    process.stdout.write(`Pool ${Math.min(i + 10, missingIds.length)}/${missingIds.length}\r`);
  }
  console.log('');

  const finalPool = [...poolMap.values()];
  fs.writeFileSync(path.join(process.cwd(), 'data', 'respec_pool.json'), JSON.stringify(finalPool, null, 2));
  console.log(`Saved data/respec_pool.json with ${finalPool.length} films.`);
}

main().catch(e => {
  console.error(e);
  process.exit(1);
});
