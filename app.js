/* ==========================================================================
   Shanghai 3D Interactive Travel Map
   Mapbox GL JS v3 (Standard 3D) + Shanghai Metro Network + Mapbox Directions
   ========================================================================== */

const TOKEN_STORAGE_KEY = 'voyage3d_mapbox_token';

function sanitizeToken(raw) {
  const str = String(raw || '').trim();
  const extracted = str.match(/pk\.[A-Za-z0-9._-]+/);
  if (extracted) return extracted[0];
  return str.replace(/[\s"'<>]/g, '').trim();
}

function resolveMapboxToken() {
  try {
    const hash = window.location.hash || '';
    const match = hash.match(/token=([^&]+)/);
    if (match && match[1]) {
      const fromHash = sanitizeToken(decodeURIComponent(match[1]));
      if (fromHash) {
        localStorage.setItem(TOKEN_STORAGE_KEY, fromHash);
        history.replaceState(null, '', window.location.pathname + window.location.search);
        return fromHash;
      }
    }
    return sanitizeToken(localStorage.getItem(TOKEN_STORAGE_KEY));
  } catch {
    return '';
  }
}

function openTokenModal(errorMessage) {
  const modal = document.getElementById('token-modal');
  const msg = document.getElementById('token-modal-msg');
  const form = document.getElementById('token-form');
  const input = document.getElementById('token-input');
  if (msg && errorMessage) {
    msg.innerHTML = `<strong style="color:#dc2626;">${errorMessage}</strong><br/>Recolle ton token public Mapbox (<code>pk....</code>) ci-dessous :`;
  }
  if (input && MAPBOX_TOKEN) {
    input.value = MAPBOX_TOKEN;
  }
  if (modal) modal.classList.remove('hidden');
  if (form && input && !form.dataset.bound) {
    form.dataset.bound = '1';
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = sanitizeToken(input.value);
      if (!val) return;
      localStorage.setItem(TOKEN_STORAGE_KEY, val);
      window.location.reload();
    });
  }
}

const MAPBOX_TOKEN = resolveMapboxToken();
if (MAPBOX_TOKEN) {
  mapboxgl.accessToken = MAPBOX_TOKEN;
}

const CITY_CONFIG = {
  shanghai: {
    id: 'shanghai',
    title: 'Shanghai 3D',
    flag: '🇨🇳',
    country: 'Shanghai',
    view: { center: [121.494, 31.228], zoom: 13.4, pitch: 62, bearing: -24 },
    metroFare: '~3–7 ¥',
    taxiLabel: 'Didi',
    taxiEstimate: (km) => {
      const min = Math.max(16, Math.round(14 + Math.max(0, km - 3) * 2.5));
      return `Didi estimé ~${min}–${Math.round(min * 1.3)} ¥`;
    }
  },
  seoul: {
    id: 'seoul',
    title: 'Séoul 3D',
    flag: '🇰🇷',
    country: 'Seoul',
    view: { center: [127.008, 37.535], zoom: 12.6, pitch: 58, bearing: -14 },
    metroFare: '~1 400–2 000 ₩',
    taxiLabel: 'Uber / Kakao T',
    taxiEstimate: (km) => {
      const min = Math.max(4800, Math.round((4800 + Math.max(0, km - 1.6) * 1050) / 500) * 500);
      return `Taxi estimé ~${min.toLocaleString('fr-FR')}–${Math.round(min * 1.25 / 500) * 500} ₩`;
    }
  }
};

const MAP_STYLE_URL = 'mapbox://styles/mapbox/standard';

const CATEGORIES = {
  all: { label: 'Tous', emoji: '✨', color: '#38bdf8' },
  hotel: { label: 'Hôtel', emoji: '🏨', color: '#8b5cf6' },
  airport: { label: 'Aéroport', emoji: '✈️', color: '#0ea5e9' },
  halal: { label: 'Restos Halal', emoji: '🍽️', color: '#16a34a' },
  food: { label: 'Restos & Bars', emoji: '🥢', color: '#f97316' },
  cafe: { label: 'Cafés & Thé', emoji: '☕', color: '#d97706' },
  christmas: { label: 'Noël (Déc.)', emoji: '🎄', color: '#dc2626' },
  sight: { label: 'Visites & Photo', emoji: '🏮', color: '#10b981' },
  mosque: { label: 'Mosquées', emoji: '🕌', color: '#059669' },
  park: { label: 'Parcs & Musées', emoji: '🎢', color: '#ec4899' },
  shopping: { label: 'Shopping & Malls', emoji: '🛍️', color: '#f43f5e' },
  spa: { label: 'Spas & Massage', emoji: '🧖', color: '#a855f7' },
  daytrip: { label: 'Alentours', emoji: '🚄', color: '#14b8a6' }
};

const ALWAYS_SHOW_LABEL_CATEGORIES = new Set(['hotel', 'airport', 'daytrip']);

const DAY_PLANS = {
  shanghai: [
    { id: '0', short: 'Arr. 21', title: 'Lun 21 déc · Arrivée SHA T2 (16h55)', summary: 'Vol CA934 → Pékin T3 → CA1521 · Check-in Yihotel + 1ère skyline Pudong' },
    { id: '1', short: 'J1 · 22', title: 'Mar 22 déc · Disneyland Shanghai', summary: '🏰 Journée Disney en semaine (Early Entry : Zootopia, TRON, Pirates) + Disneytown' },
    { id: '2', short: 'J2 · 23', title: 'Mer 23 déc · Resto Capsules & Bund', summary: '🚀 No. 3 Warehouse (10h15) · Nanjing Rd · LV The Louis · The Bund & North Bund' },
    { id: '3', short: 'J3 · 24 🎄', title: 'Jeu 24 déc · Réveillon & Banquet Impérial', summary: '🏮 Yu Garden · Marché Noël Rockbund · The Roof · 🎭 Banquet Impérial en Hanfu' },
    { id: '4', short: 'J4 · 25', title: 'Ven 25 déc · Concession Française', summary: '🌿 Wukang Rd · Anfu Rd · Haus Nowhere · 13DE MARZO · Apoli · Jing\'an · Huxi Mosque' },
    { id: '5', short: 'J5 · 26', title: 'Sam 26 déc · Canaux Zhujiajiao & Xintiandi', summary: '🚣 Zhujiajiao (barques & canaux) · Tianzifang · Xintiandi · Zhangyuan · Haidilao' },
    { id: '6', short: 'J6 · 27', title: 'Dim 27 déc · Pudong, Serre & Tour Perle', summary: '🏙️ Greenhouse Garden · teamLab · Tour de la Perle (16h) / Shanghai Tower · 1000 Trees' },
    { id: '7', short: 'J7 · 28 ✈️', title: 'Lun 28 déc · Spa YANG → Vol KE894 (01h30)', summary: '🛍️ Fake Market & Lunettes · 🧖 YANG Space Spa (16h30–21h30) → Didi PVG T1' }
  ],
  seoul: [
    { id: '1', short: 'J1 · 29 ✈️', title: 'Mar 29 déc · Arrivée 04h30 + Spa & Gangnam', summary: 'Bus 6009 → Hotel Tirol · ♨️ Club K Spa 24h · COEX Library · Terarosa · Gangnam' },
    { id: '2', short: 'J2 · 30', title: 'Mer 30 déc · Palais, Hanok & Lanternes', summary: '🏯 Gyeongbokgung · Bukchon · Seosulla-gil & Ikseon-dong · Noël Gwanghwamun & Cheonggyecheon' },
    { id: '3', short: 'J3 · 31 🎉', title: 'Jeu 31 déc · Myeongdong & Réveillon !', summary: '🎄 Myeongdong (Olive Young, Shinsegae, T-Money gratuite) · N Seoul Tower · Nouvel An' },
    { id: '4', short: 'J4 · 1er', title: 'Ven 1er janv · Seongsu & Itaewon', summary: '☕ Seongsu (Seoul Forest, cafés viraux) · 🕌 Mosquée Centrale & Restos Halal Itaewon' },
    { id: '5', short: 'J5 · 2 🎿', title: 'Sam 2 janv · Ski OU Hongdae + Spa Luxe', summary: '🎿 Option Ski (Elysian/Vivaldi) OU Hongdae + Aquafield · ⚠️ Vol 3 janv 08h40 ICN T1' }
  ]
};

