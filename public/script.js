// =====================================================
// STATE & LOCAL STORAGE
// =====================================================
const STORAGE_KEY = 'top4theory_picks_v1';
const selectedMovies = { 1: null, 2: null, 3: null, 4: null };

let searchTimeout = null;
let activeSlot = null;
let currentResult = null;
let searchItems = [];
let highlightedIndex = -1;
let toastTimer = null;
const searchResponseCache = new Map();
const analysisResponseCache = new Map();
const SEARCH_CACHE_LIMIT = 80;
const ANALYSIS_CACHE_LIMIT = 20;
const CLIENT_CACHE_KEY = 'top4theory_responses_v1';
const CLIENT_CACHE_TTL = 6 * 60 * 60 * 1000;

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function showToast(msg) {
    const box = document.getElementById('toastBox');
    if (!box) return;
    box.textContent = msg;
    box.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.add('hidden'), 3200);
}

function savePicksToStorage() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(selectedMovies));
    } catch {
        // Ignore storage errors
    }
}

function loadPicksFromStorage() {
    // Empty start: pickers always start empty unless opened from /r/:ids
}

function trackEvent(eventName, params = {}) {
    if (typeof window.gtag === 'function') window.gtag('event', eventName, params);
}

function cacheRecent(map, key, value, limit) {
    map.delete(key);
    map.set(key, value);
    if (map.size > limit) map.delete(map.keys().next().value);
}

function readClientCache(kind, key) {
    try {
        const cache = JSON.parse(sessionStorage.getItem(CLIENT_CACHE_KEY) || '{}');
        const entry = cache[kind]?.[key];
        if (!entry || Date.now() - entry.savedAt > CLIENT_CACHE_TTL) return null;
        return entry.value;
    } catch {
        return null;
    }
}

function writeClientCache(kind, key, value) {
    try {
        const cache = JSON.parse(sessionStorage.getItem(CLIENT_CACHE_KEY) || '{}');
        const bucket = cache[kind] || {};
        bucket[key] = { savedAt: Date.now(), value };
        const entries = Object.entries(bucket).sort((a, b) => b[1].savedAt - a[1].savedAt);
        const maxEntries = kind === 'search' ? SEARCH_CACHE_LIMIT : ANALYSIS_CACHE_LIMIT;
        cache[kind] = Object.fromEntries(entries.slice(0, maxEntries));
        sessionStorage.setItem(CLIENT_CACHE_KEY, JSON.stringify(cache));
    } catch {
        // Session storage may be disabled or full; in-memory cache still works.
    }
}

// =====================================================
// SEARCH MODAL FUNCTIONS
// =====================================================
function openSearch(slotNum) {
    const allFilled = Object.values(selectedMovies).every(Boolean);
    if (allFilled && selectedMovies[slotNum]) {
        showToast('5th-film cheat code detected. Nice try, Top 4 stays 4.');
        return;
    }
    if (selectedMovies[slotNum]) {
        return;
    }

    activeSlot = slotNum;
    searchItems = [];
    highlightedIndex = -1;

    const overlay = document.getElementById('searchOverlay');
    const modal = document.getElementById('searchModal');
    const input = document.getElementById('movieSearchInput');
    const results = document.getElementById('searchResults');

    input.value = '';
    results.innerHTML = '';

    overlay.classList.add('active');
    modal.classList.add('active');

    setTimeout(() => input.focus(), 50);
}

function closeSearch() {
    const overlay = document.getElementById('searchOverlay');
    const modal = document.getElementById('searchModal');

    overlay.classList.remove('active');
    modal.classList.remove('active');
    activeSlot = null;
    searchItems = [];
    highlightedIndex = -1;
}

function applyMovieToSlot(slotNum, movie, persist = true) {
    selectedMovies[slotNum] = movie;

    const slot = document.getElementById(`slot-${slotNum}`);
    slot.classList.remove('empty');
    slot.classList.add('filled');

    const emptyState = slot.querySelector('.empty-state');
    const selectedDisplay = slot.querySelector('.selected-movie');

    emptyState.style.display = 'none';
    selectedDisplay.style.display = 'flex';
    selectedDisplay.querySelector('.selected-poster').src = movie.poster || 'https://via.placeholder.com/60x90?text=No+Poster';
    selectedDisplay.querySelector('.selected-poster').alt = `${movie.title} poster`;
    selectedDisplay.querySelector('.selected-title').textContent = movie.title;
    selectedDisplay.querySelector('.selected-year').textContent = movie.year || '';

    if (persist) savePicksToStorage();
}

function selectMovieFromSearch(movie) {
    if (!activeSlot) return;

    for (let i = 1; i <= 4; i++) {
        if (selectedMovies[i] && selectedMovies[i].id === movie.id) {
            showToast(`"${movie.title}" is already in slot ${i}.`);
            return;
        }
    }

    trackEvent('select_movie', { slot: activeSlot });
    applyMovieToSlot(activeSlot, movie, true);
    closeSearch();
    updateCounter();
}

function removeMovie(slotNum) {
    selectedMovies[slotNum] = null;

    const slot = document.getElementById(`slot-${slotNum}`);
    slot.classList.add('empty');
    slot.classList.remove('filled');

    const emptyState = slot.querySelector('.empty-state');
    const selectedDisplay = slot.querySelector('.selected-movie');

    emptyState.style.display = '';
    selectedDisplay.style.display = 'none';

    savePicksToStorage();
    updateCounter();
}

