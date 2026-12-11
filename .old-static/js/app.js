/* Pokédex app — Gen I (first 151) via PokéAPI */
(() => {
  'use strict';

  const API_BASE = 'https://pokeapi.co/api/v2';
  const PAGE_SIZE = 20;
  const MAX_ID = 151;

  const TYPE_COLORS = {
    normal: '#a8a878', fire: '#f08030', water: '#6890f0', grass: '#78c850',
    electric: '#f8d030', ice: '#98d8d8', fighting: '#c03028', poison: '#a040a0',
    ground: '#e0c068', flying: '#a890f0', psychic: '#f85888', bug: '#a8b820',
    rock: '#b8a038', ghost: '#705898', dragon: '#7038f8', dark: '#705848',
    steel: '#b8b8d0', fairy: '#ee99ac',
  };

  const STAT_LABELS = {
    hp: 'HP', attack: 'ATK', defense: 'DEF',
    'special-attack': 'SP.A', 'special-defense': 'SP.D', speed: 'SPD',
  };

  // ---- DOM refs ----
  const grid = document.getElementById('pokemon-grid');
  const searchInput = document.getElementById('search-input');
  const searchHint = document.getElementById('search-hint');
  const loadMoreBtn = document.getElementById('load-more-btn');
  const loadingEl = document.getElementById('loading');
  const errorBanner = document.getElementById('error-banner');
  const errorMessage = document.getElementById('error-message');
  const retryBtn = document.getElementById('retry-btn');
  const modal = document.getElementById('modal');
  const modalContent = document.getElementById('modal-content');
  const modalClose = document.getElementById('modal-close');

  // ---- State ----
  let loadedPokemon = [];      // [{name, url}, ...] from list endpoint
  let offset = 0;
  let reachedEnd = false;
  let currentList = [];        // currently displayed subset (search-filtered)

  // ---- Helpers ----
  const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const idFromUrl = (url) => {
    const m = url.match(/\/pokemon\/(\d+)\//);
    return m ? Number(m[1]) : null;
  };

  async function fetchJSON(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Request failed (${res.status}) for ${url}`);
    return res.json();
  }

  function showError(msg) {
    errorMessage.textContent = msg;
    errorBanner.hidden = false;
  }
  function hideError() {
    errorBanner.hidden = true;
  }

  // ---- Rendering: card grid ----
  function renderGrid(list) {
    grid.innerHTML = '';
    currentList = list;

    if (!list.length) {
      grid.innerHTML = '<p class="empty-msg">No Pokémon found.</p>';
      return;
    }

    const frag = document.createDocumentFragment();
    for (const p of list) {
      const id = idFromUrl(p.url);
      const card = document.createElement('article');
      card.className = 'pokemon-card';
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `View details for ${capitalize(p.name)}`);
      card.innerHTML = `
        <img src="https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${id}.png"
             alt="Sprite of ${capitalize(p.name)}" loading="lazy" />
        <p class="name">${capitalize(p.name)}</p>
        <p class="id">#${String(id).padStart(3, '0')}</p>
      `;
      const open = () => openDetail(id);
      card.addEventListener('click', open);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
      frag.appendChild(card);
    }
    grid.appendChild(frag);
  }

  // ---- Loading list data ----
  async function loadPage(append = true) {
    hideError();
    loadingEl.hidden = false;
    loadMoreBtn.disabled = true;

    try {
      const data = await fetchJSON(`${API_BASE}/pokemon?limit=${PAGE_SIZE}&offset=${offset}`);
      const incoming = data.results.filter((p) => {
        const id = idFromUrl(p.url);
        return id !== null && id <= MAX_ID;
      });

      loadedPokemon = append ? loadedPokemon.concat(incoming) : incoming;
      offset += PAGE_SIZE;
      if (data.next === null || loadedPokemon.length >= MAX_ID) reachedEnd = true;

      applySearch();
      loadMoreBtn.hidden = reachedEnd;
    } catch (err) {
      showError('Could not reach PokéAPI. Check your connection and try again.');
    } finally {
      loadingEl.hidden = true;
      loadMoreBtn.disabled = false;
    }
  }

  // ---- Search ----
  function applySearch() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) {
      searchHint.hidden = true;
      renderGrid(loadedPokemon);
      return;
    }
    const filtered = loadedPokemon.filter((p) => p.name.startsWith(q) || p.name.includes(q));
    renderGrid(filtered);
    if (!filtered.length) {
      searchHint.hidden = false;
      searchHint.textContent = `Nothing loaded matches "${q}". Try "Load more", or press Enter to search PokéAPI directly.`;
    }
  }

  async function searchByName() {
    const q = searchInput.value.trim().toLowerCase();
    if (!q) { applySearch(); return; }

    const inLoaded = loadedPokemon.find((p) => p.name === q || p.name.startsWith(q));
    if (inLoaded) { renderGrid([inLoaded]); return; }

    // Try fetching by exact name from the API
    loadingEl.hidden = false;
    hideError();
    try {
      const pokemon = await fetchJSON(`${API_BASE}/pokemon/${encodeURIComponent(q)}`);
      searchHint.hidden = true;
      renderGrid([{ name: pokemon.name, url: pokemon.url }]);
      openDetail(pokemon.id);
    } catch {
      searchHint.hidden = false;
      searchHint.textContent = `Could not find a Pokémon named "${q}".`;
    } finally {
      loadingEl.hidden = true;
    }
  }

  // ---- Detail modal ----
  async function openDetail(id) {
    modalContent.innerHTML = '<p class="loading">Loading details…</p>';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    try {
      const p = await fetchJSON(`${API_BASE}/pokemon/${id}`);
      renderDetail(p);
    } catch {
      modalContent.innerHTML =
        '<p class="empty-msg">Could not load details. Please check your connection and try again.</p>';
    }
  }

  function renderDetail(p) {
    const sprites = p.sprites;
    const frontDefault = sprites.front_default || sprites.other?.['home']?.front_default || '';
    const backDefault = sprites.back_default || '';
    const official = (sprites.other && sprites.other['official'] &&
      sprites.other['official']['artwork']) || frontDefault;

    const typesHtml = p.types
      .map((t) => {
        const color = TYPE_COLORS[t.type.name] || '#777';
        return `<span class="type-badge" style="background:${color}">${t.type.name}</span>`;
      })
      .join('');

    const statsHtml = p.stats
      .map((s) => {
        const pct = Math.min(100, (s.base_stat / 200) * 100);
        return `
          <div class="stat-row">
            <span class="stat-name">${STAT_LABELS[s.stat.name] || s.stat.name}</span>
            <div class="stat-bar"><div class="stat-bar-fill" style="width:${pct}%"></div></div>
            <span class="stat-value">${s.base_stat}</span>
          </div>`;
      })
      .join('');

    const abilitiesHtml = p.abilities
      .map((a) =>
        `<li class="${a.is_hidden ? 'hidden-ability' : ''}">${capitalize(a.ability.name)}${a.is_hidden ? ' (hidden)' : ''}</li>`)
      .join('');

    modalContent.innerHTML = `
      <h2 id="modal-title">${capitalize(p.name)}</h2>
      <p class="modal-id">#${String(p.id).padStart(3, '0')}</p>
      <div class="modal-sprites">
        <img src="${frontDefault}" alt="Front sprite of ${capitalize(p.name)}" />
        ${backDefault ? `<img src="${backDefault}" alt="Back sprite of ${capitalize(p.name)}" />` : ''}
        <img src="${official}" alt="Official artwork of ${capitalize(p.name)}" style="width:140px;height:140px;" />
      </div>
      <div class="type-badges">${typesHtml}</div>
      <div class="detail-row">
        <div><span class="label">Height</span><span class="value">${p.height / 10} m</span></div>
        <div><span class="label">Weight</span><span class="value">${p.weight / 10} kg</span></div>
      </div>
      <h3>Base stats</h3>
      ${statsHtml}
      <h3>Abilities</h3>
      <ul class="ability-list">${abilitiesHtml}</ul>
    `;
  }

  function closeModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  // ---- Events ----
  loadMoreBtn.addEventListener('click', () => loadPage(true));
  retryBtn.addEventListener('click', () => loadPage(false));
  modalClose.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

  let searchTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(applySearch, 200);
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { clearTimeout(searchTimer); searchByName(); }
  });

  // ---- Init ----
  loadPage(false);
})();