const state = {
  places: [],
  activeCity: 'shanghai', // 'shanghai' | 'seoul'
  metros: { shanghai: null, seoul: null },
  metro: null, // active city metro graph
  showMetro: true,
  activeCategory: 'all',
  activeDay: 'all', // 'all' | day id
  nearbyMode: false,
  userLocation: null, // [lng, lat]
  userLocationSimulated: false,
  userMarker: null,
  geoWatchId: null,
  searchQuery: '',
  selectedPlaceId: null,
  is3D: true,
  markers: new Map(),
  measureMode: false,
  routeMode: 'metro', // 'metro' | 'driving' | 'walking'
  measurePoints: [], // [placeA, placeB]
  routeCache: new Map(), // `${mode}:${idA}:${idB}` -> result
  activeRouteGeoJSON: { type: 'FeatureCollection', features: [] },
  activeWalkGeoJSON: { type: 'FeatureCollection', features: [] },
  stationPopup: null
};

// DOM references
const elMap = document.getElementById('map');
const elCityTitle = document.getElementById('city-title');
const elCityTabs = Array.from(document.querySelectorAll('.city-tab'));
const elCountShanghai = document.getElementById('count-shanghai');
const elCountSeoul = document.getElementById('count-seoul');
const elSidebar = document.getElementById('sidebar');
const elMobileToggle = document.getElementById('mobile-toggle');
const elCloseSidebar = document.getElementById('close-sidebar');
const elMobileCount = document.getElementById('mobile-count');
const elSearch = document.getElementById('search-input');
const elDayFilters = document.getElementById('day-filters');
const elDayBanner = document.getElementById('day-banner');
const elNearbyBanner = document.getElementById('nearby-banner');
const elNearbyStatus = document.getElementById('nearby-status');
const elNearbyClose = document.getElementById('nearby-close');
const elNearbyChips = Array.from(document.querySelectorAll('.nearby-chip'));
const elLocateMe = document.getElementById('locate-me');
const elDietBtn = document.getElementById('diet-card-btn');
const elDietModal = document.getElementById('diet-modal');
const elDietModalBody = document.getElementById('diet-modal-body');
const elDietModalClose = document.getElementById('diet-modal-close');
const elDietLangBtns = Array.from(document.querySelectorAll('.diet-lang-btn'));
const elCatFilters = document.getElementById('category-filters');
const elPlacesList = document.getElementById('places-list');
const elResultsCount = document.getElementById('results-count');
const elFitAll = document.getElementById('fit-all-btn');
const elToggleMetro = document.getElementById('toggle-metro');
const elToggle3D = document.getElementById('toggle-3d');
const elResetView = document.getElementById('reset-view');
const elMeasureToggle = document.getElementById('measure-toggle');
const elMeasurePanel = document.getElementById('measure-panel');
const elMeasureContent = document.getElementById('measure-content');
const elMeasureFromHotel = document.getElementById('measure-from-hotel');
const elMeasureSwap = document.getElementById('measure-swap');
const elMeasureClose = document.getElementById('measure-close');
const elDetailCard = document.getElementById('detail-card');
const elDetailBody = document.getElementById('detail-body');
const elDetailClose = document.getElementById('detail-close');
const elToast = document.getElementById('toast');
const elRouteModeBtns = Array.from(document.querySelectorAll('.route-mode-btn'));

// Show one-time token setup modal if no Mapbox token saved yet
if (!MAPBOX_TOKEN) {
  openTokenModal('');
  throw new Error('Waiting for one-time Mapbox token setup in localStorage');
}

const isMobileViewport = window.innerWidth <= 820;

// Initialize Mapbox GL JS v3 (Mapbox Standard 3D with real 3D landmarks & shadows)
const map = new mapboxgl.Map({
  container: 'map',
  style: MAP_STYLE_URL,
  center: CITY_CONFIG.shanghai.view.center,
  zoom: CITY_CONFIG.shanghai.view.zoom,
  pitch: CITY_CONFIG.shanghai.view.pitch,
  bearing: CITY_CONFIG.shanghai.view.bearing,
  maxPitch: 80,
  antialias: !isMobileViewport,
  config: {
    basemap: {
      lightPreset: 'day',
      showPointOfInterestLabels: true,
      showTransitLabels: true,
      showPlaceLabels: true,
      showRoadLabels: true,
      show3dObjects: true
    }
  }
});

let styleFallbackTriggered = false;
map.on('error', (e) => {
  const err = e && e.error ? e.error : e;
  const status = err && (err.status || err.statusCode);
  const msg = (err && err.message) || '';
  console.error('Mapbox error:', status, msg, e);

  if (status === 401 || status === 403 || /unauthorized|forbidden|access token/i.test(msg)) {
    const preview = MAPBOX_TOKEN
      ? `${MAPBOX_TOKEN.slice(0, 8)}…${MAPBOX_TOKEN.slice(-6)} (${MAPBOX_TOKEN.length} car.)`
      : 'vide';
    const failUrl = err && err.url ? String(err.url).split('?')[0] : '';
    openTokenModal(
      `Token Mapbox refusé (erreur ${status || 'auth'}). Token lu : ${preview}${failUrl ? ` · URL : ${failUrl}` : ''}`
    );
    return;
  }

  if (!styleFallbackTriggered && !map.isStyleLoaded()) {
    styleFallbackTriggered = true;
    showToast('Mode 3D léger activé pour ce téléphone...', 3500);
    map.setStyle('mapbox://styles/mapbox/streets-v12');
  }
});

map.on('load', () => {
  map.resize();
  setTimeout(() => map.resize(), 400);
});

const elResetToken = document.getElementById('reset-token-btn');
if (elResetToken) {
  elResetToken.addEventListener('click', () => {
    openTokenModal('Modifier ou vérifier le token Mapbox enregistré sur cet appareil :');
  });
}