function clearAllPicks() {
    for (let i = 1; i <= 4; i++) {
        if (selectedMovies[i]) removeMovie(i);
    }
}

function updateCounter() {
    const count = Object.values(selectedMovies).filter(m => m !== null).length;
    document.getElementById('selectedCount').textContent = count;
    document.getElementById('analyzeBtn').disabled = count < 4;
    const clearBtn = document.getElementById('clearPicksBtn');
    if (clearBtn) {
        clearBtn.classList.toggle('hidden', count === 0);
    }
}

// =====================================================
// ANALYZE TOP 4
// =====================================================
async function analyzeTop4() {
    const movies = Object.values(selectedMovies).filter(m => m !== null);
    if (movies.length < 4) {
        showError('Please select 4 movies.');
        return;
    }

    const btn = document.getElementById('analyzeBtn');
    btn.disabled = true;

    hideError();
    document.getElementById('result').classList.add('hidden');
    const skel = document.getElementById('skeletonResult');
    skel.classList.remove('hidden');
    const statusEl = skel.querySelector('.loading-copy');
    const barEl = skel.querySelector('.analysis-progress-fill');
    const steps = [
        'Reading your four films',
        'Matching items and perks',
        'Checking enemy factions',
        'Working out your Level and Tier'
    ];
    let stepIdx = 0;
    if (statusEl) statusEl.textContent = steps[0];
    if (barEl) {
        barEl.style.width = '0%';
        requestAnimationFrame(() => { barEl.style.width = '100%'; });
    }
    const stepTimer = setInterval(() => {
        stepIdx = Math.min(steps.length - 1, stepIdx + 1);
        if (statusEl) statusEl.textContent = steps[stepIdx];
    }, 750);

    try {
        const movieIds = movies.map(m => m.id);
        const key = [...movieIds].sort((a, b) => Number(a) - Number(b)).join('-');
        const storedAnalysis = readClientCache('analysis', key);
        const fetchPromise = analysisResponseCache.has(key)
            ? Promise.resolve(analysisResponseCache.get(key))
            : storedAnalysis
                ? Promise.resolve(storedAnalysis)
            : fetch('/api/analyze', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ movieIds })
            }).then(async res => {
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || data.error || 'Failed to analyze movies');
                cacheRecent(analysisResponseCache, key, data, ANALYSIS_CACHE_LIMIT);
                writeClientCache('analysis', key, data);
                return data;
            });
        fetchPromise.then(data => cacheRecent(analysisResponseCache, key, data, ANALYSIS_CACHE_LIMIT));

        const minWaitPromise = new Promise(resolve => setTimeout(resolve, 3000));
        const [data] = await Promise.all([fetchPromise, minWaitPromise]);

        displayResults(data);
        trackEvent('generate_build', {
            build_name: data.analysis?.build?.displayName || data.analysis?.build?.name || 'unknown',
            level: data.analysis?.level,
            tier: data.analysis?.tier,
            movie_count: movies.length
        });
    } catch (error) {
        showError(error.message);
    } finally {
        clearInterval(stepTimer);
        skel.classList.add('hidden');
        if (barEl) barEl.style.width = '0%';
        btn.disabled = false;
    }
}

