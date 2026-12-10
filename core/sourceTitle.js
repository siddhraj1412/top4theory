const DEKALOG_ID = 1000042699; // Local picker namespace for TMDB TV 42699.

function detailsPath(id) {
  return Number(id) === DEKALOG_ID ? '/tv/42699' : '/movie/' + id;
}

function asMovie(id, data) {
  if (Number(id) !== DEKALOG_ID) return data;
  return { ...data, id: DEKALOG_ID, title: data.name, original_title: data.original_name,
    release_date: data.first_air_date, keywords: { keywords: data.keywords?.results || [] } };
}

function includeSourceTitle(query, results) {
  if (!['dekalog','the decalogue','decalogue'].includes(query.trim().toLowerCase())) return results;
  return [{ id: DEKALOG_ID, title: 'Dekalog', year: '1989', release_date: '1989-12-10' },
    ...results.filter(m => m.id !== DEKALOG_ID)].slice(0,8);
}
module.exports = { detailsPath, asMovie, includeSourceTitle };