map.addControl(new mapboxgl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new mapboxgl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

function syncZoomLabels() {
  elMap.classList.toggle('zoom-labels', map.getZoom() >= 14.3);
}

map.on('zoom', syncZoomLabels);

map.on('style.load', () => {
  ensureMetroLayers();
  ensureRouteLayers();
  syncMetroVisibility();
  syncRouteLayerData();
  syncZoomLabels();
});

// ==========================================================================
// Shanghai Metro Network Layers & Graph
// ==========================================================================

function buildMetroGraph(raw) {
  const stationLines = {};
  const lineMap = {};
  const adjacency = {}; // `${stationId}|${lineId}` -> [{ to, costMin, lineId }]

  Object.keys(raw.stations).forEach((sid) => {
    stationLines[sid] = [];
  });

  raw.lines.forEach((line) => {
    lineMap[line.id] = line;
    line.stations.forEach((sid) => {
      if (stationLines[sid] && !stationLines[sid].includes(line.id)) {
        stationLines[sid].push(line.id);
      }
    });

    for (let i = 0; i < line.stations.length - 1; i++) {
      const a = line.stations[i];
      const b = line.stations[i + 1];
      if (!raw.stations[a] || !raw.stations[b]) continue;
      const distKm = haversineKm(raw.stations[a].coords, raw.stations[b].coords);
      // Scale segment duration sensibly using real inter-station distance
      const baseCost = line.id === 'MAGLEV'
        ? 8.0
        : Math.max(line.avgMinPerStop || 2.4, (distKm / 38) * 60 + 0.9);
      const nodeA = `${a}|${line.id}`;
      const nodeB = `${b}|${line.id}`;
      (adjacency[nodeA] ||= []).push({ to: nodeB, cost: baseCost, lineId: line.id, transfer: false });
      (adjacency[nodeB] ||= []).push({ to: nodeA, cost: baseCost, lineId: line.id, transfer: false });
    }
  });

  // Add transfer edges at shared stations
  Object.entries(stationLines).forEach(([sid, lines]) => {
    if (lines.length < 2) return;
    for (let i = 0; i < lines.length; i++) {
      for (let j = i + 1; j < lines.length; j++) {
        const l1 = lines[i];
        const l2 = lines[j];
        // Maglev transfer at Longyang Rd takes ~7 min (separate gates)
        const transferCost = l1 === 'MAGLEV' || l2 === 'MAGLEV' ? 7.0 : 5.0;
        const n1 = `${sid}|${l1}`;
        const n2 = `${sid}|${l2}`;
        (adjacency[n1] ||= []).push({ to: n2, cost: transferCost, lineId: l2, transfer: true });
        (adjacency[n2] ||= []).push({ to: n1, cost: transferCost, lineId: l1, transfer: true });
      }
    }
  });

  return { ...raw, stationLines, lineMap, adjacency };
}

function getMetroGeoJSON() {
  if (!state.metro) {
    return {
      lines: { type: 'FeatureCollection', features: [] },
      stations: { type: 'FeatureCollection', features: [] }
    };
  }

  const lineFeatures = state.metro.lines.map((line) => ({
    type: 'Feature',
    properties: {
      id: line.id,
      name: line.name,
      color: line.color,
      isMaglev: line.id === 'MAGLEV'
    },
    geometry: {
      type: 'LineString',
      coordinates: line.stations
        .map((sid) => state.metro.stations[sid]?.coords)
        .filter(Boolean)
    }
  }));

  const stationFeatures = Object.entries(state.metro.stations).map(([sid, st]) => ({
    type: 'Feature',
    properties: {
      id: sid,
      name: st.name,
      cn: st.cn,
      lines: (state.metro.stationLines[sid] || []).join(','),
      interchange: (state.metro.stationLines[sid] || []).length > 1 ? 1 : 0
    },
    geometry: {
      type: 'Point',
      coordinates: st.coords
    }
  }));

  return {
    lines: { type: 'FeatureCollection', features: lineFeatures },
    stations: { type: 'FeatureCollection', features: stationFeatures }
  };
}

function ensureMetroLayers() {
  const geo = getMetroGeoJSON();

  if (!map.getSource('metro-lines-src')) {
    map.addSource('metro-lines-src', { type: 'geojson', data: geo.lines });
  } else {
    map.getSource('metro-lines-src').setData(geo.lines);
  }

  if (!map.getSource('metro-stations-src')) {
    map.addSource('metro-stations-src', { type: 'geojson', data: geo.stations });
  } else {
    map.getSource('metro-stations-src').setData(geo.stations);
  }

  if (!map.getLayer('metro-lines-casing')) {
    map.addLayer({
      id: 'metro-lines-casing',
      type: 'line',
      source: 'metro-lines-src',
      slot: 'middle',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': 'rgba(15, 23, 42, 0.72)',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 14, 6.5],
        'line-opacity': 0.55
      }
    });
  }

  if (!map.getLayer('metro-lines-layer')) {
    map.addLayer({
      id: 'metro-lines-layer',
      type: 'line',
      source: 'metro-lines-src',
      slot: 'middle',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 4],
        'line-opacity': 0.85
      }
    });
  }

  if (!map.getLayer('metro-stations-layer')) {
    map.addLayer({
      id: 'metro-stations-layer',
      type: 'circle',
      source: 'metro-stations-src',
      slot: 'top',
      minzoom: 11,
      paint: {
        'circle-radius': [
          'case',
          ['==', ['get', 'interchange'], 1],
          ['interpolate', ['linear'], ['zoom'], 11, 3.5, 15, 6.5],
          ['interpolate', ['linear'], ['zoom'], 11, 2.3, 15, 4.5]
        ],
        'circle-color': '#ffffff',
        'circle-stroke-color': '#0f172a',
        'circle-stroke-width': ['case', ['==', ['get', 'interchange'], 1], 2.2, 1.5],
        'circle-opacity': 0.92
      }
    });

    map.on('mouseenter', 'metro-stations-layer', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'metro-stations-layer', () => {
      map.getCanvas().style.cursor = '';
    });
    map.on('click', 'metro-stations-layer', (e) => {
      if (!e.features || !e.features.length || !state.metro) return;
      const props = e.features[0].properties;
      const coords = e.features[0].geometry.coordinates.slice();
      const lineIds = (props.lines || '').split(',').filter(Boolean);
      const badges = lineIds
        .map((lid) => {
          const line = state.metro.lineMap[lid];
          const color = line ? line.color : '#38bdf8';
          return `<span class="line-badge" style="background:${color}">${escapeHtml(lid)}</span>`;
        })
        .join(' ');

      if (state.stationPopup) state.stationPopup.remove();
      state.stationPopup = new mapboxgl.Popup({ offset: 10 })
        .setLngLat(coords)
        .setHTML(
          `<div style="font-weight:700;font-size:13px;">🚇 ${escapeHtml(props.name)}</div>
           <div style="font-size:11.5px;color:#94a3b8;margin:2px 0 6px;">${escapeHtml(props.cn)}</div>
           <div style="display:flex;flex-wrap:wrap;gap:4px;">${badges}</div>`
        )
        .addTo(map);
    });
  }

  if (!map.getLayer('metro-stations-labels')) {
    map.addLayer({
      id: 'metro-stations-labels',
      type: 'symbol',
      source: 'metro-stations-src',
      slot: 'top',
      minzoom: 12.6,
      layout: {
        'text-field': ['get', 'name'],
        'text-size': 11,
        'text-offset': [0, 1.15],
        'text-anchor': 'top',
        'text-optional': true
      },
      paint: {
        'text-color': '#0f172a',
        'text-halo-color': 'rgba(255, 255, 255, 0.94)',
        'text-halo-width': 1.6
      }
    });
  }
}

function syncMetroVisibility() {
  const vis = state.showMetro ? 'visible' : 'none';
  ['metro-lines-casing', 'metro-lines-layer', 'metro-stations-layer', 'metro-stations-labels'].forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', vis);
    }
  });
}

function findNearestStations(coords, count = 3) {
  if (!state.metro) return [];
  return Object.entries(state.metro.stations)
    .map(([id, st]) => {
      const km = haversineKm(coords, st.coords);
      return {
        id,
        ...st,
        lines: state.metro.stationLines[id] || [],
        km,
        walkMin: Math.max(2, Math.round((km * 1.25 / 4.5) * 60))
      };
    })
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}

function computeMetroRoute(placeA, placeB) {
  if (!state.metro) return null;
  const starts = findNearestStations(placeA.coords, 3);
  const ends = findNearestStations(placeB.coords, 3);
  if (!starts.length || !ends.length) return null;

  // If places are very far from any Shanghai metro station (e.g. Suzhou / Hangzhou)
  if (starts[0].km > 15 || ends[0].km > 15) {
    return { outOfMetroArea: true, starts, ends };
  }

  // Multi-source Dijkstra over (station|line) state space
  const dist = new Map();
  const prev = new Map();
  const pq = [];

  starts.forEach((st) => {
    st.lines.forEach((lid) => {
      const node = `${st.id}|${lid}`;
      const startCost = st.walkMin + 3.5; // walk + avg train wait
      if (!dist.has(node) || startCost < dist.get(node)) {
        dist.set(node, startCost);
        prev.set(node, { from: null, startStation: st });
        pq.push({ node, cost: startCost });
      }
    });
  });

  const endMap = new Map(ends.map((st) => [st.id, st]));
  let bestEndNode = null;
  let bestTotalCost = Infinity;

  while (pq.length > 0) {
    pq.sort((a, b) => a.cost - b.cost);
    const { node, cost } = pq.shift();
    if (cost > dist.get(node)) continue;
    if (cost >= bestTotalCost) break;

    const [sid] = node.split('|');
    if (endMap.has(sid)) {
      const total = cost + endMap.get(sid).walkMin;
      if (total < bestTotalCost) {
        bestTotalCost = total;
        bestEndNode = node;
      }
    }

    const edges = state.metro.adjacency[node] || [];
    for (const edge of edges) {
      const nextCost = cost + edge.cost;
      if (nextCost < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, nextCost);
        prev.set(edge.to, { from: node, edge });
        pq.push({ node: edge.to, cost: nextCost });
      }
    }
  }

  if (!bestEndNode) return null;

  // Reconstruct node sequence
  const pathNodes = [];
  let cur = bestEndNode;
  while (cur) {
    pathNodes.unshift(cur);
    const info = prev.get(cur);
    cur = info ? info.from : null;
  }

  // Group into continuous line legs
  const legs = [];
  let currentLeg = null;
  for (let i = 0; i < pathNodes.length; i++) {
    const [sid, lid] = pathNodes[i].split('|');
    if (!currentLeg || currentLeg.lineId !== lid) {
      currentLeg = {
        lineId: lid,
        line: state.metro.lineMap[lid],
        stations: [sid]
      };
      legs.push(currentLeg);
    } else if (currentLeg.stations[currentLeg.stations.length - 1] !== sid) {
      currentLeg.stations.push(sid);
    }
  }

  // Remove zero-stop transfer artifacts if start/end coincided with a transfer
  const cleanLegs = legs.filter((l) => l.stations.length >= 2);
  const firstStationId = pathNodes[0].split('|')[0];
  const lastStationId = pathNodes[pathNodes.length - 1].split('|')[0];
  const walkStart = starts.find((s) => s.id === firstStationId) || starts[0];
  const walkEnd = ends.find((s) => s.id === lastStationId) || ends[0];

  return {
    totalMin: Math.round(bestTotalCost),
    walkStart,
    walkEnd,
    legs: cleanLegs,
    transfers: Math.max(0, cleanLegs.length - 1)
  };
}