// =====================================================
// DISPLAY RESULTS (Video-order reveal, calm rendering)
// =====================================================
function displayResults(data) {
    currentResult = data;
    const analysis = data.analysis;

    // Top compact summary strip
    document.getElementById('summaryStripText').textContent =
        `${analysis.levelLabel || `Level ${analysis.level}`}: ${(analysis.build.displayName || analysis.build.name)}, Tier ${analysis.tier}`;

    // 1. Equipped Items in exact slot order
    const movieGrid = document.getElementById('movieGrid');
    movieGrid.innerHTML = '';
    const roleMap = new Map((analysis.filmRoles || []).map(r => [Number(r.tmdb_id), r]));

    (data.movies || []).forEach((movie, idx) => {
        const movieCard = document.createElement('div');
        movieCard.className = 'movie-card';
        const posterUrl = movie.poster_url || 'https://via.placeholder.com/200x300?text=No+Poster';
        const letterboxdSlug = movie.title.toLowerCase()
            .replace(/[^a-z0-9\s-]/g, '')
            .replace(/\s+/g, '-')
            .replace(/-+/g, '-');
        const letterboxdUrl = `https://letterboxd.com/film/${letterboxdSlug}/`;
        const roleInfo = roleMap.get(Number(movie.id));
        const stars = getStarDisplay((parseFloat(movie.rating) || 0) / 2);
        const lang = (movie.original_language || 'en').toUpperCase();
        const itemTypes = roleInfo?.itemTypes || [];

        movieCard.innerHTML = `
            <a href="${letterboxdUrl}" target="_blank" rel="noopener noreferrer" class="poster-link">
                <div class="poster-container">
                    <span class="slot-badge-top">${idx + 1}</span>
                    <img class="movie-poster" src="${posterUrl}" alt="${escapeHtml(movie.title)}" width="342" height="513" loading="lazy" onerror="this.src='https://via.placeholder.com/200x300?text=No+Poster'">
                </div>
            </a>
            <div class="movie-info">
                <a href="${letterboxdUrl}" target="_blank" rel="noopener noreferrer" class="movie-title-link">
                    ${escapeHtml(movie.title)}
                </a>
                <div class="movie-year">${movie.release_year || 'N/A'}${movie.runtime ? ` | ${movie.runtime}m` : ''} | ${escapeHtml(lang)} | ${stars}</div>
                <div class="movie-genres">${escapeHtml((movie.genres || []).slice(0, 3).join(', '))}</div>
                ${movie.directors && movie.directors.length > 0 ? `<div class="movie-director">🎬 ${escapeHtml(movie.directors.join(', '))}</div>` : ''}
                ${itemTypes.length > 0 ? `<div class="item-types-row">${[...itemTypes.filter(t => /Rare Drop|Legendary/i.test(t)), ...itemTypes.filter(t => !/Rare Drop|Legendary/i.test(t))].map(t => { const cls = /Rare Drop|Legendary|Future Legendary/i.test(t) ? 'source-rarity' : /Mod item/i.test(t) ? 'source-mod' : /DLC item/i.test(t) ? 'source-dlc' : /Wild Card|Generalist|Versatility|Shield|Starter Pack|Mid-Game|Tutorial|Consumable|Custom-Crafted|Core \/ Signature|OP item/i.test(t) ? 'source-functional' : ''; return `<span class="item-type-chip ${cls}">${escapeHtml(t)}</span>`; }).join('')}</div>` : ''}
                ${roleInfo?.boostsLine ? `<div class="film-boosts-line">${escapeHtml(roleInfo.boostsLine)}</div>` : ''}
                ${roleInfo?.role ? `<div class="film-role-line"><strong>${escapeHtml(roleInfo.role)}:</strong> ${escapeHtml(roleInfo.insight)}</div>` : ''}
            </div>
        `;
        movieGrid.appendChild(movieCard);
    });

    // 2. Level Reveal
    document.getElementById('levelVal').textContent = analysis.levelIsSourceNumbered === false ? '—' : String(analysis.level);
    document.getElementById('levelTitle').textContent = analysis.levelTitle;
    document.getElementById('scoreVal').textContent = analysis.depthScore;

    const l10Note = document.getElementById('customL10Note');
    if (analysis.isCustomLevel10) {
        l10Note.textContent = `${analysis.customLevel10Subclass}: ${analysis.customLevel10Note}`;
        l10Note.classList.remove('hidden');
    } else {
        l10Note.classList.add('hidden');
    }

    const lifted = analysis.whyLevel?.lifted || [];
    const heldDown = analysis.whyLevel?.heldDown || [];
    document.getElementById('whyLiftedList').innerHTML = lifted.length
        ? lifted.map(lf => `
            <div class="breakdown-row">
                <div class="breakdown-header">
                    <span class="breakdown-label">${escapeHtml(lf.label)}</span>
                    <span class="breakdown-points">${lf.value}%</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${lf.value}%"></div></div>
                <span class="breakdown-subtitle">${escapeHtml(lf.reason)}</span>
            </div>
        `).join('')
        : '<p class="breakdown-subtitle">Standard baseline depth.</p>';

    document.getElementById('whyHeldDownList').innerHTML = heldDown.length
        ? heldDown.map(hd => `
            <div class="breakdown-row">
                <div class="breakdown-header">
                    <span class="breakdown-label">${escapeHtml(hd.label)}</span>
                    <span class="breakdown-points">${hd.value}%</span>
                </div>
                <div class="progress-bar"><div class="progress-fill" style="width:${hd.value}%"></div></div>
                <span class="breakdown-subtitle">${escapeHtml(hd.reason)}</span>
            </div>
        `).join('')
        : '<p class="breakdown-subtitle">No major depth penalties detected.</p>';
    const levelExplanation = document.getElementById('levelExplanation');
    levelExplanation.textContent = [analysis.whyLevel?.explanation, analysis.whyLevel?.nextStep].filter(Boolean).join(' ');
    const calculation = analysis.levelCalculation || {};
    document.getElementById('levelMethodText').textContent = `Level ${analysis.level} came from: ${calculation.method || 'the level rules'}.`;
    document.getElementById('depthScoreBreakdown').innerHTML = (analysis.depthScoreBreakdown || []).map(part => `
        <div class="depth-score-part">
            <strong>${escapeHtml(part.label)} <span>${part.points > 0 ? '+' : ''}${part.points}</span></strong>
            <small>${escapeHtml(part.note)}</small>
        </div>
    `).join('');
    const thresholdText = calculation.scoreThresholds;
    document.getElementById('levelThresholdText').textContent = thresholdText
        ? thresholdText.nextLevel
            ? `Score ${thresholdText.currentScore}. Level ${thresholdText.nextLevel} starts at ${thresholdText.minimumScore}; ${thresholdText.pointsNeeded} more point${thresholdText.pointsNeeded === 1 ? '' : 's'} needed.`
            : 'Level 9 is the highest numbered level in the system.'
        : calculation.featurePath?.length
            ? `Feature path: ${calculation.featurePath.map(step => `${step.feature} ${step.branch} ${step.threshold} (your value: ${step.observed})`).join(' → ')}.`
            : 'A source-defined build rule sets the level directly.';
    const recommendationBox = document.getElementById('levelRecommendations');
    const levelRecommendations = analysis.levelRecommendations || [];
    recommendationBox.innerHTML = levelRecommendations.length
        ? `<h4>Want a higher Level?</h4><p>These are one-film swaps from the source-tagged movie pool. They show the projected Level and Tier before you change a pick.</p>${levelRecommendations.map(item => `<div class="level-recommendation"><strong>Slot ${item.slot}: ${escapeHtml(item.replaceTitle)} → ${escapeHtml(item.swapInTitle)}</strong><span>Level ${analysis.level} → ${item.projectedLevel} · Tier ${analysis.tier} → ${item.projectedTier}</span><small>${escapeHtml(item.reason)}</small></div>`).join('')}`
        : '';
    recommendationBox.classList.toggle('hidden', levelRecommendations.length === 0);

    // 3. Build Reveal
    document.getElementById('buildName').textContent = (analysis.build.displayName || analysis.build.name);
    document.getElementById('buildDescription').textContent = analysis.build.description;
    document.getElementById('buildUnlockedBy').textContent = `Unlocked by: ${analysis.build.unlockedBy || 'Balanced signal mix'}`;

    const personalRead = analysis.personalRead;
    if (personalRead) {
        document.getElementById('personalReadHeadline').textContent = personalRead.headline;
        document.getElementById('personalReadInsight').textContent = personalRead.insight;
        const readPicks = [personalRead.signaturePick, personalRead.counterpoint].filter(Boolean);
        document.getElementById('personalReadPicks').innerHTML = readPicks.map((pick, index) => `
            <span class="personal-read-pick ${index === 0 ? 'signature' : 'counterpoint'}">
                <strong>${index === 0 ? 'Signature pick' : 'Counterpoint'}</strong>
                <span>${escapeHtml(pick.title)}</span>
                <small>${escapeHtml(pick.role)}</small>
            </span>
        `).join('');
    }

    const buildPathEl = document.getElementById('buildPathLine');
    if (analysis.build.buildPath) {
        buildPathEl.textContent = `Build path: ${analysis.build.buildPath}`;
        buildPathEl.classList.remove('hidden');
    } else {
        buildPathEl.classList.add('hidden');
    }

    // 4. Stats (final widths immediately)
    const avgRatingNum = parseFloat(analysis.summary.avgRating) || 0;
    document.getElementById('avgRating').textContent = getStarDisplay(avgRatingNum) + ` (${analysis.summary.avgRating})`;

    document.getElementById('statsBreakdown').innerHTML = (analysis.stats || []).map(st => {
        const isStrongest = st.key === analysis.strongestStat;
        return `
            <div class="breakdown-row ${isStrongest ? 'strongest-stat' : ''}">
                <div class="breakdown-header">
                    <span class="breakdown-label">${escapeHtml(st.label)}${isStrongest ? '<span class="strongest-tag">Strongest</span>' : ''}</span>
                    <span class="breakdown-points">${st.value} / 100</span>
                </div>
                <div class="progress-bar" role="progressbar" aria-valuenow="${st.value}" aria-valuemin="0" aria-valuemax="100" aria-label="${escapeHtml(st.label)}">
                    <div class="progress-fill" style="width: ${st.value}%"></div>
                </div>
                <span class="breakdown-subtitle">${escapeHtml(st.meaning || '')}</span>
            </div>
        `;
    }).join('');

    const deWrap = document.getElementById('doubleEdgedWrap');
    const doubleEdged = analysis.doubleEdged || [];
    if (doubleEdged.length > 0) {
        deWrap.innerHTML = doubleEdged.map(d => `
            <div class="double-edged-card">
                <strong>${escapeHtml(d.label)}</strong>
                <div class="de-plus">+ ${escapeHtml(d.plus)}</div>
                <div class="de-minus">- ${escapeHtml(d.minus)}</div>
            </div>
        `).join('');
        deWrap.classList.remove('hidden');
    } else {
        deWrap.classList.add('hidden');
    }

    // 5. Perks, Rare Drops, Quote Spam, Special Pairs
    const perksSec = document.getElementById('sec-perks');
    const perksChips = document.getElementById('perksChips');
    const specialList = document.getElementById('specialPairsList');
    const perks = analysis.perks || [];
    const rareDrops = analysis.rareDrops || [];
    const quoteSpam = analysis.quoteSpamItems || [];
    const specialPairs = analysis.specialPairs || [];

    if (perks.length === 0 && rareDrops.length === 0 && quoteSpam.length === 0 && specialPairs.length === 0) {
        perksSec.classList.add('hidden');
    } else {
        const perkHtml = perks.map(p => `
            <div class="perk-chip" tabindex="0">
                <strong>${escapeHtml(p.name)}</strong>
                <div class="perk-chip-desc">Unlocked by: ${escapeHtml(p.unlockedBy || p.description)}</div>
                ${p.unlockedBy && p.description ? `<div class="perk-chip-desc">${escapeHtml(p.description)}</div>` : ''}
            </div>
        `).join('');
        const rareHtml = rareDrops.map(r => `
            <div class="rare-chip" tabindex="0">
                <strong>Rare Drop: ${escapeHtml(r.title)}</strong>
                <div class="perk-chip-desc">${escapeHtml(r.reason)}</div>
            </div>
        `).join('');
        const quoteHtml = quoteSpam.length > 0
            ? `<div class="perk-chip" tabindex="0"><strong>Quote Spam Ability</strong><div class="perk-chip-desc">High-quotability items: ${escapeHtml(quoteSpam.join(', '))}</div></div>`
            : '';
        perksChips.innerHTML = perkHtml + rareHtml + quoteHtml;

        if (specialPairs.length > 0) {
            specialList.innerHTML = specialPairs.map(sp => `<div>• ${escapeHtml(sp)}</div>`).join('');
            specialList.classList.remove('hidden');
        } else {
            specialList.classList.add('hidden');
        }
        perksSec.classList.remove('hidden');
    }

    // 6. Enemy Factions
    const enemiesList = document.getElementById('enemiesList');
    const noEnemiesLine = document.getElementById('noEnemiesLine');
    const enemies = (analysis.enemies || []).slice(0, 3);
    if (enemies.length === 0) {
        enemiesList.innerHTML = '';
        noEnemiesLine.classList.remove('hidden');
    } else {
        noEnemiesLine.classList.add('hidden');
        enemiesList.innerHTML = enemies.map(e => `
            <li>
                <strong>${escapeHtml(e.faction)}</strong> (${escapeHtml(e.attack)})
                <span class="severity-badge sev-${escapeHtml(e.severity)}">${escapeHtml(e.severity)}</span>:
                ${escapeHtml(e.reason)}
                ${e.defenders && e.defenders.length > 0 ? `<div class="enemy-defenders">Defended by: ${escapeHtml(e.defenders.join(', '))}</div>` : ''}
                <div class="enemy-counter-tip">Counter tip: ${escapeHtml(e.counterTip)}</div>
            </li>
        `).join('');
    }

    const serverEl = document.getElementById('bestServerLine');
    if (analysis.bestServer) {
        serverEl.textContent = `Best server: ${analysis.bestServer}`;
        serverEl.classList.remove('hidden');
    } else {
        serverEl.classList.add('hidden');
    }

    const bossEl = document.getElementById('secretBossLine');
    if (analysis.secretBossNote) {
        bossEl.textContent = analysis.secretBossNote;
        bossEl.classList.remove('hidden');
    } else {
        bossEl.classList.add('hidden');
    }

    // 7. Tier Verdict (LAST among core reveal)
    document.getElementById('tierLetter').textContent = analysis.tier;
    document.getElementById('tierHeadline').textContent = `${analysis.tier} Tier`;
    document.getElementById('tierDescription').textContent = analysis.tierDescription;

    const tierColor = analysis.tierColor || '#00c030';
    const tierSection = document.getElementById('sec-tier');
    tierSection.style.setProperty('--tier-color', tierColor);
    document.getElementById('tierBadge').style.borderColor = tierColor;
    document.getElementById('tierHeadline').style.color = tierColor;

    const unrankedEl = document.getElementById('unrankedVerdict');
    if (analysis.unrankedVerdict) {
        unrankedEl.textContent = analysis.unrankedVerdict;
        unrankedEl.classList.remove('hidden');
    } else {
        unrankedEl.classList.add('hidden');
    }

    const tb = analysis.tierBreakdown || { versatility: 0, defense: 0, synergy: 0 };
    document.getElementById('whyTierList').innerHTML = [
        { label: 'Versatility', value: tb.versatility, note: 'Genre, decade, country, and rating spread.' },
        { label: 'Defense', value: tb.defense, note: 'Resistance against enemy faction counters.' },
        { label: 'Synergy', value: tb.synergy, note: 'Perks, shields, and director/studio combos.' }
    ].map(row => `
        <div class="breakdown-row">
            <div class="breakdown-header">
                <span class="breakdown-label">${row.label}</span>
                <span class="breakdown-points">${row.value}%</span>
            </div>
            <div class="progress-bar"><div class="progress-fill" style="width:${row.value}%"></div></div>
            <span class="breakdown-subtitle">${row.note}</span>
        </div>
    `).join('');

    const capEl = document.getElementById('tierCapNote');
    if (tb.capReason) {
        capEl.textContent = tb.capReason;
        capEl.classList.remove('hidden');
    } else {
        capEl.classList.add('hidden');
    }

    // Builds Near Yours
    const compSec = document.getElementById('compareSection');
    const compGrid = document.getElementById('compareGrid');
    const near = analysis.compareWith || [];
    if (near.length === 0) {
        compSec.classList.add('hidden');
    } else {
        compGrid.innerHTML = near.map(c => `
            <div class="compare-card">
                <strong>${escapeHtml(c.name)} (Typical Level ${c.typicalLevel})</strong>
                <p class="perk-chip-desc">${escapeHtml(c.note)}</p>
            </div>
        `).join('');
        compSec.classList.remove('hidden');
    }

    // Taste Profile
    const tp = analysis.tasteProfile;
    document.getElementById('tasteStats').innerHTML = `
        <div class="taste-stat-item"><strong>Primary Genre:</strong> ${escapeHtml(tp.primaryGenre)}</div>
        <div class="taste-stat-item"><strong>Era Lean:</strong> ${escapeHtml(tp.eraPreference)}</div>
        <div class="taste-stat-item"><strong>Cultural Scope:</strong> ${escapeHtml(tp.culturalScope)}</div>
        <div class="taste-stat-item"><strong>Avg Runtime:</strong> ${tp.avgRuntime} min</div>
    `;

    const sortedFilmsByYear = [...(data.movies || [])].sort((a, b) => (a.release_year || 0) - (b.release_year || 0));
    document.getElementById('decadesTimeline').innerHTML = `
        <div class="breakdown-subtitle">Timeline across ${(tp.decadesCovered || []).length} decade(s):</div>
        <div class="timeline-strip">
            ${sortedFilmsByYear.map(m => `<div class="timeline-node"><strong>${m.release_year || 'N/A'}</strong>${escapeHtml(m.title)}</div>`).join('')}
        </div>
    `;

    const segColors = ['#00c030', '#40bcf4', '#ee7000', '#99aabb', '#678'];
    const genreMix = tp.genreMix || [];
    document.getElementById('genreMixBar').innerHTML = `
        <div class="breakdown-subtitle">Genre mix:</div>
        <div class="genre-segmented-bar">
            ${genreMix.map((g, i) => `<div class="genre-seg" style="width:${g.pct}%; background:${segColors[i % segColors.length]}" title="${escapeHtml(g.name)} (${g.pct}%)"></div>`).join('')}
        </div>
        <div class="genre-legend">
            ${genreMix.map((g, i) => `<span><span style="color:${segColors[i % segColors.length]}">●</span> ${escapeHtml(g.name)} (${g.pct}%)</span>`).join('')}
        </div>
    `;

    // Highlight active level (1-10) & tier (S-F)
    document.querySelectorAll('#levelsLadderGrid .tier-item').forEach(el => {
        el.classList.toggle('active-ladder', Number(el.dataset.level) === analysis.level);
    });
    document.querySelectorAll('#tierLadderGrid .tier-ladder-chip').forEach(el => {
        el.classList.toggle('active-ladder', el.dataset.tier === analysis.tier);
    });

    if (navigator.share) {
        document.getElementById('webShareBtn').classList.remove('hidden');
    }

    document.getElementById('result').classList.remove('hidden');
    document.getElementById('result').scrollIntoView({ behavior: 'auto' });
}