// ==========================================================================
// Active Route Layers (Metro Colored Segments + OSRM Road/Walk Polylines)
// ==========================================================================

function ensureRouteLayers() {
  if (!map.getSource('active-route-src')) {
    map.addSource('active-route-src', { type: 'geojson', data: state.activeRouteGeoJSON });
  }
  if (!map.getSource('active-walk-src')) {
    map.addSource('active-walk-src', { type: 'geojson', data: state.activeWalkGeoJSON });
  }

  if (!map.getLayer('active-route-casing')) {
    map.addLayer({
      id: 'active-route-casing',
      type: 'line',
      source: 'active-route-src',
      slot: 'middle',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': '#ffffff',
        'line-width': 9,
        'line-opacity': 0.92
      }
    });
  }

  if (!map.getLayer('active-route-line')) {
    map.addLayer({
      id: 'active-route-line',
      type: 'line',
      source: 'active-route-src',
      slot: 'middle',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#3b82f6'],
        'line-width': 5.5,
        'line-opacity': 1
      }
    });
  }

  if (!map.getLayer('active-walk-line')) {
    map.addLayer({
      id: 'active-walk-line',
      type: 'line',
      source: 'active-walk-src',
      slot: 'middle',
      layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: {
        'line-color': ['coalesce', ['get', 'color'], '#38bdf8'],
        'line-width': 4,
        'line-dasharray': [1.4, 1.4]
      }
    });
  }
}

function syncRouteLayerData() {
  const rSrc = map.getSource('active-route-src');
  const wSrc = map.getSource('active-walk-src');
  if (rSrc) rSrc.setData(state.activeRouteGeoJSON);
  if (wSrc) wSrc.setData(state.activeWalkGeoJSON);
}

function clearActiveRoute() {
  state.activeRouteGeoJSON = { type: 'FeatureCollection', features: [] };
  state.activeWalkGeoJSON = { type: 'FeatureCollection', features: [] };
  syncRouteLayerData();
}

// Fetch real street/walking route via Mapbox Directions API (fast & reliable) with fallback
async function fetchOSRMRoute(profile, placeA, placeB) {
  const cacheKey = `${profile}:${placeA.id}:${placeB.id}`;
  if (state.routeCache.has(cacheKey)) {
    return state.routeCache.get(cacheKey);
  }

  const mbProfile = profile === 'walking' ? 'walking' : 'driving';
  const [lng1, lat1] = placeA.coords;
  const [lng2, lat2] = placeB.coords;
  const url = `https://api.mapbox.com/directions/v5/mapbox/${mbProfile}/${lng1},${lat1};${lng2},${lat2}?geometries=geojson&overview=full&access_token=${MAPBOX_TOKEN}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`Mapbox Directions HTTP ${res.status}`);
    const data = await res.json();
    if (!data.routes || !data.routes.length) throw new Error('No route found');
    const route = data.routes[0];
    const km = route.distance / 1000;
    const minutes = profile === 'walking'
      ? Math.max(1, Math.round(route.duration / 60))
      : Math.max(4, Math.round((route.duration / 60) * 1.12 + 3));
    const result = {
      live: true,
      provider: 'Mapbox Directions',
      km,
      minutes,
      geometry: route.geometry
    };
    state.routeCache.set(cacheKey, result);
    return result;
  } catch (err) {
    clearTimeout(timeout);
    console.warn('Directions fallback:', err);
    const crowKm = haversineKm(placeA.coords, placeB.coords);
    const roadKm = crowKm * 1.28;
    const minutes = profile === 'walking'
      ? Math.max(1, Math.round((roadKm / 4.5) * 60))
      : Math.max(6, Math.round((roadKm / 26) * 60 + 4));
    return {
      live: false,
      provider: 'Estimation',
      km: roadKm,
      minutes,
      geometry: {
        type: 'LineString',
        coordinates: [placeA.coords, placeB.coords]
      }
    };
  }
}

// ==========================================================================
// Data Loading & UI Rendering
// ==========================================================================

async function loadAllData() {
  try {
    const [placesRes, metroShRes, metroSlRes] = await Promise.all([
      fetch('./data/places.json', { cache: 'no-store' }),
      fetch('./data/metro.json', { cache: 'no-store' }),
      fetch('./data/metro_seoul.json', { cache: 'no-store' })
    ]);
    if (!placesRes.ok) throw new Error(`places.json HTTP ${placesRes.status}`);
    const placesData = await placesRes.json();
    state.places = Array.isArray(placesData.places) ? placesData.places : [];

    if (metroShRes.ok) {
      state.metros.shanghai = buildMetroGraph(await metroShRes.json());
    }
    if (metroSlRes.ok) {
      state.metros.seoul = buildMetroGraph(await metroSlRes.json());
    }
    state.metro = state.metros[state.activeCity];

    if (map.isStyleLoaded()) {
      ensureMetroLayers();
      syncMetroVisibility();
    }

    updateCityCounts();
    renderDayFilters();
    renderCategoryFilters();
    renderMarkers();
    renderList();
    syncZoomLabels();
  } catch (err) {
    console.error('Failed to load map data:', err);
    showToast('Impossible de charger les données (ouvre via le serveur local ou GitHub Pages).', 6000);
  }
}

function getCityPlaces() {
  return state.places.filter((p) => (p.city || 'shanghai') === state.activeCity);
}

function updateCityCounts() {
  if (elCountShanghai) {
    elCountShanghai.textContent = state.places.filter((p) => (p.city || 'shanghai') === 'shanghai').length;
  }
  if (elCountSeoul) {
    elCountSeoul.textContent = state.places.filter((p) => p.city === 'seoul').length;
  }
}

function switchCity(cityId) {
  if (!CITY_CONFIG[cityId] || state.activeCity === cityId) return;
  state.activeCity = cityId;
  state.activeCategory = 'all';
  state.activeDay = 'all';
  state.searchQuery = '';
  state.selectedPlaceId = null;
  state.metro = state.metros[cityId];

  if (state.nearbyMode && state.userLocationSimulated) {
    const newHotel = getCityPlaces().find((p) => p.category === 'hotel');
    if (newHotel) {
      state.userLocation = newHotel.coords;
      updateUserLocationMarker();
      updateNearbyBanner();
    }
  }

  if (elSearch) elSearch.value = '';
  if (elCityTitle) elCityTitle.textContent = CITY_CONFIG[cityId].title;
  elCityTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.city === cityId));
  elDetailCard.classList.add('hidden');
  if (state.measureMode) setMeasureMode(false);
  if (state.stationPopup) state.stationPopup.remove();

  if (map.isStyleLoaded()) {
    ensureMetroLayers();
    syncMetroVisibility();
  }

  renderDayFilters();
  renderCategoryFilters();
  syncVisibleMarkers();
  renderList();

  const view = CITY_CONFIG[cityId].view;
  map.flyTo({
    ...view,
    pitch: state.is3D ? view.pitch : 0,
    speed: 1.5,
    essential: true
  });
}

function getHotelPlace() {
  return getCityPlaces().find((p) => p.category === 'hotel') || null;
}

function getFilteredPlaces() {
  const q = state.searchQuery.trim().toLowerCase();
  const list = getCityPlaces().filter((p) => {
    if (state.activeDay !== 'all') {
      const matchDay = String(p.day || '') === String(state.activeDay);
      const isHotel = p.category === 'hotel';
      if (!matchDay && !isHotel) return false;
    }
    if (state.activeCategory !== 'all' && p.category !== state.activeCategory) {
      return false;
    }
    if (!q) return true;
    const haystack = [
      p.name,
      p.localName,
      p.type,
      p.price,
      p.practical,
      p.neighborhood,
      p.address,
      p.description,
      ...(p.tags || [])
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });

  if (state.nearbyMode && state.userLocation) {
    list.sort(
      (a, b) =>
        haversineKm(state.userLocation, a.coords) - haversineKm(state.userLocation, b.coords)
    );
  }
  return list;
}

function formatDistanceFromUser(coords) {
  if (!state.userLocation) return '';
  const km = haversineKm(state.userLocation, coords);
  const walkMin = Math.max(1, Math.round((km * 1.25 / 4.5) * 60));
  if (km < 1) {
    return `${Math.round(km * 1000)} m · ${walkMin} min`;
  }
  return `${km.toFixed(1)} km${km <= 2.5 ? ` · ${walkMin} min` : ''}`;
}

function getDayMeta(cityId, dayId) {
  const plans = DAY_PLANS[cityId] || [];
  return plans.find((d) => d.id === String(dayId)) || null;
}

function renderDayFilters() {
  if (!elDayFilters) return;
  const plans = DAY_PLANS[state.activeCity] || [];
  elDayFilters.innerHTML = '';

  const allBtn = document.createElement('button');
  allBtn.className = `day-pill ${state.activeDay === 'all' ? 'active' : ''}`;
  allBtn.textContent = '📅 Tous les jours';
  allBtn.addEventListener('click', () => {
    state.activeDay = 'all';
    renderDayFilters();
    syncVisibleMarkers();
    renderList();
  });
  elDayFilters.appendChild(allBtn);

  plans.forEach((d) => {
    const btn = document.createElement('button');
    btn.className = `day-pill ${state.activeDay === d.id ? 'active' : ''}`;
    btn.textContent = d.short;
    btn.title = `${d.title} — ${d.summary}`;
    btn.addEventListener('click', () => {
      state.activeDay = state.activeDay === d.id ? 'all' : d.id;
      if (state.activeDay !== 'all') {
        state.activeCategory = 'all';
        renderCategoryFilters();
      }
      renderDayFilters();
      syncVisibleMarkers();
      renderList();
      if (state.activeDay !== 'all') {
        fitAllVisible();
      }
    });
    elDayFilters.appendChild(btn);
  });

  updateDayBanner();
}

function updateDayBanner() {
  if (!elDayBanner) return;
  if (state.activeDay === 'all') {
    elDayBanner.classList.add('hidden');
    elDayBanner.innerHTML = '';
    return;
  }
  const meta = getDayMeta(state.activeCity, state.activeDay);
  if (!meta) {
    elDayBanner.classList.add('hidden');
    return;
  }
  elDayBanner.classList.remove('hidden');
  elDayBanner.innerHTML = `<strong>${escapeHtml(meta.title)}</strong><br/>${escapeHtml(meta.summary)}`;
}

function renderCategoryFilters() {
  const cityPlaces = getCityPlaces();
  const counts = {};
  for (const p of cityPlaces) {
    counts[p.category] = (counts[p.category] || 0) + 1;
  }

  elCatFilters.innerHTML = '';
  Object.entries(CATEGORIES).forEach(([key, cfg]) => {
    if (key !== 'all' && !counts[key]) return;
    const btn = document.createElement('button');
    btn.className = `cat-pill ${state.activeCategory === key ? 'active' : ''}`;
    btn.style.setProperty('--pill-color', cfg.color);
    const count = key === 'all' ? cityPlaces.length : counts[key];
    btn.innerHTML = `<span class="cat-dot"></span><span>${cfg.label} (${count})</span>`;
    btn.addEventListener('click', () => {
      state.activeCategory = key;
      renderCategoryFilters();
      syncVisibleMarkers();
      renderList();
    });
    elCatFilters.appendChild(btn);
  });
}

function renderMarkers() {
  state.markers.forEach(({ marker }) => marker.remove());
  state.markers.clear();

  state.places.forEach((place) => {
    const cat = CATEGORIES[place.category] || CATEGORIES.sight;
    const el = document.createElement('div');
    const alwaysLabel = ALWAYS_SHOW_LABEL_CATEGORIES.has(place.category) || place.id === 'shanghai-disneyland';
    el.className = `custom-marker${alwaysLabel ? ' always-label' : ''}`;
    el.dataset.id = place.id;
    el.title = `${place.name} — ${place.type || cat.label}`;
    el.innerHTML = `
      <div class="marker-pin" style="background:${cat.color}">
        <span>${cat.emoji}</span>
      </div>
      <div class="marker-label">${escapeHtml(place.name)}</div>
    `;

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      handlePlaceClick(place);
    });

    const marker = new mapboxgl.Marker({ element: el, anchor: 'bottom' })
      .setLngLat(place.coords)
      .addTo(map);

    state.markers.set(place.id, { marker, element: el, place });
  });

  syncVisibleMarkers();
}

function syncVisibleMarkers() {
  const visibleIds = new Set(getFilteredPlaces().map((p) => p.id));
  state.markers.forEach(({ element }, id) => {
    element.style.display = visibleIds.has(id) ? 'flex' : 'none';
    element.classList.toggle('active', id === state.selectedPlaceId);
  });
}

function renderList() {
  const filtered = getFilteredPlaces();
  elResultsCount.textContent = `${filtered.length} lieu${filtered.length > 1 ? 'x' : ''}`;
  elMobileCount.textContent = filtered.length;

  elPlacesList.innerHTML = '';
  if (filtered.length === 0) {
    elPlacesList.innerHTML = `<div style="padding:20px;text-align:center;color:#94a3b8;font-size:13px;">Aucun lieu trouvé.</div>`;
    return;
  }

  filtered.forEach((place) => {
    const cat = CATEGORIES[place.category] || CATEGORIES.sight;
    const typeLabel = place.type || cat.label;
    const btn = document.createElement('button');
    btn.className = `place-item ${place.id === state.selectedPlaceId ? 'selected' : ''}`;
    btn.style.setProperty('--item-color', cat.color);
    const shortPrice = place.price ? place.price.split('(')[0].split('·')[0].trim() : '';
    const isFree = shortPrice.toLowerCase().includes('gratuit');
    btn.innerHTML = `
      <div class="place-emoji">${cat.emoji}</div>
      <div class="place-info">
        <div class="place-title-row">
          <span class="place-name">${escapeHtml(place.name)}</span>
          ${shortPrice ? `<span class="price-pill${isFree ? ' free' : ''}">${escapeHtml(shortPrice)}</span>` : ''}
          ${place.isSample ? '<span class="sample-badge">à définir</span>' : ''}
        </div>
        ${place.localName ? `<div class="place-local">${escapeHtml(place.localName)}</div>` : ''}
        <div class="place-sub">
          <span class="type-pill">${escapeHtml(typeLabel)}</span>
          ${state.nearbyMode && state.userLocation ? `<span class="distance-pill">📍 ${escapeHtml(formatDistanceFromUser(place.coords))}</span>` : ''}
          ${place.day !== null && place.day !== undefined && place.day !== '' ? `<span class="day-badge">📅 ${escapeHtml((getDayMeta(place.city || 'shanghai', place.day) || {}).short || 'J' + place.day)}</span>` : ''}
          ${place.neighborhood ? `<span>${escapeHtml(place.neighborhood)}</span>` : ''}
        </div>
      </div>
    `;

    btn.addEventListener('click', () => {
      handlePlaceClick(place);
      if (window.innerWidth <= 820) {
        elSidebar.classList.remove('open');
      }
    });

    elPlacesList.appendChild(btn);
  });
}

function handlePlaceClick(place) {
  if (state.measureMode) {
    addMeasurePoint(place);
    return;
  }
  selectPlace(place);
}

function selectPlace(place) {
  state.selectedPlaceId = place.id;
  syncVisibleMarkers();
  renderList();

  const targetZoom = place.category === 'daytrip' || place.category === 'airport' ? 12.2 : 15.6;
  map.flyTo({
    center: place.coords,
    zoom: targetZoom,
    pitch: state.is3D ? 58 : 0,
    bearing: state.is3D ? -18 : 0,
    speed: 1.35,
    curve: 1.35,
    essential: true
  });

  showDetailCard(place);
}

function showDetailCard(place) {
  const cat = CATEGORIES[place.category] || CATEGORIES.sight;
  const typeLabel = place.type || cat.label;
  const cityCfg = CITY_CONFIG[place.city || 'shanghai'] || CITY_CONFIG.shanghai;
  const hotel = getHotelPlace();
  const isHotel = hotel && hotel.id === place.id;
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${place.name} ${place.localName || ''} ${place.address || cityCfg.country}`
  )}`;
  const naverUrl =
    place.city === 'seoul'
      ? `https://map.naver.com/p/search/${encodeURIComponent(place.localName ? place.localName.split('·')[0].trim() : place.name)}`
      : '';

  // Nearest metro station info
  let nearestHtml = '';
  const nearestList = findNearestStations(place.coords, 1);
  if (nearestList.length && nearestList[0].km <= 12) {
    const st = nearestList[0];
    const badges = st.lines
      .map((lid) => {
        const line = state.metro.lineMap[lid];
        return `<span class="line-badge" style="background:${line ? line.color : '#38bdf8'}">${escapeHtml(lid)}</span>`;
      })
      .join('');
    nearestHtml = `
      <div class="nearest-metro-box">
        <span>🚇 <strong>${escapeHtml(st.name)}</strong> (${escapeHtml(st.cn)})</span>
        ${badges}
        <span style="color:#94a3b8;">· ~${st.walkMin} min à pied</span>
      </div>
    `;
  }

  const copyText = place.localName || place.address || place.name;
  const dayMeta =
    place.day !== null && place.day !== undefined && place.day !== ''
      ? getDayMeta(place.city || 'shanghai', place.day)
      : null;

  elDetailBody.innerHTML = `
    <div class="detail-badge" style="background:${cat.color}">
      <span>${cat.emoji}</span>
      <span>${escapeHtml(typeLabel)}${place.neighborhood ? ` · ${escapeHtml(place.neighborhood)}` : ''}</span>
    </div>
    ${dayMeta ? `<div style="margin-top:6px;"><span class="day-badge">📅 ${escapeHtml(dayMeta.title)}</span></div>` : ''}
    <h2 class="detail-title">${escapeHtml(place.name)}</h2>
    ${place.localName ? `<div class="detail-local">${escapeHtml(place.localName)}</div>` : ''}
    ${place.address ? `<div class="detail-address">📍 ${escapeHtml(place.address)}</div>` : ''}
    ${
      place.price || place.practical
        ? `<div class="detail-info-grid">
            ${place.price ? `<div>💶 <strong>Prix :</strong> ${escapeHtml(place.price)}</div>` : ''}
            ${place.practical ? `<div>⏰ <strong>Infos :</strong> ${escapeHtml(place.practical)}</div>` : ''}
          </div>`
        : ''
    }
    ${nearestHtml}
    ${place.description ? `<p class="detail-desc">${escapeHtml(place.description)}</p>` : ''}
    ${
      place.tags && place.tags.length
        ? `<div class="detail-tags">${place.tags.map((t) => `<span class="detail-tag">#${escapeHtml(t)}</span>`).join('')}</div>`
        : ''
    }
    <div class="detail-actions">
      ${state.userLocation ? `<button id="detail-from-me-btn" class="action-btn primary">📍 Depuis ma position</button>` : ''}
      ${!isHotel && hotel ? `<button id="detail-from-hotel-btn" class="action-btn${state.userLocation ? '' : ' primary'}">🏨 Trajet depuis mon hôtel</button>` : ''}
      <button id="detail-measure-btn" class="action-btn">🧭 Itinéraire depuis ici</button>
      <button id="detail-copy-cn" class="action-btn">📋 Copier adresse ${cityCfg.flag}</button>
      ${
        naverUrl
          ? `<a class="action-btn" href="${naverUrl}" target="_blank" rel="noopener">Naver Map</a>`
          : ''
      }
      ${
        place.tiktokUrl
          ? `<a class="action-btn tiktok" href="${escapeAttr(place.tiktokUrl)}" target="_blank" rel="noopener">🎵 TikTok</a>`
          : ''
      }
      <a class="action-btn" href="${gmapsUrl}" target="_blank" rel="noopener">Google Maps</a>
    </div>
  `;

  elDetailCard.classList.remove('hidden');

  const btnMe = document.getElementById('detail-from-me-btn');
  if (btnMe && state.userLocation) {
    btnMe.addEventListener('click', () => {
      elDetailCard.classList.add('hidden');
      setMeasureMode(true);
      const mePoint = {
        id: 'user-gps',
        name: state.userLocationSimulated ? 'Ma position (simulée Hôtel)' : 'Ma position GPS',
        coords: state.userLocation,
        category: 'hotel'
      };
      state.measurePoints = [mePoint, place];
      renderRoute();
    });
  }

  const btnHotel = document.getElementById('detail-from-hotel-btn');
  if (btnHotel && hotel) {
    btnHotel.addEventListener('click', () => {
      elDetailCard.classList.add('hidden');
      setMeasureMode(true);
      state.measurePoints = [hotel, place];
      renderRoute();
    });
  }

  document.getElementById('detail-measure-btn').addEventListener('click', () => {
    elDetailCard.classList.add('hidden');
    setMeasureMode(true);
    state.measurePoints = [place];
    renderRoute();
  });

  document.getElementById('detail-copy-cn').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(copyText);
      showToast(`Copié pour Didi / Amap : ${copyText}`);
    } catch {
      showToast(`Adresse : ${copyText}`, 4500);
    }
  });
}