// =====================================================
// SIMPLE SHARE CARD PNG GENERATOR (1080x1350 & 1080x1920)
// =====================================================
function loadProxyImage(posterPath) {
    return new Promise(resolve => {
        if (!posterPath) return resolve(null);
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = `https://image.tmdb.org/t/p/w342${posterPath}`;
    });
}

async function downloadShareCard(width, height) {
    if (!currentResult) return;
    trackEvent('share', { method: height > 1350 ? 'story' : 'card' });

    const { analysis, movies, orderedKey } = currentResult;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14181c';
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = '#1b2127';
    ctx.strokeStyle = '#2d3840';
    ctx.lineWidth = 3;
    ctx.fillRect(40, 40, width - 80, height - 80);
    ctx.strokeRect(40, 40, width - 80, height - 80);

    ctx.fillStyle = '#99aabb';
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.fillText('TOP 4 THEORY', 84, 108);

    const imgs = await Promise.all((movies || []).slice(0, 4).map(m => loadProxyImage(m.poster_path)));
    const posterW = 210;
    const posterH = 315;
    const gap = 24;
    const rowW = posterW * 4 + gap * 3;
    const startX = Math.round((width - rowW) / 2);
    const posterY = height > 1500 ? 220 : 160;

    (movies || []).slice(0, 4).forEach((m, i) => {
        const px = startX + i * (posterW + gap);
        ctx.fillStyle = '#242c34';
        ctx.fillRect(px, posterY, posterW, posterH);
        if (imgs[i]) {
            ctx.drawImage(imgs[i], px, posterY, posterW, posterH);
        } else {
            ctx.fillStyle = '#99aabb';
            ctx.font = '600 18px Inter, Arial, sans-serif';
            ctx.fillText(m.title, px + 10, posterY + 160, posterW - 20);
        }
        ctx.strokeStyle = '#2d3840';
        ctx.lineWidth = 2;
        ctx.strokeRect(px, posterY, posterW, posterH);
        const itemTypes = analysis.filmRoles?.find(role => Number(role.tmdb_id) === Number(m.id))?.itemTypes || [];
        const relevantTag = t => /Rare Drop|Legendary|Future Legendary|DLC item|Mod item|Wild Card|OP item|Versatility|Generalist|Shield|Starter Pack|Mid-Game|Tutorial|Custom-Crafted|Guilty Pleasure Shield/i.test(t);
        const badges = [...itemTypes.filter(relevantTag), ...itemTypes.filter(t => !relevantTag(t))];
        if (badges.length) {
            ctx.fillStyle = 'rgba(20,24,28,0.9)';
            const shown = badges.slice(0, 3);
            ctx.fillRect(px, posterY + posterH - 48, posterW, 48);
            ctx.font = '700 14px Inter, Arial, sans-serif';
            shown.forEach((badge, tagIndex) => {
                ctx.fillStyle = /Rare Drop|Legendary|Future Legendary/i.test(badge) ? '#f2c75c' : /DLC item/i.test(badge) ? '#40bcf4' : /Mod item/i.test(badge) ? '#c5a3ff' : '#9ad49a';
                ctx.fillText(badge, px + 7, posterY + posterH - 34 + tagIndex * 15, posterW - 14);
            });
        }
    });

    const infoY = posterY + posterH + (height > 1500 ? 150 : 110);
    ctx.fillStyle = '#e1e3e5';
    ctx.font = '800 50px Inter, Arial, sans-serif';
    ctx.fillText(`${analysis.levelLabel || `Level ${analysis.level}`}: ${analysis.levelTitle}`, 84, infoY);

    const badgeW = 190;
    const badgeH = 74;
    const badgeX = width - 84 - badgeW;
    const badgeY = infoY - 54;
    ctx.fillStyle = '#00c030';
    ctx.fillRect(badgeX, badgeY, badgeW, badgeH);
    ctx.fillStyle = '#14181c';
    ctx.font = '900 34px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${analysis.tier} TIER`, badgeX + badgeW / 2, badgeY + 49);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#00c030';
    ctx.font = '700 36px Inter, Arial, sans-serif';
    ctx.fillText((analysis.build.displayName || analysis.build.name), 84, infoY + 66, width - 168);

    const story = height > 1500;
    const rankedStats = [...analysis.stats].sort((a, b) => b.value - a.value);
    let y = infoY + 150;
    for (const stat of rankedStats.slice(0, story ? 6 : 3)) {
        ctx.font = '600 26px Inter, Arial, sans-serif';
        ctx.fillStyle = '#e1e3e5';
        ctx.fillText(stat.label + '   ' + stat.value + '/100', 84, y);
        ctx.fillStyle = '#34404a';
        ctx.fillRect(84, y + 14, width - 168, 10);
        ctx.fillStyle = '#40bcf4';
        ctx.fillRect(84, y + 14, (width - 168) * stat.value / 100, 10);
        y += story ? 89 : 70;
    }
    for (const role of (story ? analysis.filmRoles || [] : (analysis.filmRoles || []).filter(r => (r.itemTypes || []).some(type => /Rare Drop|Legendary|Future Legendary|DLC item|Mod item|Wild Card/i.test(type))))) {
        const movie = (movies || []).find(m => Number(m.id) === Number(role.tmdb_id));
        const rare = (role.itemTypes || []).filter(type => /Rare Drop|Legendary/i.test(type));
        if (!movie || !rare.length) continue;
        const line = `${rare.join(' · ')}: ${movie.title}`;
        ctx.fillStyle = '#f2c75c';
        ctx.font = '700 22px Inter, Arial, sans-serif';
        ctx.fillText(line, 84, y + 18, width - 168);
        y += story ? 48 : 42;
    }
    const details = [
        ...(analysis.rareDrops || []).map(drop => `Rare Drop: ${drop.title}`),
        ...(analysis.specialPairs || []),
        ...(analysis.quoteSpamItems?.length ? [`Quote ability: ${analysis.quoteSpamItems.join(', ')}`] : []),
        ...(analysis.perks || []).map(perk => `Perk: ${perk.name}`)
    ];
    const signature = details[0] || analysis.build.unlockedBy;
    const threat = analysis.secretBossNote || (analysis.enemies?.length ? 'Watch out for ' + analysis.enemies[0].attack : 'No active faction counters');
    for (const line of [...details.slice(1, story ? 6 : 2), threat].filter(Boolean)) {
        ctx.fillStyle = '#e1e3e5';
        ctx.font = '600 25px Inter, Arial, sans-serif';
        ctx.fillText(line, 84, y + 18, width - 168);
        y += 52;
    }

    const years = movies.map(m => Number(m.release_year)).filter(year => year > 1880);
    const decades = new Set(years.map(year => Math.floor(year / 10)));
    if (years.length === 4) {
        ctx.fillStyle = '#99aabb';
        ctx.font = '600 23px Inter, Arial, sans-serif';
        const span = Math.max(...years) - Math.min(...years);
        ctx.fillText(span ? span + ' years of cinema · ' + decades.size + (decades.size === 1 ? ' decade' : ' decades') : 'All four films released in ' + years[0], 84, y + 28);
    }
    ctx.fillStyle = '#678';
    ctx.font = '600 20px Inter, Arial, sans-serif';
    ctx.fillText('top4theory.vercel.app', 84, height - 76);
    ctx.textAlign = 'right';
    ctx.fillText('by ViewNote', width - 84, height - 76);
    ctx.textAlign = 'left';

    const link = document.createElement('a');
    link.download = `top4theory-${orderedKey || 'build'}-${width}x${height}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

// =====================================================
// UTILITY & INIT
// =====================================================
function getStarDisplay(rating) {
    const fullStars = Math.floor(rating);
    const halfStar = rating % 1 >= 0.5;
    let stars = '★'.repeat(fullStars);
    if (halfStar) stars += '½';
    const emptyStars = 5 - fullStars - (halfStar ? 1 : 0);
    stars += '☆'.repeat(Math.max(0, emptyStars));
    return stars;
}

function showError(message) {
    const errorBox = document.getElementById('error');
    errorBox.textContent = message;
    errorBox.classList.remove('hidden');
}

function hideError() {
    document.getElementById('error').classList.add('hidden');
}

function updateKeyboardHighlight(resultsContainer) {
    const items = resultsContainer.querySelectorAll('.search-result-item');
    items.forEach((el, idx) => {
        el.classList.toggle('active-item', idx === highlightedIndex);
    });
    if (highlightedIndex >= 0 && items[highlightedIndex]) {
        items[highlightedIndex].scrollIntoView({ block: 'nearest' });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    if (window.__PRELOADED_RESULT__) {
        displayResults(window.__PRELOADED_RESULT__);
    } else {
        loadPicksFromStorage();
    }

    document.querySelectorAll('.movie-slot').forEach(slotEl => {
        slotEl.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openSearch(Number(slotEl.dataset.slot));
            }
        });
    });

    document.getElementById('clearPicksBtn').addEventListener('click', clearAllPicks);

    const movieSearchInput = document.getElementById('movieSearchInput');
    const resultsContainer = document.getElementById('searchResults');

    movieSearchInput.addEventListener('input', (e) => {
        clearTimeout(searchTimeout);
        const query = e.target.value.trim();

        if (query.length < 2) {
            resultsContainer.innerHTML = '';
            searchItems = [];
            highlightedIndex = -1;
            return;
        }

        resultsContainer.innerHTML = '<div class="search-loading">Searching...</div>';

        searchTimeout = setTimeout(async () => {
            try {
                const cacheKey = query.toLocaleLowerCase();
                let movies = searchResponseCache.get(cacheKey) || readClientCache('search', cacheKey);
                if (!movies) {
                    const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
                    movies = await res.json();
                    if (!res.ok || !Array.isArray(movies)) {
                        throw new Error(movies?.error || 'Search failed. Please try again.');
                    }
                    if (Array.isArray(movies)) {
                        cacheRecent(searchResponseCache, cacheKey, movies, SEARCH_CACHE_LIMIT);
                        writeClientCache('search', cacheKey, movies);
                    }
                }

                if (!Array.isArray(movies) || movies.length === 0) {
                    trackEvent('search', { search_term: query, results_count: 0 });
                    resultsContainer.innerHTML = '<div class="no-results">No movies found. Try a different title.</div>';
                    searchItems = [];
                    highlightedIndex = -1;
                    return;
                }

                // Normalize older cached Cloudflare responses that returned
                // TMDB's raw release_date/poster_path fields instead of the picker fields.
                movies = movies.map(movie => ({
                    ...movie,
                    year: movie.year || movie.release_date?.slice(0, 4) || null,
                    poster: movie.poster || (movie.poster_path
                        ? `https://image.tmdb.org/t/p/w342${movie.poster_path}`
                        : null)
                }));
                cacheRecent(searchResponseCache, cacheKey, movies, SEARCH_CACHE_LIMIT);
                writeClientCache('search', cacheKey, movies);
                trackEvent('search', { search_term: query, results_count: movies.length });

                searchItems = movies.slice(0, 8);
                highlightedIndex = 0;

                resultsContainer.innerHTML = searchItems.map((movie, idx) => `
                    <div class="search-result-item ${idx === 0 ? 'active-item' : ''}" role="option" tabindex="-1" data-idx="${idx}">
                        <img class="result-poster" src="${movie.poster || 'https://via.placeholder.com/50x75?text=No+Poster'}" alt="${escapeHtml(movie.title)}" width="50" height="75" onerror="this.src='https://via.placeholder.com/50x75?text=No+Poster'">
                        <div class="result-info">
                            <div class="result-title">${escapeHtml(movie.title)}</div>
                            <div class="result-year">${movie.year || 'Year unknown'}</div>
                        </div>
                    </div>
                `).join('');

                resultsContainer.querySelectorAll('.search-result-item').forEach(el => {
                    el.addEventListener('click', () => {
                        const idx = Number(el.dataset.idx);
                        if (searchItems[idx]) selectMovieFromSearch(searchItems[idx]);
                    });
                });
            } catch {
                resultsContainer.innerHTML = '<div class="search-error">Search failed. Please try again.</div>';
            }
        }, 280);
    });

    movieSearchInput.addEventListener('keydown', (e) => {
        if (searchItems.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            highlightedIndex = (highlightedIndex + 1) % searchItems.length;
            updateKeyboardHighlight(resultsContainer);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            highlightedIndex = (highlightedIndex - 1 + searchItems.length) % searchItems.length;
            updateKeyboardHighlight(resultsContainer);
        } else if (e.key === 'Enter' && highlightedIndex >= 0 && searchItems[highlightedIndex]) {
            e.preventDefault();
            selectMovieFromSearch(searchItems[highlightedIndex]);
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeSearch();
        }
    });

    document.getElementById('copyLinkBtn').addEventListener('click', async () => {
        const shareUrl = currentResult?.orderedKey
            ? `${window.location.origin}/r/${currentResult.orderedKey}`
            : window.location.href;
        try {
            await navigator.clipboard.writeText(shareUrl);
            trackEvent('share', { method: 'copy_link' });
            const btn = document.getElementById('copyLinkBtn');
            btn.textContent = 'Copied!';
            setTimeout(() => { btn.textContent = 'Copy Link'; }, 1800);
        } catch {
            showError(`Share URL: ${shareUrl}`);
        }
    });

    document.getElementById('webShareBtn').addEventListener('click', async () => {
        if (!navigator.share || !currentResult) return;
        const shareUrl = currentResult?.orderedKey
            ? `${window.location.origin}/r/${currentResult.orderedKey}`
            : window.location.href;
        try {
            await navigator.share({
                title: `Top 4 Theory - Level ${currentResult.analysis.level} ${currentResult.analysis.tier} Tier`,
                text: `${(currentResult.analysis.build.displayName || currentResult.analysis.build.name)}: ${currentResult.analysis.build.description}`,
                url: shareUrl
            });
            trackEvent('share', { method: 'native_share' });
        } catch {
            // Cancelled
        }
    });

    document.getElementById('downloadCardBtn').addEventListener('click', () => downloadShareCard(1080, 1350));
    document.getElementById('downloadStoryBtn').addEventListener('click', () => downloadShareCard(1080, 1920));

    const tryAnother = () => {
        document.getElementById('pickerSection').scrollIntoView({ behavior: 'auto' });
    };
    document.getElementById('tryAnotherBtn').addEventListener('click', tryAnother);
    document.getElementById('stickyTryAnotherBtn').addEventListener('click', tryAnother);

    const stickyBar = document.getElementById('stickyBar');
    window.addEventListener('scroll', () => {
        stickyBar.classList.toggle('hidden', window.scrollY < 260);
    }, { passive: true });

    document.querySelectorAll('[data-vn-placement]').forEach(el => {
        el.addEventListener('click', () => trackEvent('viewnote_click', { placement: el.dataset.vnPlacement }));
    });
});