// ==========================================================================
// Google-Maps-Style Route Planner (Metro + OSRM Driving + OSRM Walking)
// ==========================================================================

function setMeasureMode(active) {
  state.measureMode = active;
  elMeasureToggle.classList.toggle('active', active);
  elMeasurePanel.classList.toggle('hidden', !active);
  if (!active) {
    state.measurePoints = [];
    clearActiveRoute();
  } else {
    renderRoute();
  }
}

function addMeasurePoint(place) {
  if (state.measurePoints.length === 0) {
    state.measurePoints = [place];
  } else if (state.measurePoints.length === 1) {
    if (state.measurePoints[0].id === place.id) {
      showToast('Choisis une destination différente.');
      return;
    }
    state.measurePoints.push(place);
  } else {
    state.measurePoints = [state.measurePoints[0], place];
  }
  renderRoute();
}

async function renderRoute() {
  elRouteModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.mode === state.routeMode));

  if (state.measurePoints.length === 0) {
    clearActiveRoute();
    elMeasureContent.innerHTML =
      'Clique sur un <strong>point de départ</strong> (ou sur <strong>🏨 Mon hôtel</strong> en haut) puis sur une <strong>destination</strong>.';
    return;
  }

  if (state.measurePoints.length === 1) {
    clearActiveRoute();
    const a = state.measurePoints[0];
    elMeasureContent.innerHTML = `
      <div class="measure-endpoints">
        <div><strong>Départ :</strong> ${escapeHtml(a.name)}</div>
        <div style="color:#94a3b8;"><strong>Arrivée :</strong> clique sur une destination sur la carte ou dans la liste…</div>
      </div>
    `;
    return;
  }

  const [a, b] = state.measurePoints;
  const gmapsDirUrl = `https://www.google.com/maps/dir/?api=1&origin=${a.coords[1]},${a.coords[0]}&destination=${b.coords[1]},${b.coords[0]}&travelmode=${
    state.routeMode === 'metro' ? 'transit' : state.routeMode
  }`;

  const endpointsHtml = `
    <div class="measure-endpoints">
      <div><strong>A :</strong> ${escapeHtml(a.name)}</div>
      <div><strong>B :</strong> ${escapeHtml(b.name)}</div>
    </div>
  `;

  if (state.routeMode === 'metro') {
    const res = computeMetroRoute(a, b);
    if (!res || res.outOfMetroArea) {
      // Outside Shanghai metro (e.g. Suzhou / Hangzhou TGV)
      const km = haversineKm(a.coords, b.coords);
      state.activeRouteGeoJSON = {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: { color: '#14b8a6' },
            geometry: { type: 'LineString', coordinates: [a.coords, b.coords] }
          }
        ]
      };
      state.activeWalkGeoJSON = { type: 'FeatureCollection', features: [] };
      syncRouteLayerData();
      fitRouteCoords([a.coords, b.coords]);

      elMeasureContent.innerHTML = `
        ${endpointsHtml}
        <div class="route-summary-banner">
          <div>
            <div class="route-summary-time">🚄 TGV / Interurbain</div>
            <div class="route-summary-sub">${km.toFixed(0)} km · hors réseau métro de Shanghai</div>
          </div>
        </div>
        <div class="measure-note">Prends le métro (Ligne 2 ou 10) jusqu'à <strong>Hongqiao Railway Station</strong> puis le train G (~25–60 min).</div>
        <div class="route-external-row">
          <a class="action-btn" href="${gmapsDirUrl}" target="_blank" rel="noopener">Voir sur Google Maps ↗</a>
        </div>
      `;
      return;
    }

    // Build colored GeoJSON features for each metro leg + dotted walk connectors
    const routeFeatures = [];
    const allCoords = [a.coords, b.coords];

    res.legs.forEach((leg) => {
      const coords = leg.stations.map((sid) => state.metro.stations[sid].coords);
      coords.forEach((c) => allCoords.push(c));
      routeFeatures.push({
        type: 'Feature',
        properties: { color: leg.line.color, lineId: leg.lineId },
        geometry: { type: 'LineString', coordinates: coords }
      });
    });

    const walkFeatures = [
      {
        type: 'Feature',
        properties: { color: '#38bdf8' },
        geometry: { type: 'LineString', coordinates: [a.coords, res.walkStart.coords] }
      },
      {
        type: 'Feature',
        properties: { color: '#38bdf8' },
        geometry: { type: 'LineString', coordinates: [res.walkEnd.coords, b.coords] }
      }
    ];

    state.activeRouteGeoJSON = { type: 'FeatureCollection', features: routeFeatures };
    state.activeWalkGeoJSON = { type: 'FeatureCollection', features: walkFeatures };
    syncRouteLayerData();
    fitRouteCoords(allCoords);

    const stepsHtml = [];
    stepsHtml.push(`
      <div class="metro-step">
        <span>🚶</span>
        <div><strong>${res.walkStart.walkMin} min à pied</strong> vers la station <strong>${escapeHtml(res.walkStart.name)}</strong> (${escapeHtml(res.walkStart.cn)})</div>
      </div>
    `);

    if (res.legs.length === 0) {
      stepsHtml.push(`
        <div class="metro-step">
          <span>✨</span>
          <div>Les deux lieux partagent la même station — mieux vaut y aller <strong>à pied</strong> !</div>
        </div>
      `);
    } else {
      res.legs.forEach((leg, idx) => {
        const fromSt = state.metro.stations[leg.stations[0]];
        const toSt = state.metro.stations[leg.stations[leg.stations.length - 1]];
        const stops = leg.stations.length - 1;
        stepsHtml.push(`
          <div class="metro-step">
            <span class="line-badge" style="background:${leg.line.color}">${escapeHtml(leg.lineId)}</span>
            <div>
              <strong>${escapeHtml(leg.line.name)}</strong> · ${stops} arrêt${stops > 1 ? 's' : ''}<br/>
              <span style="color:#94a3b8;">${escapeHtml(fromSt.name)} → ${escapeHtml(toSt.name)}</span>
              ${idx < res.legs.length - 1 ? `<br/><span style="color:#38bdf8;">🔄 Correspondance à ${escapeHtml(toSt.name)}</span>` : ''}
            </div>
          </div>
        `);
      });
    }

    stepsHtml.push(`
      <div class="metro-step">
        <span>🚶</span>
        <div><strong>${res.walkEnd.walkMin} min à pied</strong> depuis <strong>${escapeHtml(res.walkEnd.name)}</strong> jusqu'à l'arrivée</div>
      </div>
    `);

  const cityCfg = CITY_CONFIG[state.activeCity] || CITY_CONFIG.shanghai;
  elMeasureContent.innerHTML = `
    ${endpointsHtml}
    <div class="route-summary-banner">
      <div>
        <div class="route-summary-time">~${formatDuration(res.totalMin)}</div>
        <div class="route-summary-sub">${
          res.transfers === 0 ? 'Direct (0 correspondance)' : `${res.transfers} correspondance${res.transfers > 1 ? 's' : ''}`
        } · Tarif métro ${cityCfg.metroFare}</div>
      </div>
    </div>
    <div class="metro-steps">${stepsHtml.join('')}</div>
    <div class="route-external-row">
      <a class="action-btn" href="${gmapsDirUrl}" target="_blank" rel="noopener">Google Maps ↗</a>
    </div>
  `;
    return;
  }

  // Driving (Didi/Taxi) or Walking via OSRM live street routing
  elMeasureContent.innerHTML = `
    ${endpointsHtml}
    <div style="padding:12px 0;color:#94a3b8;">Calcul du vrai itinéraire sur les rues de Shanghai…</div>
  `;

  const reqMode = state.routeMode;
  const route = await fetchOSRMRoute(reqMode, a, b);
  // Guard if user switched mode or endpoints while fetching
  if (
    !state.measureMode ||
    state.routeMode !== reqMode ||
    state.measurePoints.length < 2 ||
    state.measurePoints[0].id !== a.id ||
    state.measurePoints[1].id !== b.id
  ) {
    return;
  }

  if (reqMode === 'walking') {
    state.activeRouteGeoJSON = { type: 'FeatureCollection', features: [] };
    state.activeWalkGeoJSON = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { color: '#10b981' }, geometry: route.geometry }]
    };
  } else {
    state.activeWalkGeoJSON = { type: 'FeatureCollection', features: [] };
    state.activeRouteGeoJSON = {
      type: 'FeatureCollection',
      features: [{ type: 'Feature', properties: { color: '#3b82f6' }, geometry: route.geometry }]
    };
  }
  syncRouteLayerData();
  fitRouteCoords(route.geometry.coordinates);

  const cityCfg = CITY_CONFIG[state.activeCity] || CITY_CONFIG.shanghai;
  elMeasureContent.innerHTML = `
    ${endpointsHtml}
    <div class="route-summary-banner">
      <div>
        <div class="route-summary-time">${formatDuration(route.minutes)}</div>
        <div class="route-summary-sub">
          ${route.km.toFixed(1)} km${reqMode === 'driving' ? ` · ${cityCfg.taxiEstimate(route.km)}` : ' · itinéraire piéton'}
        </div>
      </div>
    </div>
    <div class="measure-note">
      ${route.live ? 'Tracé réel rue par rue (Mapbox Directions).' : 'Estimation rapide (serveur de routage temporairement indisponible).'}
    </div>
    <div class="route-external-row">
      <a class="action-btn" href="${gmapsDirUrl}" target="_blank" rel="noopener">Ouvrir dans Google Maps ↗</a>
    </div>
  `;
}

function fitRouteCoords(coords) {
  if (!coords || !coords.length) return;
  const bounds = new mapboxgl.LngLatBounds();
  coords.forEach((c) => bounds.extend(c));
  map.fitBounds(bounds, {
    padding: { top: 110, bottom: 110, left: window.innerWidth > 820 ? 410 : 45, right: window.innerWidth > 820 ? 410 : 45 },
    pitch: state.is3D ? 48 : 0,
    duration: 900
  });
}

function haversineKm([lng1, lat1], [lng2, lat2]) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDuration(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h}h` : `${h}h${String(m).padStart(2, '0')}`;
}

function fitAllVisible() {
  const visible = getFilteredPlaces();
  if (!visible.length) return;
  const bounds = new mapboxgl.LngLatBounds();
  visible.forEach((p) => bounds.extend(p.coords));
  map.fitBounds(bounds, {
    padding: { top: 80, bottom: 80, left: window.innerWidth > 820 ? 400 : 40, right: 50 },
    pitch: state.is3D ? 46 : 0,
    duration: 1000
  });
}

let toastTimer = null;
function showToast(msg, duration = 2600) {
  elToast.textContent = msg;
  elToast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elToast.classList.add('hidden'), duration);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeAttr(str) {
  return escapeHtml(str).replace(/'/g, '&#39;');
}

// Event Listeners
elSearch.addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  syncVisibleMarkers();
  renderList();
});

elFitAll.addEventListener('click', fitAllVisible);

elToggleMetro.addEventListener('click', () => {
  state.showMetro = !state.showMetro;
  elToggleMetro.classList.toggle('active', state.showMetro);
  syncMetroVisibility();
});

elToggle3D.addEventListener('click', () => {
  state.is3D = !state.is3D;
  elToggle3D.classList.toggle('active', state.is3D);
  map.easeTo({
    pitch: state.is3D ? 60 : 0,
    bearing: state.is3D ? -24 : 0,
    duration: 700
  });
});

elCityTabs.forEach((btn) => {
  btn.addEventListener('click', () => switchCity(btn.dataset.city));
});

elResetView.addEventListener('click', () => {
  const view = CITY_CONFIG[state.activeCity].view;
  map.flyTo({
    ...view,
    pitch: state.is3D ? view.pitch : 0,
    speed: 1.4
  });
});

elMeasureToggle.addEventListener('click', () => setMeasureMode(!state.measureMode));
elMeasureClose.addEventListener('click', () => setMeasureMode(false));

elMeasureFromHotel.addEventListener('click', () => {
  const hotel = getHotelPlace();
  if (!hotel) return;
  if (state.measurePoints.length >= 2 && state.measurePoints[1].id !== hotel.id) {
    state.measurePoints = [hotel, state.measurePoints[1]];
  } else {
    state.measurePoints = [hotel];
  }
  renderRoute();
});

elMeasureSwap.addEventListener('click', () => {
  if (state.measurePoints.length === 2) {
    state.measurePoints = [state.measurePoints[1], state.measurePoints[0]];
    renderRoute();
  }
});

elRouteModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.routeMode = btn.dataset.mode;
    renderRoute();
  });
});

elDetailClose.addEventListener('click', () => {
  elDetailCard.classList.add('hidden');
  state.selectedPlaceId = null;
  syncVisibleMarkers();
  renderList();
});

elMobileToggle.addEventListener('click', () => elSidebar.classList.add('open'));
elCloseSidebar.addEventListener('click', () => elSidebar.classList.remove('open'));

map.on('click', () => {
  if (!state.measureMode && !elDetailCard.classList.contains('hidden')) {
    elDetailCard.classList.add('hidden');
    state.selectedPlaceId = null;
    syncVisibleMarkers();
    renderList();
  }
});

// ==========================================================================
// Live GPS ("Autour de moi") & Waiter Diet Flashcard + PWA Service Worker
// ==========================================================================

const DIET_CARDS = {
  zh: {
    big: '我不吃猪肉，也不要猪油。\n请推荐海鲜、鱼或素菜，谢谢！',
    badge: '🚫 不要猪肉 · 不要猪油 (No Pork · No Lard)',
    fr: '« Je ne mange pas de porc et pas de saindoux (graisse de porc). Pouvez-vous me recommander des plats aux fruits de mer, au poisson ou végétariens ? Merci ! »'
  },
  ko: {
    big: '돼지고기와 돼지기름은 못 먹어요.\n해산물, 생선, 또는 채식 메뉴 추천해 주세요!',
    badge: '🚫 돼지고기 X · 돼지기름 X (No Pork · No Lard)',
    fr: '« Je ne mange pas de porc ni de graisse de porc. Pouvez-vous me recommander des plats aux fruits de mer, au poisson ou végétariens ? Merci ! »'
  }
};

function renderDietModal(lang) {
  const card = DIET_CARDS[lang] || DIET_CARDS.zh;
  elDietLangBtns.forEach((b) => b.classList.toggle('active', b.dataset.lang === lang));
  if (elDietModalBody) {
    elDietModalBody.innerHTML = `
      <div class="diet-big-text">${escapeHtml(card.big).replace(/\n/g, '<br/>')}</div>
      <div class="diet-sub-box">${escapeHtml(card.badge)}</div>
      <p class="diet-fr-translation">${escapeHtml(card.fr)}</p>
    `;
  }
}

function openDietModal() {
  const defaultLang = state.activeCity === 'seoul' ? 'ko' : 'zh';
  renderDietModal(defaultLang);
  if (elDietModal) elDietModal.classList.remove('hidden');
}

function updateUserLocationMarker() {
  if (!state.userLocation) {
    if (state.userMarker) {
      state.userMarker.remove();
      state.userMarker = null;
    }
    return;
  }
  if (!state.userMarker) {
    const el = document.createElement('div');
    el.className = 'user-location-marker';
    el.innerHTML = '<div class="user-location-pulse"></div><div class="user-location-dot"></div>';
    state.userMarker = new mapboxgl.Marker({ element: el, anchor: 'center' })
      .setLngLat(state.userLocation)
      .addTo(map);
  } else {
    state.userMarker.setLngLat(state.userLocation);
  }
}

function updateNearbyBanner() {
  if (!elNearbyBanner) return;
  if (!state.nearbyMode) {
    elNearbyBanner.classList.add('hidden');
    if (elLocateMe) elLocateMe.classList.remove('active');
    return;
  }
  elNearbyBanner.classList.remove('hidden');
  if (elLocateMe) elLocateMe.classList.add('active');
  if (elNearbyStatus) {
    elNearbyStatus.textContent = state.userLocationSimulated
      ? '📍 Test autour de ton hôtel (hors Chine/Corée)'
      : '📍 GPS en direct · Trié du plus proche au plus loin';
  }
  elNearbyChips.forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.cat === state.activeCategory)
  );
}

function applyNearbyLocation(coords, isSimulated, fly = true) {
  state.nearbyMode = true;
  state.userLocation = coords;
  state.userLocationSimulated = isSimulated;
  state.activeDay = 'all';
  renderDayFilters();
  updateUserLocationMarker();
  updateNearbyBanner();
  syncVisibleMarkers();
  renderList();

  if (fly) {
    map.flyTo({
      center: coords,
      zoom: 15.2,
      pitch: state.is3D ? 55 : 0,
      speed: 1.4,
      essential: true
    });
  }
  if (window.innerWidth <= 820) {
    elSidebar.classList.add('open');
  }
}

function stopNearbyMode() {
  state.nearbyMode = false;
  if (state.geoWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(state.geoWatchId);
    state.geoWatchId = null;
  }
  updateNearbyBanner();
  syncVisibleMarkers();
  renderList();
}

function activateNearbyMode() {
  if (state.nearbyMode) {
    stopNearbyMode();
    return;
  }

  const fallbackToHotel = (reasonMsg) => {
    const hotel = getHotelPlace();
    const coords = hotel ? hotel.coords : CITY_CONFIG[state.activeCity].view.center;
    applyNearbyLocation(coords, true, true);
    showToast(reasonMsg, 4200);
  };

  if (!navigator.geolocation) {
    fallbackToHotel('📍 GPS indisponible : simulation autour de ton hôtel !');
    return;
  }

  showToast('📍 Recherche de ta position GPS...', 2000);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const gps = [pos.coords.longitude, pos.coords.latitude];
      const distSh = haversineKm(gps, CITY_CONFIG.shanghai.view.center);
      const distSl = haversineKm(gps, CITY_CONFIG.seoul.view.center);

      if (distSh <= 120) {
        if (state.activeCity !== 'shanghai') switchCity('shanghai');
        applyNearbyLocation(gps, false, true);
        showToast('📍 Position GPS détectée à Shanghai !');
      } else if (distSl <= 120) {
        if (state.activeCity !== 'seoul') switchCity('seoul');
        applyNearbyLocation(gps, false, true);
        showToast('📍 Position GPS détectée à Séoul !');
      } else {
        fallbackToHotel('📍 Tu es hors Chine/Corée : simulation autour de ton hôtel (sur place, ton vrai GPS prendra le relais !)');
        return;
      }

      if (state.geoWatchId === null) {
        state.geoWatchId = navigator.geolocation.watchPosition(
          (p) => {
            if (!state.nearbyMode || state.userLocationSimulated) return;
            state.userLocation = [p.coords.longitude, p.coords.latitude];
            updateUserLocationMarker();
            renderList();
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
        );
      }
    },
    () => {
      fallbackToHotel('📍 GPS non autorisé : simulation autour de ton hôtel pour tester !');
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
  );
}

if (elLocateMe) elLocateMe.addEventListener('click', activateNearbyMode);
if (elNearbyClose) elNearbyClose.addEventListener('click', stopNearbyMode);
elNearbyChips.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeCategory = btn.dataset.cat;
    renderCategoryFilters();
    updateNearbyBanner();
    syncVisibleMarkers();
    renderList();
  });
});

if (elDietBtn) elDietBtn.addEventListener('click', openDietModal);
if (elDietModalClose) {
  elDietModalClose.addEventListener('click', () => elDietModal.classList.add('hidden'));
}
if (elDietModal) {
  elDietModal.addEventListener('click', (e) => {
    if (e.target === elDietModal) elDietModal.classList.add('hidden');
  });
}
elDietLangBtns.forEach((btn) => {
  btn.addEventListener('click', () => renderDietModal(btn.dataset.lang));
});

// Register PWA Service Worker for offline metro + 288 places access
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Boot
renderDayFilters();
loadAllData().then(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get('nearby') === '1') {
    activateNearbyMode();
  }
});
