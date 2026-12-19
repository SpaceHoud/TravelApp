/* ==========================================================================
   Shanghai & Seoul 3D Interactive Travel Map (Zero-Token PWA)
   MapLibre GL JS 4 + OpenFreeMap Liberty 3D + Metro Network + OSRM Routing
   ========================================================================== */

// ==========================================================================
// Live Daily Exchange Rates (EUR -> CNY & KRW, cached 12h in localStorage)
// ==========================================================================

const FX_STORAGE_KEY = 'travelapp_fx_eur_v1';
const fxRates = {
  CNY: 7.17,
  KRW: 1439,
  updatedAt: 0,
  live: false
};

function loadCachedFxRates() {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.CNY > 1 && parsed.KRW > 100) {
      fxRates.CNY = Number(parsed.CNY);
      fxRates.KRW = Number(parsed.KRW);
      fxRates.updatedAt = Number(parsed.updatedAt || 0);
      fxRates.live = true;
    }
  } catch {}
}

function updateFxFooterLabel() {
  const el = document.getElementById('fx-rate-footer');
  if (!el) return;
  const cny = fxRates.CNY.toFixed(2).replace('.', ',');
  const krw = Math.round(fxRates.KRW).toLocaleString('fr-FR');
  el.textContent = `1 € = ${cny} ¥ · ${krw} ₩${fxRates.live ? ' (taux du jour)' : ''}`;
}

async function refreshLiveFxRates() {
  loadCachedFxRates();
  updateFxFooterLabel();
  const twelveHours = 12 * 3600 * 1000;
  if (fxRates.updatedAt && Date.now() - fxRates.updatedAt < twelveHours) {
    return;
  }
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/EUR');
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.rates && data.rates.CNY && data.rates.KRW) {
      fxRates.CNY = Number(data.rates.CNY);
      fxRates.KRW = Number(data.rates.KRW);
      fxRates.updatedAt = Date.now();
      fxRates.live = true;
      try {
        localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(fxRates));
      } catch {}
      updateFxFooterLabel();
      if (state.places && state.places.length) {
        renderList();
        if (state.selectedPlaceId) {
          const sel = state.places.find((p) => p.id === state.selectedPlaceId);
          if (sel && !elDetailCard.classList.contains('hidden')) showDetailCard(sel);
        }
      }
    }
  } catch {}
}

function formatEurVal(eur) {
  if (!Number.isFinite(eur) || eur <= 0) return '0 €';
  if (eur < 1) return `${(Math.round(eur * 20) / 20).toFixed(2).replace('.', ',')} €`;
  if (eur < 10) return `${(Math.round(eur * 10) / 10).toFixed(1).replace('.', ',')} €`;
  return `${Math.round(eur)} €`;
}

function formatEurRange(minLocal, maxLocal, currency) {
  const rate = currency === 'KRW' ? fxRates.KRW : fxRates.CNY;
  const eMin = minLocal / rate;
  if (maxLocal !== null && maxLocal !== undefined && maxLocal !== minLocal) {
    const eMax = maxLocal / rate;
    return `~${formatEurVal(eMin).replace(' €', '')}-${formatEurVal(eMax)}`;
  }
  return `~${formatEurVal(eMin)}`;
}

function enrichPriceWithLiveEur(rawPrice) {
  if (!rawPrice) return '';
  // Remove previously hardcoded static (~X €) or (~X-Y €) parentheses while keeping other notes like (patins inclus)
  let clean = String(rawPrice)
    .replace(/\s*\(\s*~?\d[\d\s,.]*(?:\s*(?:-|à)\s*\d[\d\s,.]*)?\s*€[^)]*\)/gi, (match) => {
      // Preserve non-price text after a comma inside the same parenthesis (e.g. "(~0,65 €, patins inclus)" -> " (patins inclus)")
      const commaIdx = match.indexOf(',');
      if (commaIdx !== -1) {
        const rest = match.slice(commaIdx + 1).replace(/\)\s*$/, '').trim();
        if (rest && !/^\d/.test(rest)) return ` (${rest})`;
      }
      return '';
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Replace every Yuan or Won amount/range with the amount + live EUR equivalent
  clean = clean.replace(
    /(~?\s*)(\d[\d\s]*)(?:\s*(?:-|à)\s*(\d[\d\s]*))?\s*(¥|₩)(\/pers|\/heure|\/séance|\/session)?/g,
    (full, tilde, n1, n2, sym, unit) => {
      const v1 = Number(n1.replace(/\s+/g, ''));
      const v2 = n2 ? Number(n2.replace(/\s+/g, '')) : null;
      if (!v1) return full;
      const cur = sym === '₩' ? 'KRW' : 'CNY';
      const eurTxt = formatEurRange(v1, v2, cur);
      return `${tilde}${n1.trim()}${n2 ? `-${n2.trim()}` : ''} ${sym}${unit || ''} (${eurTxt})`;
    }
  );
  return clean;
}

function getShortEurPrice(rawPrice) {
  if (!rawPrice) return '';
  if (/gratuit/i.test(rawPrice)) return 'Gratuit';
  if (/réservé/i.test(rawPrice)) return 'Réservé';
  const m = String(rawPrice).match(/(\d[\d\s]*)(?:\s*(?:-|à)\s*(\d[\d\s]*))?\s*(¥|₩)/);
  if (m) {
    const n1Clean = m[1].trim();
    const n2Clean = m[2] ? m[2].trim() : '';
    const v1 = Number(n1Clean.replace(/\s+/g, ''));
    const v2 = n2Clean ? Number(n2Clean.replace(/\s+/g, '')) : null;
    if (v1 > 0) {
      const localTxt = `${n1Clean}${n2Clean ? `-${n2Clean}` : ''} ${m[3]}`;
      const eurTxt = formatEurRange(v1, v2, m[3] === '₩' ? 'KRW' : 'CNY');
      return `${localTxt} (${eurTxt})`;
    }
  }
  const mEur = String(rawPrice).match(/(~?\d+(?:[,.]\d+)?(?:\s*-\s*\d+(?:[,.]\d+)?)?\s*€)/);
  if (mEur) return mEur[1];
  return rawPrice.split('(')[0].split('·')[0].trim();
}

const CITY_CONFIG = {
  shanghai: {
    id: 'shanghai',
    title: 'TravelApp',
    country: 'Shanghai',
    view: { center: [121.494, 31.228], zoom: 13.4, pitch: 62, bearing: -24 },
    get metroFare() {
      return `~3-7 ¥ (${formatEurRange(3, 7, 'CNY')})`;
    },
    taxiLabel: 'Didi',
    taxiEstimate: (km) => {
      const min = Math.max(16, Math.round(14 + Math.max(0, km - 3) * 2.5));
      const max = Math.round(min * 1.3);
      return `Didi ~${min}-${max} ¥ (${formatEurRange(min, max, 'CNY')})`;
    }
  },
  seoul: {
    id: 'seoul',
    title: 'TravelApp',
    country: 'Seoul',
    view: { center: [127.008, 37.535], zoom: 12.6, pitch: 58, bearing: -14 },
    get metroFare() {
      return `~1 400-2 000 ₩ (${formatEurRange(1400, 2000, 'KRW')})`;
    },
    taxiLabel: 'Uber / Kakao T',
    taxiEstimate: (km) => {
      const min = Math.max(4800, Math.round((4800 + Math.max(0, km - 1.6) * 1050) / 500) * 500);
      const max = Math.round((min * 1.25) / 500) * 500;
      return `Taxi ~${min.toLocaleString('fr-FR')}-${max.toLocaleString('fr-FR')} ₩ (${formatEurRange(min, max, 'KRW')})`;
    }
  },
  paris: {
    id: 'paris',
    title: 'TravelApp',
    country: 'Paris',
    view: { center: [2.3488, 48.8566], zoom: 12.6, pitch: 56, bearing: -10 },
    get metroFare() {
      return '2,50 € (Ticket Métro / RER)';
    },
    taxiLabel: 'Uber / Taxi',
    taxiEstimate: (km) => {
      const min = Math.max(8, Math.round(6 + km * 1.9));
      const max = Math.round(min * 1.3);
      return `Uber ~${min}-${max} €`;
    }
  }
};

const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const CAT_ICONS = {
  all: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/></svg>',
  mustdo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>',
  activities: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
  hotel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v8"/><path d="M3 14h18"/><path d="M7 10V7h4v3"/></svg>',
  airport: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/></svg>',
  halal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7"/></svg>',
  food: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11h16a1 1 0 0 1 1 1v.5c0 4-3.5 7.5-9 7.5s-9-3.5-9-7.5V12a1 1 0 0 1 1-1z"/><path d="M8 7l2-3"/><path d="M14 7l2-3"/></svg>',
  cafe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 8h1a4 4 0 1 1 0 8h-1"/><path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z"/><line x1="6" y1="2" x2="6" y2="4"/><line x1="10" y1="2" x2="10" y2="4"/><line x1="14" y1="2" x2="14" y2="4"/></svg>',
  christmas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/><line x1="19.07" y1="4.93" x2="4.93" y2="19.07"/></svg>',
  sight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>',
  mosque: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg>',
  park: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"/><path d="M13 5v2"/><path d="M13 17v2"/><path d="M13 11v2"/></svg>',
  shopping: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>',
  spa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z"/></svg>',
  daytrip: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="14" rx="2"/><line x1="4" y1="11" x2="20" y2="11"/><circle cx="8.5" cy="14.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="14.5" r="1" fill="currentColor" stroke="none"/><path d="M8 21l2-4"/><path d="M16 21l-2-4"/></svg>'
};

const ACTIVITY_CATEGORIES = new Set(['sight', 'park', 'christmas', 'spa', 'daytrip']);

const CATEGORIES = {
  all: { label: 'Tous', color: '#0071e3' },
  mustdo: { label: 'À faire', color: '#e11d48' },
  activities: { label: 'Activités', color: '#5856d6' },
  hotel: { label: 'Hôtel', color: '#1d1d1f' },
  airport: { label: 'Aéroport', color: '#0071e3' },
  halal: { label: 'Restos Halal', color: '#248a3d' },
  food: { label: 'Restos & Bars', color: '#d97706' },
  cafe: { label: 'Cafés & Thé', color: '#8d5b34' },
  shopping: { label: 'Shopping', color: '#d6336c' },
  sight: { label: 'Visites', color: '#0f766e' },
  park: { label: 'Parcs & Musées', color: '#be185d' },
  christmas: { label: 'Noël & Hiver', color: '#dc2626' },
  spa: { label: 'Spas', color: '#7c3aed' },
  mosque: { label: 'Mosquées', color: '#15803d' },
  daytrip: { label: 'Excursions', color: '#0e7490' }
};

function getCatIconSvg(catKey) {
  return CAT_ICONS[catKey] || CAT_ICONS.sight;
}

const ALWAYS_SHOW_LABEL_CATEGORIES = new Set(['hotel', 'airport', 'daytrip']);

const state = {
  places: [],
  zones: [],
  showZones: false,
  activeZoneId: null,
  hoveredZoneId: null,
  activeCity: 'shanghai', // 'shanghai' | 'seoul' | 'paris'
  metros: { shanghai: null, seoul: null, paris: null },
  metro: null, // active city metro graph
  showMetro: true,
  activeCategory: 'all',
  activeShopStyle: 'all', // 'all' | 'top' | 'basics' | 'creators' | 'brands' | 'deals'
  nearbyMode: false,
  walkMode: false,
  openOnly: false,
  userHeading: null,
  nearbyTravelMode: 'walking', // 'walking' | 'metro' | 'driving'
  maxDistanceKm: 0, // 0 = no limit
  nearbyMetroCache: new Map(), // placeId -> minutes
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
const elCountParis = document.getElementById('count-paris');
const elSidebar = document.getElementById('sidebar');
const elMobileToggle = document.getElementById('mobile-toggle');
const elMobileNearby = document.getElementById('mobile-nearby');
const elSidebarLocateBtn = document.getElementById('sidebar-locate-btn');
const elCloseSidebar = document.getElementById('close-sidebar');
const elMobileCount = document.getElementById('mobile-count');
const elSearch = document.getElementById('search-input');
const elNearbyBanner = document.getElementById('nearby-banner');
const elNearbyStatus = document.getElementById('nearby-status');
const elNearbyClose = document.getElementById('nearby-close');
const elOpenOnlyBtn = document.getElementById('open-only-btn');
const elNearbyChips = Array.from(document.querySelectorAll('.nearby-chip'));
const elNearbyModeBtns = Array.from(document.querySelectorAll('.nearby-mode-btn'));
const elNearbyTaxiLabel = document.getElementById('nearby-taxi-label');
const elRadiusBtns = Array.from(document.querySelectorAll('.radius-btn'));
const elLocateMe = document.getElementById('locate-me');
const elWalk3DBtn = document.getElementById('walk-3d-btn');
const elWalkHud = document.getElementById('walk-hud');
const elWalkHudTitle = document.getElementById('walk-hud-title');
const elWalkHudStrip = document.getElementById('walk-hud-strip');
const elWalkHudExit = document.getElementById('walk-hud-exit');
const elCatFilters = document.getElementById('category-filters');
const elShopSubfilters = document.getElementById('shop-subfilters');
const elShopSubBtns = Array.from(document.querySelectorAll('.shop-sub-btn'));
const elPlacesList = document.getElementById('places-list');
const elResultsCount = document.getElementById('results-count');
const elFitAll = document.getElementById('fit-all-btn');
const elToggleZones = document.getElementById('toggle-zones');
const elZoneLegend = document.getElementById('zone-legend');
const elZoneCard = document.getElementById('zone-card');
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

const isMobileViewport = window.innerWidth <= 820;

// Initialize MapLibre GL JS (OpenFreeMap Liberty 3D, 100% free, zero token, iOS-safe)
const map = new maplibregl.Map({
  container: 'map',
  style: MAP_STYLE_URL,
  center: CITY_CONFIG.shanghai.view.center,
  zoom: CITY_CONFIG.shanghai.view.zoom,
  pitch: CITY_CONFIG.shanghai.view.pitch,
  bearing: CITY_CONFIG.shanghai.view.bearing,
  maxPitch: 75,
  antialias: !isMobileViewport
});

map.on('load', () => {
  map.resize();
  setTimeout(() => map.resize(), 400);
});

map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
map.addControl(new maplibregl.ScaleControl({ maxWidth: 120, unit: 'metric' }), 'bottom-left');

function syncZoomLabels() {
  elMap.classList.toggle('zoom-labels', state.walkMode || map.getZoom() >= 14.3);
}

map.on('zoom', syncZoomLabels);

function enhance3DBuildings() {
  try {
    if (map.getLayer('building-3d')) {
      map.setLayerZoomRange('building-3d', 12, 24);
    }
  } catch {}
}

map.on('style.load', () => {
  enhance3DBuildings();
  ensureZoneLayers();
  ensureMetroLayers();
  ensureRouteLayers();
  syncZoneVisibility();
  syncMetroVisibility();
  syncRouteLayerData();
  syncZoomLabels();
});

// ==========================================================================
// Interactive Neighborhood & Walking-Street Overlays (Red = Visits, Purple = Shopping/Cafes)
// ==========================================================================

function getCityZones() {
  return state.zones.filter((z) => z.city === state.activeCity);
}

function getZoneGeoJSON() {
  const zones = getCityZones();
  const polyFeatures = zones.map((z) => {
    const isHighlighted = z.id === state.hoveredZoneId || z.id === state.activeZoneId;
    return {
      type: 'Feature',
      properties: {
        id: z.id,
        name: z.name,
        kind: z.kind,
        color: z.color,
        highlighted: isHighlighted ? 1 : 0
      },
      geometry: {
        type: 'Polygon',
        coordinates: [z.polygon]
      }
    };
  });

  const labelFeatures = zones.map((z) => {
    const pts = z.polygon.slice(0, -1);
    const lng = pts.reduce((s, c) => s + c[0], 0) / pts.length;
    const lat = pts.reduce((s, c) => s + c[1], 0) / pts.length;
    return {
      type: 'Feature',
      properties: {
        id: z.id,
        name: z.name,
        color: z.color
      },
      geometry: {
        type: 'Point',
        coordinates: [lng, lat]
      }
    };
  });

  return {
    polygons: { type: 'FeatureCollection', features: polyFeatures },
    labels: { type: 'FeatureCollection', features: labelFeatures }
  };
}

function pointInZone(coords, zone) {
  if (!zone || !zone.polygon) return false;
  const [x, y] = coords;
  // Slightly padded bounding box check for clean neighborhood matching (~250m tolerance)
  const lons = zone.polygon.map((c) => c[0]);
  const lats = zone.polygon.map((c) => c[1]);
  const pad = 0.0025;
  return (
    x >= Math.min(...lons) - pad &&
    x <= Math.max(...lons) + pad &&
    y >= Math.min(...lats) - pad &&
    y <= Math.max(...lats) + pad
  );
}

function countPlacesInZone(zone) {
  return getCityPlaces().filter((p) => pointInZone(p.coords, zone)).length;
}

function renderZoneCard(zone, isPinned) {
  if (!elZoneCard) return;
  if (!zone) {
    elZoneCard.classList.add('hidden');
    elZoneCard.innerHTML = '';
    return;
  }
  const count = countPlacesInZone(zone);
  const isFilteredHere = state.activeZoneId === zone.id;
  elZoneCard.classList.remove('hidden');
  elZoneCard.innerHTML = `
    <div class="zone-card-head">
      <div>
        <div class="zone-card-kicker" style="color:${zone.color}">
          <span class="legend-swatch" style="background:${zone.color}"></span>
          <span>${escapeHtml(zone.kindLabel)}</span>
        </div>
        <div class="zone-card-title">${escapeHtml(zone.name)}</div>
      </div>
      ${isPinned ? `<button id="zone-card-close" class="icon-btn" aria-label="Fermer">✕</button>` : ''}
    </div>
    <p class="zone-card-summary">${escapeHtml(zone.summary)}</p>
    <div class="zone-card-highlights"><strong>À ne pas manquer :</strong> ${escapeHtml(zone.highlights)}</div>
    <div class="zone-card-actions">
      <button id="zone-filter-btn" class="zone-card-btn">${isFilteredHere ? 'Afficher toute la ville' : `Voir les ${count} lieux de cette zone`}</button>
      ${isFilteredHere ? '' : `<button id="zone-zoom-btn" class="zone-card-btn secondary">Zoomer</button>`}
    </div>
  `;

  const closeBtn = document.getElementById('zone-card-close');
  if (closeBtn) {
    closeBtn.addEventListener('click', () => {
      state.activeZoneId = null;
      state.hoveredZoneId = null;
      refreshZoneLayers();
      renderZoneCard(null, false);
      syncVisibleMarkers();
      renderList();
    });
  }

  const filterBtn = document.getElementById('zone-filter-btn');
  if (filterBtn) {
    filterBtn.addEventListener('click', () => {
      if (state.activeZoneId === zone.id) {
        state.activeZoneId = null;
        renderZoneCard(null, false);
      } else {
        state.activeZoneId = zone.id;
        state.activeCategory = 'all';
        renderCategoryFilters();
        updateNearbyBanner();
        renderZoneCard(zone, true);
        zoomToZone(zone);
        if (window.innerWidth <= 820) {
          elSidebar.classList.add('open');
        }
      }
      refreshZoneLayers();
      syncVisibleMarkers();
      renderList();
    });
  }

  const zoomBtn = document.getElementById('zone-zoom-btn');
  if (zoomBtn) {
    zoomBtn.addEventListener('click', () => zoomToZone(zone));
  }
}

function zoomToZone(zone) {
  const bounds = new maplibregl.LngLatBounds();
  zone.polygon.forEach((c) => bounds.extend(c));
  map.fitBounds(bounds, {
    padding: {
      top: 70,
      bottom: 70,
      left: window.innerWidth > 820 ? 420 : 30,
      right: 60
    },
    maxZoom: 15.2,
    pitch: state.is3D ? 50 : 0,
    duration: 900
  });
}

function refreshZoneLayers() {
  const geo = getZoneGeoJSON();
  const polySrc = map.getSource('zones-poly-src');
  const lblSrc = map.getSource('zones-label-src');
  if (polySrc) polySrc.setData(geo.polygons);
  if (lblSrc) lblSrc.setData(geo.labels);
}

let zoneEventsBound = false;
function ensureZoneLayers() {
  const geo = getZoneGeoJSON();

  if (!map.getSource('zones-poly-src')) {
    map.addSource('zones-poly-src', { type: 'geojson', data: geo.polygons });
  } else {
    map.getSource('zones-poly-src').setData(geo.polygons);
  }

  if (!map.getSource('zones-label-src')) {
    map.addSource('zones-label-src', { type: 'geojson', data: geo.labels });
  } else {
    map.getSource('zones-label-src').setData(geo.labels);
  }

  if (!map.getLayer('zones-fill')) {
    map.addLayer({
      id: 'zones-fill',
      type: 'fill',
      source: 'zones-poly-src',
      paint: {
        'fill-color': ['get', 'color'],
        'fill-opacity': ['case', ['==', ['get', 'highlighted'], 1], 0.38, 0.22]
      }
    });
  }

  if (!map.getLayer('zones-outline')) {
    map.addLayer({
      id: 'zones-outline',
      type: 'line',
      source: 'zones-poly-src',
      paint: {
        'line-color': ['get', 'color'],
        'line-width': ['case', ['==', ['get', 'highlighted'], 1], 3.2, 2.2],
        'line-opacity': ['case', ['==', ['get', 'highlighted'], 1], 1, 0.82]
      }
    });
  }

  if (!map.getLayer('zones-label')) {
    map.addLayer({
      id: 'zones-label',
      type: 'symbol',
      source: 'zones-label-src',
      minzoom: 9.5,
      maxzoom: 17,
      layout: {
        'text-field': ['get', 'name'],
        'text-size': 11.5,
        'text-max-width': 12,
        'text-allow-overlap': true
      },
      paint: {
        'text-color': ['get', 'color'],
        'text-halo-color': 'rgba(255,255,255,0.96)',
        'text-halo-width': 2
      }
    });
  }

  if (!zoneEventsBound) {
    zoneEventsBound = true;
    map.on('mousemove', 'zones-fill', (e) => {
      if (state.measureMode || !state.showZones) return;
      const feat = e.features && e.features[0];
      if (!feat) return;
      map.getCanvas().style.cursor = 'pointer';
      const zid = feat.properties.id;
      if (state.hoveredZoneId !== zid) {
        state.hoveredZoneId = zid;
        refreshZoneLayers();
        if (!state.activeZoneId) {
          const z = getCityZones().find((item) => item.id === zid);
          renderZoneCard(z, false);
        }
      }
    });

    map.on('mouseleave', 'zones-fill', () => {
      map.getCanvas().style.cursor = '';
      if (state.hoveredZoneId !== null) {
        state.hoveredZoneId = null;
        refreshZoneLayers();
        if (!state.activeZoneId) {
          renderZoneCard(null, false);
        }
      }
    });

    map.on('click', 'zones-fill', (e) => {
      if (state.measureMode || !state.showZones) return;
      const feat = e.features && e.features[0];
      if (!feat) return;
      const z = getCityZones().find((item) => item.id === feat.properties.id);
      if (!z) return;
      state.hoveredZoneId = z.id;
      refreshZoneLayers();
      renderZoneCard(z, true);
    });
  }
}

function syncZoneVisibility() {
  const vis = state.showZones ? 'visible' : 'none';
  ['zones-fill', 'zones-outline', 'zones-label'].forEach((id) => {
    if (map.getLayer(id)) {
      map.setLayoutProperty(id, 'visibility', vis);
    }
  });
  if (elZoneLegend) elZoneLegend.classList.toggle('hidden', !state.showZones);
  if (!state.showZones) {
    state.activeZoneId = null;
    state.hoveredZoneId = null;
    renderZoneCard(null, false);
  }
}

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
      // layer ordering handled by MapLibre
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
      // layer ordering handled by MapLibre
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
      // layer ordering handled by MapLibre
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
      state.stationPopup = new maplibregl.Popup({ offset: 10 })
        .setLngLat(coords)
        .setHTML(
          `<div style="font-weight:700;font-size:13px;">${escapeHtml(props.name)}</div>
           <div style="font-size:11.5px;color:#6e6e73;margin:2px 0 6px;">${escapeHtml(props.cn)}</div>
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
      // layer ordering handled by MapLibre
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
      // layer ordering handled by MapLibre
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
      // layer ordering handled by MapLibre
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
      // layer ordering handled by MapLibre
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

// Fetch real street/walking route via free OSRM API with instant haversine fallback
async function fetchOSRMRoute(profile, placeA, placeB) {
  const cacheKey = `${profile}:${placeA.id}:${placeB.id}`;
  if (state.routeCache.has(cacheKey)) {
    return state.routeCache.get(cacheKey);
  }

  const osrmProfile = profile === 'walking' ? 'foot' : 'driving';
  const [lng1, lat1] = placeA.coords;
  const [lng2, lat2] = placeB.coords;
  const url = `https://router.project-osrm.org/route/v1/${osrmProfile}/${lng1},${lat1};${lng2},${lat2}?overview=full&geometries=geojson`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);
    const data = await res.json();
    if (!data.routes || !data.routes.length) throw new Error('No route found');
    const route = data.routes[0];
    const km = route.distance / 1000;
    const minutes = profile === 'walking'
      ? Math.max(1, Math.round(route.duration / 60))
      : Math.max(4, Math.round((route.duration / 60) * 1.15 + 3));
    const result = {
      live: true,
      provider: 'OSRM',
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
    const [placesRes, zonesRes, metroShRes, metroSlRes] = await Promise.all([
      fetch('./data/places.json', { cache: 'no-store' }),
      fetch('./data/zones.json', { cache: 'no-store' }),
      fetch('./data/metro.json', { cache: 'no-store' }),
      fetch('./data/metro_seoul.json', { cache: 'no-store' })
    ]);
    if (!placesRes.ok) throw new Error(`places.json HTTP ${placesRes.status}`);
    const placesData = await placesRes.json();
    state.places = Array.isArray(placesData.places) ? placesData.places : [];

    if (zonesRes.ok) {
      const zonesData = await zonesRes.json();
      state.zones = Array.isArray(zonesData.zones) ? zonesData.zones : [];
    }

    if (metroShRes.ok) {
      state.metros.shanghai = buildMetroGraph(await metroShRes.json());
    }
    if (metroSlRes.ok) {
      state.metros.seoul = buildMetroGraph(await metroSlRes.json());
    }
    state.metro = state.metros[state.activeCity];

    if (map.isStyleLoaded()) {
      ensureZoneLayers();
      ensureMetroLayers();
      syncZoneVisibility();
      syncMetroVisibility();
    } else {
      map.once('load', () => {
        ensureZoneLayers();
        ensureMetroLayers();
        syncZoneVisibility();
        syncMetroVisibility();
      });
    }

    updateCityCounts();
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
  if (elCountParis) {
    elCountParis.textContent = state.places.filter((p) => p.city === 'paris').length;
  }
}

function switchCity(cityId) {
  if (!CITY_CONFIG[cityId] || state.activeCity === cityId) return;
  state.activeCity = cityId;
  state.activeCategory = 'all';
  state.activeShopStyle = 'all';
  syncShopSubfilters();
  state.activeZoneId = null;
  state.hoveredZoneId = null;
  renderZoneCard(null, false);
  state.searchQuery = '';
  state.selectedPlaceId = null;
  state.metro = state.metros[cityId];

  if (state.nearbyMode && state.userLocationSimulated) {
    const newHotel = getCityPlaces().find((p) => p.category === 'hotel');
    if (newHotel) {
      state.userLocation = newHotel.coords;
      state.nearbyMetroCache.clear();
      updateUserLocationMarker();
      updateNearbyBanner();
      if (state.walkMode) renderWalkHud();
    }
  }

  if (elSearch) elSearch.value = '';
  if (elCityTitle) elCityTitle.textContent = CITY_CONFIG[cityId].title;
  if (typeof aiState !== 'undefined') {
    if (aiState.open) {
      loadAiHistoryForCity();
    } else if (elAiMessages) {
      elAiMessages.innerHTML = '';
    }
  }
  elCityTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.city === cityId));
  elDetailCard.classList.add('hidden');
  if (state.measureMode) setMeasureMode(false);
  if (state.stationPopup) state.stationPopup.remove();

  if (map.isStyleLoaded()) {
    ensureZoneLayers();
    ensureMetroLayers();
    syncZoneVisibility();
    syncMetroVisibility();
  }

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

function matchesCategoryFilter(place, catKey) {
  if (catKey === 'all') return true;
  if (catKey === 'mustdo') return Boolean(place.mustDo);
  if (catKey === 'activities') return ACTIVITY_CATEGORIES.has(place.category);
  return place.category === catKey;
}

function getNearbyMetroMinutes(place) {
  if (!state.userLocation) return 999;
  if (state.nearbyMetroCache.has(place.id)) {
    return state.nearbyMetroCache.get(place.id);
  }
  const km = haversineKm(state.userLocation, place.coords);
  if (km < 0.75) {
    const walkMin = Math.max(1, Math.round((km * 1.25 / 4.5) * 60));
    state.nearbyMetroCache.set(place.id, walkMin);
    return walkMin;
  }
  const res = computeMetroRoute({ id: 'user-gps', coords: state.userLocation }, place);
  const mins = res && res.totalMin ? res.totalMin : Math.max(8, Math.round((km * 1.28 / 22) * 60 + 8));
  state.nearbyMetroCache.set(place.id, mins);
  return mins;
}

function getNearbySortScore(place) {
  if (!state.userLocation) return 0;
  const km = haversineKm(state.userLocation, place.coords);
  if (state.nearbyTravelMode === 'metro') {
    return getNearbyMetroMinutes(place);
  }
  return km;
}

function getCityLocalMinutes(cityId) {
  const tz = cityId === 'paris' ? 'Europe/Paris' : cityId === 'seoul' ? 'Asia/Seoul' : 'Asia/Shanghai';
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(new Date());
    const h = Number(parts.find((p) => p.type === 'hour').value) % 24;
    const m = Number(parts.find((p) => p.type === 'minute').value);
    return h * 60 + m;
  } catch {
    const now = new Date();
    const offset = cityId === 'paris' ? 1 : cityId === 'seoul' ? 9 : 8;
    const utcMin = now.getUTCHours() * 60 + now.getUTCMinutes();
    return (utcMin + offset * 60) % 1440;
  }
}

function getPlaceOpenStatus(place) {
  const hrs = String(place.hours || '').trim();
  if (!hrs) return null;
  if (/24h|accès libre/i.test(hrs)) {
    return { open: true, label: 'Ouvert' };
  }
  const nowMin = getCityLocalMinutes(place.city || 'shanghai');
  const ranges = [...hrs.matchAll(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/g)];
  if (!ranges.length) return null;

  for (const m of ranges) {
    const start = Number(m[1]) * 60 + Number(m[2]);
    let end = Number(m[3]) * 60 + Number(m[4]);
    if (end <= start) {
      // Overnight (e.g. 10:00-03:00)
      if (nowMin >= start || nowMin < end) return { open: true, label: 'Ouvert' };
    } else if (nowMin >= start && nowMin < end) {
      return { open: true, label: 'Ouvert' };
    }
  }
  return { open: false, label: 'Fermé' };
}

function getFilteredPlaces() {
  const q = state.searchQuery.trim().toLowerCase();
  const activeZone = state.activeZoneId
    ? getCityZones().find((z) => z.id === state.activeZoneId)
    : null;
  const list = getCityPlaces().filter((p) => {
    if (activeZone && !pointInZone(p.coords, activeZone)) {
      return false;
    }
    if (!matchesCategoryFilter(p, state.activeCategory)) {
      return false;
    }
    if (state.activeCategory === 'shopping' && state.activeShopStyle !== 'all') {
      if (state.activeShopStyle === 'top') {
        if (!p.topPick) return false;
      } else if (!Array.isArray(p.shopStyles) || !p.shopStyles.includes(state.activeShopStyle)) {
        return false;
      }
    }
    if (state.openOnly) {
      const st = getPlaceOpenStatus(p);
      if (st && !st.open) return false;
    }
    if (state.nearbyMode && state.userLocation && state.maxDistanceKm > 0) {
      const km = haversineKm(state.userLocation, p.coords);
      if (km > state.maxDistanceKm) return false;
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
    list.sort((a, b) => getNearbySortScore(a) - getNearbySortScore(b));
  }
  return list;
}

function formatDistanceFromUser(place) {
  if (!state.userLocation) return '';
  const km = haversineKm(state.userLocation, place.coords);
  const distStr = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;

  if (state.nearbyTravelMode === 'metro') {
    const mins = getNearbyMetroMinutes(place);
    if (km < 0.75) return `${distStr} · ${mins} min à pied`;
    return `~${mins} min métro · ${distStr}`;
  }

  if (state.nearbyTravelMode === 'driving') {
    const roadKm = km * 1.28;
    const mins = Math.max(4, Math.round((roadKm / 26) * 60 + 3));
    if (state.activeCity === 'paris') {
      const eurVal = Math.max(8, Math.round(6 + roadKm * 1.9));
      return `~${mins} min Uber · ~${eurVal} €`;
    }
    const isSeoul = state.activeCity === 'seoul';
    const label = isSeoul ? 'Taxi' : 'Didi';
    const rawVal = isSeoul
      ? Math.max(4800, Math.round((4800 + Math.max(0, roadKm - 1.6) * 1050) / 500) * 500)
      : Math.max(16, Math.round(14 + Math.max(0, roadKm - 3) * 2.5));
    const localTxt = isSeoul ? `~${rawVal.toLocaleString('fr-FR')} ₩` : `~${rawVal} ¥`;
    const eurTxt = formatEurRange(rawVal, null, isSeoul ? 'KRW' : 'CNY');
    return `~${mins} min ${label} · ${localTxt} (${eurTxt})`;
  }

  const walkMin = Math.max(1, Math.round((km * 1.25 / 4.5) * 60));
  return `${distStr} · ${walkMin} min`;
}

function renderCategoryFilters() {
  const cityPlaces = getCityPlaces();
  const counts = {};
  let activityCount = 0;
  let mustDoCount = 0;
  for (const p of cityPlaces) {
    counts[p.category] = (counts[p.category] || 0) + 1;
    if (ACTIVITY_CATEGORIES.has(p.category)) activityCount++;
    if (p.mustDo) mustDoCount++;
  }
  counts.activities = activityCount;
  counts.mustdo = mustDoCount;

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
      if (key !== 'shopping') state.activeShopStyle = 'all';
      renderCategoryFilters();
      syncShopSubfilters();
      updateNearbyBanner();
      syncVisibleMarkers();
      renderList();
    });
    elCatFilters.appendChild(btn);
  });
  syncShopSubfilters();
}

function syncShopSubfilters() {
  if (!elShopSubfilters) return;
  const show = state.activeCategory === 'shopping';
  elShopSubfilters.classList.toggle('hidden', !show);
  elShopSubBtns.forEach((b) => b.classList.toggle('active', b.dataset.shop === state.activeShopStyle));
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
    el.title = `${place.name} (${place.type || cat.label})`;
    const isAnchor = place.category === 'hotel' || place.category === 'airport';
    el.innerHTML = `
      <div class="marker-pin${isAnchor ? ' pin-anchor' : ''}" style="background:${cat.color}">${getCatIconSvg(place.category)}</div>
      <div class="marker-label">${escapeHtml(place.name)}</div>
    `;

    el.addEventListener('click', (e) => {
      e.stopPropagation();
      handlePlaceClick(place);
    });

    const marker = new maplibregl.Marker({ element: el, anchor: 'bottom' })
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
    elPlacesList.innerHTML = `<div style="padding:24px;text-align:center;color:#6e6e73;font-size:13px;">Aucun lieu trouvé.</div>`;
    return;
  }

  filtered.forEach((place) => {
    const cat = CATEGORIES[place.category] || CATEGORIES.sight;
    const typeLabel = place.type || cat.label;
    const btn = document.createElement('button');
    btn.className = `place-item ${place.id === state.selectedPlaceId ? 'selected' : ''}`;
    btn.style.setProperty('--item-color', cat.color);
    const shortPrice = getShortEurPrice(place.price);
    const openStatus = getPlaceOpenStatus(place);
    btn.innerHTML = `
      <span class="place-icon-box">${getCatIconSvg(place.category)}</span>
      <div class="place-info">
        <div class="place-title-row">
          <span class="place-name">${escapeHtml(place.name)}</span>
          ${state.nearbyMode && state.userLocation ? `<span class="place-distance-inline">${escapeHtml(formatDistanceFromUser(place))}</span>` : shortPrice ? `<span class="place-price-inline">${escapeHtml(shortPrice)}</span>` : ''}
        </div>
        ${place.localName ? `<div class="place-local">${escapeHtml(place.localName)}</div>` : ''}
        <div class="place-sub">
          ${openStatus ? `<span class="status-pill ${openStatus.open ? 'open' : 'closed'}"><span class="status-dot"></span>${openStatus.label}</span>` : ''}
          ${place.mustDo ? '<span class="mustdo-tag">À faire</span>' : ''}
          ${place.topPick && state.activeCategory === 'shopping' ? '<span class="top-tag">Top</span>' : ''}
          <span class="place-meta-type">${escapeHtml(typeLabel)}</span>
          ${place.neighborhood ? `<span class="place-meta-sep">/</span><span>${escapeHtml(place.neighborhood)}</span>` : ''}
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

  const isMobile = window.innerWidth <= 820;
  const targetZoom = place.category === 'daytrip' || place.category === 'airport' ? 12.2 : 15.6;
  const flyPadding = isMobile
    ? { top: 68, bottom: Math.round(window.innerHeight * 0.48), left: 20, right: 20 }
    : { top: 60, bottom: 40, left: 370, right: aiState && aiState.open ? 450 : 40 };

  map.flyTo({
    center: place.coords,
    zoom: targetZoom,
    padding: flyPadding,
    pitch: state.is3D ? 55 : 0,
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
  const isSeoul = place.city === 'seoul';
  const isParis = place.city === 'paris';
  const hotel = getHotelPlace();
  const isHotel = hotel && hotel.id === place.id;
  const openStatus = getPlaceOpenStatus(place);
  const amapQuery = place.localName ? place.localName.split('·')[0].trim() : place.name;
  const amapUrl = `https://uri.amap.com/search?keyword=${encodeURIComponent(amapQuery)}&city=310000&callnative=1`;
  const naverUrl = `https://map.naver.com/p/search/${encodeURIComponent(place.localName ? place.localName.split('·')[0].trim() : place.name)}`;
  const gmapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name} ${place.address || 'Paris'}`)}`;

  // Nearest metro station info
  let nearestHtml = '';
  const nearestList = findNearestStations(place.coords, 1);
  if (nearestList.length && nearestList[0].km <= 12) {
    const st = nearestList[0];
    const badges = st.lines
      .map((lid) => {
        const line = state.metro.lineMap[lid];
        return `<span class="line-badge" style="background:${line ? line.color : '#007aff'}">${escapeHtml(lid)}</span>`;
      })
      .join('');
    nearestHtml = `
      <div class="nearest-metro-box">
        <span>🚇 <strong>${escapeHtml(st.name)}</strong> (${escapeHtml(st.cn)})</span>
        ${badges}
        <span style="color:#6e6e73;">· ~${st.walkMin} min à pied</span>
      </div>
    `;
  }

  const copyText = place.localName || place.address || place.name;

  const aiBatch = aiState && aiState.returnOnDetailClose && Array.isArray(aiState.activeBatchPlaces) ? aiState.activeBatchPlaces : [];
  const aiBarHtml = aiState && aiState.returnOnDetailClose
    ? `<div class="detail-ai-bar">
        <button id="detail-back-ai-btn" class="detail-back-ai-btn">← Assistant</button>
        ${aiBatch.map((p) => `<button class="detail-ai-chip ${p.id === place.id ? 'active' : ''}" data-ai-place-id="${escapeAttr(p.id)}">${escapeHtml(p.name)}</button>`).join('')}
      </div>`
    : '';

  elDetailBody.innerHTML = `
    ${aiBarHtml}
    <div class="detail-kicker">
      <span class="detail-kicker-dot" style="background:${cat.color}"></span>
      <span>${escapeHtml(typeLabel)}${place.neighborhood ? ` / ${escapeHtml(place.neighborhood)}` : ''}</span>
    </div>
    <h2 class="detail-title">${escapeHtml(place.name)}</h2>
    ${place.localName ? `<div class="detail-local">${escapeHtml(place.localName)}</div>` : ''}
    ${place.address ? `<div class="detail-address">${escapeHtml(place.address)}</div>` : ''}
    ${
      place.hours || place.price || place.practical
        ? `<div class="detail-info-grid">
            ${place.hours ? `<div><strong>Horaires :</strong> ${escapeHtml(place.hours)}${openStatus ? ` <span class="status-pill ${openStatus.open ? 'open' : 'closed'}" style="margin-left:6px;"><span class="status-dot"></span>${openStatus.label}</span>` : ''}</div>` : ''}
            ${place.price ? `<div><strong>Prix :</strong> ${escapeHtml(enrichPriceWithLiveEur(place.price))}</div>` : ''}
            ${place.practical ? `<div><strong>Infos :</strong> ${escapeHtml(place.practical)}</div>` : ''}
          </div>`
        : ''
    }
    ${nearestHtml}
    ${place.description ? `<p class="detail-desc">${escapeHtml(place.description)}</p>` : ''}
    <div class="detail-actions">
      ${state.userLocation ? `<button id="detail-from-me-btn" class="action-btn primary">Itinéraire depuis ma position</button>` : !isHotel && hotel ? `<button id="detail-from-hotel-btn" class="action-btn primary">Itinéraire depuis l'hôtel</button>` : ''}
      ${state.userLocation && !isHotel && hotel ? `<button id="detail-from-hotel-btn" class="action-btn">Depuis l'hôtel</button>` : ''}
      <button id="detail-measure-btn" class="action-btn">Itinéraire libre</button>
      <button id="detail-copy-cn" class="action-btn">Copier l'adresse</button>
      ${
        isParis
          ? `<a class="action-btn" href="${gmapsUrl}" target="_blank" rel="noopener">Ouvrir dans Google Maps</a>`
          : isSeoul
            ? `<a class="action-btn" href="${naverUrl}" target="_blank" rel="noopener">Ouvrir dans Naver Map</a>`
            : `<a class="action-btn" href="${amapUrl}" target="_blank" rel="noopener">Ouvrir dans Amap</a>`
      }
      ${
        place.tiktokUrl
          ? `<a class="action-btn tiktok" href="${escapeAttr(place.tiktokUrl)}" target="_blank" rel="noopener">TikTok</a>`
          : ''
      }
    </div>
  `;

  elDetailCard.classList.toggle('beside-ai', Boolean(aiState && aiState.open && window.innerWidth > 820));
  elDetailCard.classList.remove('hidden');

  const btnBackAi = document.getElementById('detail-back-ai-btn');
  if (btnBackAi) {
    btnBackAi.addEventListener('click', () => {
      elDetailCard.classList.add('hidden');
      aiState.returnOnDetailClose = false;
      toggleAiPanel(true);
    });
  }
  elDetailBody.querySelectorAll('.detail-ai-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const pid = chip.getAttribute('data-ai-place-id');
      const nextPlace = getCityPlaces().find((x) => x.id === pid);
      if (nextPlace) selectPlace(nextPlace);
    });
  });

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
        <div style="color:#6e6e73;"><strong>Arrivée :</strong> sélectionnez une destination sur la carte ou dans la liste.</div>
      </div>
    `;
    return;
  }

  const [a, b] = state.measurePoints;
  const isSeoulRoute = state.activeCity === 'seoul';
  const isParisRoute = state.activeCity === 'paris';
  const amapMode = state.routeMode === 'walking' ? 'walk' : state.routeMode === 'driving' ? 'car' : 'bus';
  const externalMapLabel = isParisRoute ? 'Ouvrir dans Google Maps ↗' : isSeoulRoute ? 'Ouvrir dans Naver Map ↗' : 'Ouvrir dans Amap ↗';
  const aGcj = !isParisRoute && !isSeoulRoute ? wgs84ToGcj02(a.coords[0], a.coords[1]) : a.coords;
  const bGcj = !isParisRoute && !isSeoulRoute ? wgs84ToGcj02(b.coords[0], b.coords[1]) : b.coords;
  const aAmapName = a.localName ? a.localName.split('·')[0].trim() : a.name;
  const bAmapName = b.localName ? b.localName.split('·')[0].trim() : b.name;
  const externalMapUrl = isParisRoute
    ? `https://www.google.com/maps/dir/?api=1&origin=${a.coords[1]},${a.coords[0]}&destination=${b.coords[1]},${b.coords[0]}&travelmode=${state.routeMode === 'walking' ? 'walking' : state.routeMode === 'driving' ? 'driving' : 'transit'}`
    : isSeoulRoute
      ? `https://map.naver.com/p/search/${encodeURIComponent(bAmapName)}`
      : `https://uri.amap.com/navigation?from=${aGcj[0].toFixed(6)},${aGcj[1].toFixed(6)},${encodeURIComponent(aAmapName)}&to=${bGcj[0].toFixed(6)},${bGcj[1].toFixed(6)},${encodeURIComponent(bAmapName)}&mode=${amapMode}&coordinate=gaode&callnative=1`;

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
        <div class="measure-note">Prenez le métro (Ligne 2 ou 10) jusqu'à <strong>Hongqiao Railway Station</strong> puis le train G (~25 à 60 min).</div>
        <div class="route-external-row">
          <a class="action-btn" href="${externalMapUrl}" target="_blank" rel="noopener">${externalMapLabel}</a>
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
          <div>Les deux lieux partagent la même station, le plus rapide est d'y aller <strong>à pied</strong>.</div>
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
              <span style="color:#6e6e73;">${escapeHtml(fromSt.name)} → ${escapeHtml(toSt.name)}</span>
              ${idx < res.legs.length - 1 ? `<br/><span style="color:#007aff;font-weight:600;">Correspondance à ${escapeHtml(toSt.name)}</span>` : ''}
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
      <a class="action-btn" href="${externalMapUrl}" target="_blank" rel="noopener">${externalMapLabel}</a>
    </div>
  `;
    return;
  }

  // Driving (Didi/Taxi) or Walking via OSRM live street routing
  elMeasureContent.innerHTML = `
    ${endpointsHtml}
    <div style="padding:12px 0;color:#6e6e73;">Calcul de l'itinéraire en cours...</div>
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
      ${route.live ? 'Tracé réel rue par rue (OpenStreetMap / OSRM).' : 'Estimation rapide (serveur de routage temporairement indisponible).'}
    </div>
    <div class="route-external-row">
      <a class="action-btn" href="${externalMapUrl}" target="_blank" rel="noopener">${externalMapLabel}</a>
    </div>
  `;
}

function fitRouteCoords(coords) {
  if (!coords || !coords.length) return;
  const bounds = new maplibregl.LngLatBounds();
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

function wgs84ToGcj02(lng, lat) {
  if (lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271) return [lng, lat];
  const PI = Math.PI;
  const a = 6378245.0;
  const ee = 0.00669342162296594323;
  const x = lng - 105.0;
  const y = lat - 35.0;
  let dLat = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  dLat += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  dLat += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  dLat += ((160.0 * Math.sin((y / 12.0) * PI) + 320.0 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  let dLng = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  dLng += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  dLng += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  dLng += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - ee * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((a * (1 - ee)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((a / sqrtMagic) * Math.cos(radLat) * PI);
  return [lng + dLng, lat + dLat];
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
  const bounds = new maplibregl.LngLatBounds();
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

if (elToggleZones) {
  elToggleZones.addEventListener('click', () => {
    state.showZones = !state.showZones;
    elToggleZones.classList.toggle('active', state.showZones);
    if (map.isStyleLoaded()) {
      ensureZoneLayers();
      refreshZoneLayers();
    }
    syncZoneVisibility();
    syncVisibleMarkers();
    renderList();
    if (state.showZones) {
      const view = CITY_CONFIG[state.activeCity].view;
      map.flyTo({
        center: view.center,
        zoom: Math.min(map.getZoom(), 12.6),
        pitch: state.is3D ? 45 : 0,
        speed: 1.4
      });
    }
  });
}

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
  if (aiState && aiState.returnOnDetailClose) {
    aiState.returnOnDetailClose = false;
    toggleAiPanel(true);
  }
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
// Live GPS ("Autour de moi") + PWA Service Worker
// ==========================================================================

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
    el.innerHTML = '<div class="user-location-cone"></div><div class="user-location-pulse"></div><div class="user-location-dot"></div>';
    state.userMarker = new maplibregl.Marker({ element: el, anchor: 'center' })
      .setLngLat(state.userLocation)
      .addTo(map);
  } else {
    state.userMarker.setLngLat(state.userLocation);
  }
  const markerEl = state.userMarker.getElement();
  const cone = markerEl.querySelector('.user-location-cone');
  if (state.userHeading !== null && !Number.isNaN(state.userHeading)) {
    markerEl.classList.add('has-heading');
    if (cone) {
      const relAngle = state.userHeading - map.getBearing();
      cone.style.transform = `rotate(${relAngle}deg)`;
    }
  } else {
    markerEl.classList.remove('has-heading');
  }
}

function renderWalkHud() {
  if (!elWalkHud || !elWalkHudStrip) return;
  if (!state.walkMode || !state.userLocation) {
    elWalkHud.classList.add('hidden');
    return;
  }
  elWalkHud.classList.remove('hidden');
  if (elWalkHudTitle) {
    elWalkHudTitle.textContent = state.userLocationSimulated
      ? 'Marche 3D · Vue rue (autour de l\'hôtel)'
      : state.userHeading !== null
        ? 'Marche 3D · Suivi GPS & boussole en direct'
        : 'Marche 3D · Suivi GPS en direct';
  }
  const nearby = getCityPlaces()
    .map((p) => ({ place: p, km: haversineKm(state.userLocation, p.coords) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, 8);

  elWalkHudStrip.innerHTML = '';
  nearby.forEach(({ place, km }) => {
    const dist = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
    const walkMin = Math.max(1, Math.round((km * 1.25 / 4.5) * 60));
    const st = getPlaceOpenStatus(place);
    const card = document.createElement('button');
    card.className = 'walk-card';
    card.innerHTML = `
      <div class="walk-card-top">
        <span>${dist} · ${walkMin} min</span>
        ${st ? `<span class="status-pill ${st.open ? 'open' : 'closed'}"><span class="status-dot"></span>${st.label}</span>` : ''}
      </div>
      <div class="walk-card-name">${escapeHtml(place.name)}</div>
      <div class="walk-card-sub">${escapeHtml(place.type || '')}</div>
    `;
    card.addEventListener('click', () => {
      selectPlace(place);
    });
    elWalkHudStrip.appendChild(card);
  });
}

let compassHandler = null;

function stopWalkMode() {
  state.walkMode = false;
  if (elWalk3DBtn) elWalk3DBtn.classList.remove('active');
  if (elWalkHud) elWalkHud.classList.add('hidden');
  if (compassHandler) {
    window.removeEventListener('deviceorientation', compassHandler, true);
    window.removeEventListener('deviceorientationabsolute', compassHandler, true);
    compassHandler = null;
  }
  syncZoomLabels();
  map.easeTo({ zoom: 14.5, pitch: state.is3D ? 55 : 0, duration: 700 });
}

function startCompassTracking() {
  if (compassHandler) return;
  let lastApplied = 0;
  compassHandler = (ev) => {
    if (!state.walkMode) return;
    let heading = null;
    if (typeof ev.webkitCompassHeading === 'number') {
      heading = ev.webkitCompassHeading;
    } else if (ev.absolute && typeof ev.alpha === 'number') {
      heading = (360 - ev.alpha) % 360;
    }
    if (heading === null || Number.isNaN(heading)) return;
    state.userHeading = heading;
    const now = Date.now();
    if (now - lastApplied > 250) {
      lastApplied = now;
      updateUserLocationMarker();
      map.easeTo({ bearing: heading, duration: 240 });
    }
  };
  window.addEventListener('deviceorientation', compassHandler, true);
  window.addEventListener('deviceorientationabsolute', compassHandler, true);
}

async function toggleWalkMode() {
  if (state.walkMode) {
    stopWalkMode();
    return;
  }

  // Request iOS Safari compass permission directly from user gesture
  if (
    typeof DeviceOrientationEvent !== 'undefined' &&
    typeof DeviceOrientationEvent.requestPermission === 'function'
  ) {
    try {
      const perm = await DeviceOrientationEvent.requestPermission();
      if (perm === 'granted') startCompassTracking();
    } catch {}
  } else {
    startCompassTracking();
  }

  state.walkMode = true;
  state.is3D = true;
  if (typeof toggleAiPanel === 'function' && aiState.open) toggleAiPanel(false);
  if (state.measureMode) setMeasureMode(false);
  if (elToggle3D) elToggle3D.classList.add('active');
  if (elWalk3DBtn) elWalk3DBtn.classList.add('active');
  elSidebar.classList.remove('open');
  elDetailCard.classList.add('hidden');

  const enterStreetView = (coords, isSim) => {
    state.nearbyMode = true;
    state.userLocation = coords;
    state.userLocationSimulated = isSim;
    state.nearbyMetroCache.clear();
    updateUserLocationMarker();
    updateNearbyBanner();
    syncVisibleMarkers();
    syncZoomLabels();
    renderList();
    renderWalkHud();
    map.flyTo({
      center: coords,
      zoom: 17.5,
      pitch: 72,
      bearing: state.userHeading !== null ? state.userHeading : -18,
      speed: 1.5,
      essential: true
    });
  };

  if (state.userLocation) {
    enterStreetView(state.userLocation, state.userLocationSimulated);
    return;
  }

  const fallback = () => {
    const hotel = getHotelPlace();
    const coords = hotel ? hotel.coords : CITY_CONFIG[state.activeCity].view.center;
    enterStreetView(coords, true);
    showToast('Vue rue 3D activée autour de votre hôtel (sur place, elle suit votre GPS en marchant).', 4200);
  };

  if (!navigator.geolocation) {
    fallback();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const gps = [pos.coords.longitude, pos.coords.latitude];
      const distSh = haversineKm(gps, CITY_CONFIG.shanghai.view.center);
      const distSl = haversineKm(gps, CITY_CONFIG.seoul.view.center);
      const distPa = haversineKm(gps, CITY_CONFIG.paris.view.center);
      if (distSh <= 120) {
        if (state.activeCity !== 'shanghai') switchCity('shanghai');
        enterStreetView(gps, false);
      } else if (distSl <= 120) {
        if (state.activeCity !== 'seoul') switchCity('seoul');
        enterStreetView(gps, false);
      } else if (distPa <= 120) {
        if (state.activeCity !== 'paris') switchCity('paris');
        enterStreetView(gps, false);
      } else {
        fallback();
        return;
      }
      if (state.geoWatchId === null) {
        state.geoWatchId = navigator.geolocation.watchPosition(
          (p) => {
            if (!state.nearbyMode && !state.walkMode) return;
            if (state.userLocationSimulated) return;
            state.userLocation = [p.coords.longitude, p.coords.latitude];
            if (typeof p.coords.heading === 'number' && !Number.isNaN(p.coords.heading)) {
              state.userHeading = p.coords.heading;
            }
            state.nearbyMetroCache.clear();
            updateUserLocationMarker();
            if (state.walkMode) {
              map.easeTo({
                center: state.userLocation,
                bearing: state.userHeading !== null ? state.userHeading : map.getBearing(),
                duration: 450
              });
              renderWalkHud();
            }
            renderList();
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
        );
      }
    },
    fallback,
    { enableHighAccuracy: true, timeout: 7000, maximumAge: 10000 }
  );
}

function updateNearbyBanner() {
  if (!elNearbyBanner) return;
  const active = state.nearbyMode;
  elNearbyBanner.classList.toggle('hidden', !active);
  if (elLocateMe) elLocateMe.classList.toggle('active', active);
  if (elSidebarLocateBtn) elSidebarLocateBtn.classList.toggle('active', active);
  if (elMobileNearby) elMobileNearby.classList.toggle('active', active);
  if (!active) return;

  if (elNearbyStatus) {
    elNearbyStatus.textContent = state.userLocationSimulated
      ? 'Aperçu autour de votre hôtel (hors Chine/Corée)'
      : 'GPS actif : trié du plus proche au plus loin';
  }
  if (elNearbyTaxiLabel) {
    elNearbyTaxiLabel.textContent = state.activeCity === 'paris' ? 'Uber' : state.activeCity === 'seoul' ? 'Taxi' : 'Didi';
  }
  elNearbyChips.forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.cat === state.activeCategory)
  );
  elNearbyModeBtns.forEach((btn) =>
    btn.classList.toggle('active', btn.dataset.travel === state.nearbyTravelMode)
  );
  if (elOpenOnlyBtn) {
    elOpenOnlyBtn.classList.toggle('active', state.openOnly);
  }
  elRadiusBtns.forEach((btn) =>
    btn.classList.toggle('active', Number(btn.dataset.km) === state.maxDistanceKm)
  );
}

function applyNearbyLocation(coords, isSimulated, fly = true) {
  state.nearbyMode = true;
  state.userLocation = coords;
  state.userLocationSimulated = isSimulated;
  state.nearbyMetroCache.clear();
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
  state.openOnly = false;
  state.maxDistanceKm = 0;
  if (state.walkMode) stopWalkMode();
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
    fallbackToHotel('GPS indisponible : aperçu autour de votre hôtel.');
    return;
  }

  showToast('Localisation en cours...', 2000);
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const gps = [pos.coords.longitude, pos.coords.latitude];
      const distSh = haversineKm(gps, CITY_CONFIG.shanghai.view.center);
      const distSl = haversineKm(gps, CITY_CONFIG.seoul.view.center);
      const distPa = haversineKm(gps, CITY_CONFIG.paris.view.center);

      if (distSh <= 120) {
        if (state.activeCity !== 'shanghai') switchCity('shanghai');
        applyNearbyLocation(gps, false, true);
        showToast('Position détectée à Shanghai');
      } else if (distSl <= 120) {
        if (state.activeCity !== 'seoul') switchCity('seoul');
        applyNearbyLocation(gps, false, true);
        showToast('Position détectée à Séoul');
      } else if (distPa <= 120) {
        if (state.activeCity !== 'paris') switchCity('paris');
        applyNearbyLocation(gps, false, true);
        showToast('Position GPS détectée à Paris / Île-de-France');
      } else {
        fallbackToHotel('Hors zone : aperçu autour de votre hôtel. Sur place, votre GPS prendra le relais.');
        return;
      }

      if (state.geoWatchId === null) {
        state.geoWatchId = navigator.geolocation.watchPosition(
          (p) => {
            if (!state.nearbyMode || state.userLocationSimulated) return;
            state.userLocation = [p.coords.longitude, p.coords.latitude];
            state.nearbyMetroCache.clear();
            updateUserLocationMarker();
            syncVisibleMarkers();
            renderList();
          },
          () => {},
          { enableHighAccuracy: true, maximumAge: 10000, timeout: 15000 }
        );
      }
    },
    () => {
      fallbackToHotel('GPS non autorisé : aperçu autour de votre hôtel.');
    },
    { enableHighAccuracy: true, timeout: 8000, maximumAge: 15000 }
  );
}

if (elLocateMe) elLocateMe.addEventListener('click', activateNearbyMode);
if (elSidebarLocateBtn) elSidebarLocateBtn.addEventListener('click', activateNearbyMode);
if (elMobileNearby) elMobileNearby.addEventListener('click', activateNearbyMode);
if (elNearbyClose) elNearbyClose.addEventListener('click', stopNearbyMode);
if (elOpenOnlyBtn) {
  elOpenOnlyBtn.addEventListener('click', () => {
    state.openOnly = !state.openOnly;
    updateNearbyBanner();
    syncVisibleMarkers();
    renderList();
  });
}
if (elWalk3DBtn) elWalk3DBtn.addEventListener('click', toggleWalkMode);
if (elWalkHudExit) elWalkHudExit.addEventListener('click', stopWalkMode);
elNearbyChips.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeCategory = btn.dataset.cat;
    if (btn.dataset.cat !== 'shopping') state.activeShopStyle = 'all';
    renderCategoryFilters();
    syncShopSubfilters();
    updateNearbyBanner();
    syncVisibleMarkers();
    renderList();
  });
});

elShopSubBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.activeShopStyle = btn.dataset.shop;
    syncShopSubfilters();
    syncVisibleMarkers();
    renderList();
  });
});

elNearbyModeBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.nearbyTravelMode = btn.dataset.travel;
    updateNearbyBanner();
    renderList();
  });
});

elRadiusBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    state.maxDistanceKm = Number(btn.dataset.km) || 0;
    updateNearbyBanner();
    syncVisibleMarkers();
    renderList();
    if (state.maxDistanceKm > 0 && state.userLocation) {
      const zoomByKm = { 0.5: 15.8, 1: 14.9, 3: 13.5, 5: 12.7, 10: 11.7 };
      map.flyTo({
        center: state.userLocation,
        zoom: zoomByKm[state.maxDistanceKm] || 13.5,
        pitch: state.is3D ? 52 : 0,
        speed: 1.4
      });
    }
  });
});

// ==========================================================================
// TravelApp AI Assistant (Strict City/GPS Harness + Gemini + Offline Concierge)
// ==========================================================================

const GEMINI_KEY_STORAGE = 'travelapp_gemini_key';

const elAiToggle = document.getElementById('ai-toggle');
const elMobileAi = document.getElementById('mobile-ai');
const elAiPanel = document.getElementById('ai-panel');
const elAiClose = document.getElementById('ai-close-btn');
const elAiClear = document.getElementById('ai-clear-btn');
const elAiSettingsBtn = document.getElementById('ai-settings-btn');
const elAiSettingsBox = document.getElementById('ai-settings-box');
const elAiKeyInput = document.getElementById('ai-key-input');
const elAiKeySave = document.getElementById('ai-key-save');
const elAiKeyDelete = document.getElementById('ai-key-delete');
const elAiShareLinkBtn = document.getElementById('ai-share-link-btn');
const elAiEngineBadge = document.getElementById('ai-engine-badge');
const elAiMessages = document.getElementById('ai-messages');
const elAiForm = document.getElementById('ai-form');
const elAiInput = document.getElementById('ai-input');
const elAiMicBtn = document.getElementById('ai-mic-btn');
const elAiSendBtn = document.getElementById('ai-send-btn');
const elAiModelSelect = document.getElementById('ai-model-select');
const elAiBackupKeyInput = document.getElementById('ai-backup-key-input');
const elAiBackupKeySave = document.getElementById('ai-backup-key-save');
const elAiBackupProviderSelect = document.getElementById('ai-backup-provider-select');
const elAiForceBackupToggle = document.getElementById('ai-force-backup-toggle');
const elAiSuggestBtns = Array.from(document.querySelectorAll('.ai-suggest-btn'));
const AI_MODEL_STORAGE = 'travelapp_ai_model';
const AI_BACKUP_KEY_STORAGE = 'travelapp_ai_backup_key';
const AI_BACKUP_PROVIDER_STORAGE = 'travelapp_ai_backup_provider';
const AI_FORCE_BACKUP_STORAGE = 'travelapp_ai_force_backup';

const aiState = {
  open: false,
  busy: false,
  returnOnDetailClose: false,
  activeBatchPlaces: [],
  preferBackupInChina: false,
  history: [], // [{ role: 'user'|'model', text: string }]
  availableModels: [], // [{ id, label }]
  modelsLoadedForKey: ''
};

function getBackupAiKey() {
  try {
    return sanitizeAiKey(localStorage.getItem(AI_BACKUP_KEY_STORAGE) || '');
  } catch {
    return '';
  }
}

function getBackupAiProvider() {
  try {
    return localStorage.getItem(AI_BACKUP_PROVIDER_STORAGE) || 'auto';
  } catch {
    return 'auto';
  }
}

function isForceBackupEnabled() {
  try {
    return localStorage.getItem(AI_FORCE_BACKUP_STORAGE) === '1' && Boolean(getBackupAiKey());
  } catch {
    return false;
  }
}

function getSelectedAiModel() {
  try {
    return localStorage.getItem(AI_MODEL_STORAGE) || 'auto';
  } catch {
    return 'auto';
  }
}

function setSelectedAiModel(modelId) {
  try {
    localStorage.setItem(AI_MODEL_STORAGE, modelId || 'auto');
  } catch {}
  if (elAiModelSelect) {
    elAiModelSelect.value = modelId || 'auto';
  }
}

function renderAiModelDropdown() {
  if (!elAiModelSelect) return;
  const saved = getSelectedAiModel();
  elAiModelSelect.innerHTML = '';
  const autoOpt = document.createElement('option');
  autoOpt.value = 'auto';
  autoOpt.textContent = aiState.availableModels.length
    ? `Auto (${aiState.availableModels[0].id})`
    : 'Auto (détection automatique)';
  elAiModelSelect.appendChild(autoOpt);

  aiState.availableModels.forEach((m) => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.label || m.id;
    elAiModelSelect.appendChild(opt);
  });

  const hasSaved = saved === 'auto' || aiState.availableModels.some((m) => m.id === saved);
  if (!hasSaved && saved) {
    const customOpt = document.createElement('option');
    customOpt.value = saved;
    customOpt.textContent = saved;
    elAiModelSelect.appendChild(customOpt);
  }
  elAiModelSelect.value = saved || 'auto';
}

function scoreGeminiModelId(id) {
  const s = id.toLowerCase();
  if (s === 'gemini-3.5-flash-lite') return 1000;
  if (s === 'gemini-flash-lite-latest') return 960;
  if (s === 'gemini-3.8-flash') return 940;
  if (s === 'gemini-3.7-flash') return 930;
  if (s === 'gemini-3.5-flash') return 920;
  if (s === 'gemini-flash-latest') return 900;
  if (s === 'gemini-pro-latest') return 870;
  if (s === 'gemini-3.1-pro-preview') return 860;
  const verMatch = s.match(/gemini-(\d+)(?:\.(\d+))?/);
  const verScore = verMatch ? Number(verMatch[1]) * 100 + Number(verMatch[2] || 0) * 10 : 0;
  const fastBonus = s.includes('flash-lite') ? 45 : s.includes('flash') ? 35 : s.includes('pro') ? 25 : 20;
  const previewPenalty = s.includes('preview') || s.includes('exp') ? -12 : 0;
  return verScore + fastBonus + previewPenalty;
}

async function fetchAvailableModelsForKey(key, force = false) {
  const provider = detectAiProvider(key);
  if (!key || !provider) {
    aiState.availableModels = [];
    aiState.modelsLoadedForKey = '';
    renderAiModelDropdown();
    return [];
  }
  if (!force && aiState.modelsLoadedForKey === key && aiState.availableModels.length) {
    return aiState.availableModels;
  }

  let models = [];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    if (provider.id === 'gemini-vertex' || provider.id === 'gemini-studio') {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(key)}`, {
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const skipRe = /tts|image|imagen|nano-banana|transcribe|embedding|veo|lyria|aqa|customtools|omni|gemma|robotics|computer-use|learnlm/i;
        models = (data.models || [])
          .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
          .map((m) => ({
            id: String(m.name || '').replace(/^models\//, ''),
            label: m.displayName || String(m.name || '').replace(/^models\//, '')
          }))
          .filter((m) => m.id && /^gemini-/i.test(m.id) && !skipRe.test(m.id))
          .sort((a, b) => scoreGeminiModelId(b.id) - scoreGeminiModelId(a.id));
      }
    } else if (provider.id === 'anthropic') {
      const res = await fetch('https://api.anthropic.com/v1/models', {
        headers: {
          'x-api-key': key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        models = (data.data || [])
          .map((m) => ({ id: m.id, label: m.display_name ? `${m.display_name} (${m.id})` : m.id }))
          .filter((m) => m.id);
      }
    } else if (provider.id === 'openai') {
      const res = await fetch('https://api.openai.com/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const keepRe = /^(gpt-|o1|o3|o4|chatgpt-)/i;
        const skipRe = /audio|realtime|transcribe|tts|image|dall-e|whisper|embedding|moderation|search|instruct|codex/i;
        const scoreOai = (id) => {
          const s = id.toLowerCase();
          if (s === 'gpt-4o-mini') return 900;
          if (s === 'gpt-4.1-mini') return 940;
          if (s === 'gpt-5-mini') return 980;
          if (s === 'gpt-5') return 960;
          if (s === 'gpt-4.1') return 920;
          if (s === 'gpt-4o') return 880;
          if (s.startsWith('o4')) return 860;
          if (s.startsWith('o3')) return 840;
          return 100;
        };
        models = (data.data || [])
          .map((m) => ({ id: m.id, label: m.id }))
          .filter((m) => keepRe.test(m.id) && !skipRe.test(m.id))
          .sort((a, b) => scoreOai(b.id) - scoreOai(a.id))
          .slice(0, 35);
      }
    } else if (provider.id === 'groq') {
      const res = await fetch('https://api.groq.com/openai/v1/models', {
        headers: { Authorization: `Bearer ${key}` },
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const skipRe = /whisper|tts|guard|playai|distil/i;
        models = (data.data || [])
          .map((m) => ({ id: m.id, label: m.id }))
          .filter((m) => m.id && !skipRe.test(m.id))
          .sort((a, b) => {
            const rank = (x) => (x.includes('70b') ? 3 : x.includes('qwen') || x.includes('deepseek') ? 2 : 1);
            return rank(b.id) - rank(a.id);
          });
      }
    } else if (provider.id === 'zhipu') {
      models = [
        { id: 'glm-4.7-flash', label: 'GLM-4.7-Flash (Gratuit)' },
        { id: 'glm-4.5-flash', label: 'GLM-4.5-Flash (Gratuit)' },
        { id: 'glm-4-flash', label: 'GLM-4-Flash (Gratuit)' },
        { id: 'glm-4.5', label: 'GLM-4.5' }
      ];
    } else if (provider.id === 'openrouter') {
      const res = await fetch('https://openrouter.ai/api/v1/models', {
        signal: controller.signal
      });
      if (res.ok) {
        const data = await res.json();
        const preferredFree = [
          'z-ai/glm-5.3:free',
          'openrouter/free',
          'google/gemma-4-26b-a4b-it:free',
          'google/gemma-4-31b-it:free'
        ];
        const freeModels = (data.data || [])
          .filter((m) => m.id && m.id.endsWith(':free') && !m.id.startsWith('~') && !/1\.7b|toolcall|flint/i.test(m.id))
          .map((m) => ({ id: m.id, label: `${m.name || m.id} (Gratuit)` }))
          .sort((a, b) => {
            const ia = preferredFree.indexOf(a.id);
            const ib = preferredFree.indexOf(b.id);
            return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
          });
        const topPrefixes = ['z-ai/glm', 'anthropic/claude', 'openai/gpt', 'google/gemini', 'deepseek/', 'qwen/'];
        const paidModels = (data.data || [])
          .filter((m) => m.id && !m.id.endsWith(':free') && topPrefixes.some((p) => m.id.startsWith(p)))
          .map((m) => ({ id: m.id, label: m.name ? `${m.name}` : m.id }))
          .slice(0, 35);
        models = [
          { id: 'z-ai/glm-5.3:free', label: 'GLM 5.3 (Gratuit)' },
          { id: 'z-ai/glm-5.3', label: 'GLM 5.3 (Direct rapide)' },
          { id: 'openrouter/free', label: 'OpenRouter Free Auto (Gratuit)' },
          ...freeModels.filter((m) => m.id !== 'z-ai/glm-5.3:free'),
          ...paidModels.filter((m) => m.id !== 'z-ai/glm-5.3')
        ];
      }
    }
  } catch {
    // Fallback list handled during request if /models is unreachable
  } finally {
    clearTimeout(timer);
  }

  aiState.availableModels = models;
  aiState.modelsLoadedForKey = key;
  renderAiModelDropdown();
  return models;
}

function sanitizeAiKey(raw) {
  const s = String(raw || '').trim();
  const zhipuMatch = s.match(/[0-9a-f]{32}\.[A-Za-z0-9_-]+/i);
  if (zhipuMatch) return zhipuMatch[0];
  const match = s.match(/(?:AQ\.|AIza|sk-ant-|sk-or-|sk-proj-|sk-|gsk_)[A-Za-z0-9._-]+/);
  return match ? match[0] : s.replace(/\s+/g, '');
}

function detectAiProvider(key, forcedProvider = 'auto') {
  if (!key) return null;
  if (forcedProvider && forcedProvider !== 'auto') {
    return { id: forcedProvider, label: 'IA active' };
  }
  if (/^[0-9a-f]{32}\.[A-Za-z0-9_-]+$/i.test(key)) return { id: 'zhipu', label: 'IA active' };
  if (key.startsWith('AQ.')) return { id: 'gemini-vertex', label: 'IA active' };
  if (key.startsWith('AIza')) return { id: 'gemini-studio', label: 'IA active' };
  if (key.startsWith('sk-ant-')) return { id: 'anthropic', label: 'IA active' };
  if (key.startsWith('sk-or-')) return { id: 'openrouter', label: 'IA active' };
  if (key.startsWith('gsk_')) return { id: 'groq', label: 'IA active' };
  if (key.startsWith('sk-')) return { id: 'openai', label: 'IA active' };
  return { id: 'openai', label: 'IA active' };
}

function getGeminiKey() {
  try {
    return sanitizeAiKey(localStorage.getItem(GEMINI_KEY_STORAGE) || '');
  } catch {
    return '';
  }
}

function resolveGeminiKeyFromHash() {
  try {
    const hash = window.location.hash || '';
    const m = hash.match(/(?:key|gemini)=([^&]+)/);
    const mb = hash.match(/backup=([^&]+)/);
    const mp = hash.match(/bprov=([^&]+)/);
    let savedAny = false;
    if (m && m[1]) {
      const k = sanitizeAiKey(decodeURIComponent(m[1]));
      if (k) {
        localStorage.setItem(GEMINI_KEY_STORAGE, k);
        savedAny = true;
      }
    }
    if (mb && mb[1]) {
      const bk = sanitizeAiKey(decodeURIComponent(mb[1]));
      if (bk) {
        localStorage.setItem(AI_BACKUP_KEY_STORAGE, bk);
        savedAny = true;
      }
    }
    if (mp && mp[1]) {
      localStorage.setItem(AI_BACKUP_PROVIDER_STORAGE, decodeURIComponent(mp[1]));
    }
    if (savedAny) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
      showToast('Clé IA enregistrée sur cet appareil.', 3200);
    }
  } catch {}
}

function syncAiBadge() {
  const key = getGeminiKey();
  const backupKey = getBackupAiKey();
  const provider = detectAiProvider(key) || detectAiProvider(backupKey, getBackupAiProvider());
  if (elAiEngineBadge) {
    elAiEngineBadge.textContent = isForceBackupEnabled() ? 'Secours actif' : provider ? provider.label : 'Clé requise';
    elAiEngineBadge.classList.toggle('gemini', Boolean(provider));
  }
  if (elAiKeyInput && document.activeElement !== elAiKeyInput) {
    elAiKeyInput.value = key;
  }
  if (elAiBackupKeyInput && document.activeElement !== elAiBackupKeyInput) {
    elAiBackupKeyInput.value = backupKey;
  }
  if (elAiBackupProviderSelect) {
    elAiBackupProviderSelect.value = getBackupAiProvider();
  }
  if (elAiForceBackupToggle) {
    elAiForceBackupToggle.checked = isForceBackupEnabled();
    elAiForceBackupToggle.disabled = !backupKey;
  }
}

function getCityLocalTimeStr(cityId) {
  const tz = cityId === 'paris' ? 'Europe/Paris' : cityId === 'seoul' ? 'Asia/Seoul' : 'Asia/Shanghai';
  try {
    return new Intl.DateTimeFormat('fr-FR', {
      timeZone: tz,
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date());
  } catch {
    return '';
  }
}

function getEffectiveUserCoords() {
  if (state.userLocation) {
    return {
      coords: state.userLocation,
      label: state.userLocationSimulated
        ? 'Position simulée à votre hôtel'
        : 'Position GPS réelle en direct'
    };
  }
  const hotel = getHotelPlace();
  if (hotel) {
    return {
      coords: hotel.coords,
      label: `Base par défaut : ${hotel.name}`
    };
  }
  return {
    coords: CITY_CONFIG[state.activeCity].view.center,
    label: `Centre de ${CITY_CONFIG[state.activeCity].country}`
  };
}

function normalizeAnchorText(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\bmusee\b/g, 'museum')
    .replace(/\btour\b/g, 'tower')
    .replace(/\bjardin\b/g, 'garden')
    .replace(/\bmosquee\b/g, 'mosque')
    .replace(/\bmarche\b/g, 'market')
    .replace(/\bparc\b/g, 'park')
    .replace(/\bpalais\b/g, 'palace')
    .replace(/\briviere\b/g, 'river')
    .replace(/\bquartier\b/g, 'district')
    .replace(/\baeroport\b/g, 'airport')
    .replace(/\bpont\b/g, 'bridge')
    .replace(/\s+/g, ' ')
    .trim();
}

function findMentionedAnchorPlace(userQuery, cityPlaces) {
  const q = normalizeAnchorText(userQuery);
  if (!q || q.length < 4) return null;

  const stopWords = new Set([
    'museum', 'musee', 'hotel', 'restaurant', 'halal', 'cafe', 'coffee', 'shop', 'shopping',
    'mall', 'market', 'marche', 'park', 'parc', 'temple', 'mosque', 'mosquee', 'station',
    'metro', 'street', 'road', 'center', 'centre', 'shanghai', 'seoul', 'china', 'chine',
    'korea', 'coree', 'plaza', 'tower', 'tour', 'garden', 'jardin', 'house', 'store', 'branch'
  ]);

  let best = null;
  let bestScore = 0;
  for (const p of cityPlaces) {
    const cleanName = normalizeAnchorText(p.name);
    const core = cleanName.split('(')[0].trim();
    if (core.length >= 5 && q.includes(core)) {
      const score = 100 + core.length;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
      continue;
    }
    const words = core.split(' ').filter((w) => w.length >= 3);
    const distinctive = words.filter((w) => !stopWords.has(w) && w.length >= 4);
    const matchedAll = words.filter((w) => q.includes(w));
    const matchedDistinct = distinctive.filter((w) => q.includes(w));
    if (matchedAll.length >= 2 && matchedDistinct.length >= 1) {
      const score = matchedAll.length * 20 + matchedDistinct.length * 15;
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
  }
  return best;
}

function detectRequestedCategories(userQuery) {
  const q = normalizeAnchorText(userQuery);
  const cats = new Set();
  if (/halal|muslim|musulman/.test(q)) cats.add('halal');
  if (/mosquee|mosque|prier|priere/.test(q)) cats.add('mosque');
  if (/cafe|coffee|matcha|the|boulangerie|bakery|patisserie|dessert|brunch/.test(q)) cats.add('cafe');
  if (/italien|pizza|pates|resto|restaurant|manger|diner|dejeuner|faim|poisson|vege|vegetarien|ramen|noodle|nouilles|hotpot|fondue|bbq|burger/.test(q)) {
    if (!cats.has('halal')) {
      cats.add('food');
      cats.add('halal');
    }
  }
  if (/shop|shopping|mall|centre commercial|uniqlo|nike|vetement|habit|createur|boutique|souvenir|outlet|olive young|musinsa/.test(q)) cats.add('shopping');
  if (/spa|massage|detente|jjimjil|sauna|bain/.test(q)) cats.add('spa');
  if (/visite|visiter|activite|musee|museum|parc|park|temple|palais|patinoire|ski|noel|barque|croisiere|vue|rooftop|spot|photo/.test(q)) {
    ['sight', 'park', 'street', 'christmas', 'daytrip'].forEach((c) => cats.add(c));
  }
  return cats;
}

function crossesHuangpuRiver(coordsA, coordsB) {
  if (state.activeCity !== 'shanghai') return false;
  // Approximate Huangpu River centerline in WGS-84 (Bund / Lujiazui / Expo)
  const isPudong = ([lon, lat]) => {
    const riverLon = lat >= 31.22 ? 121.4900 : 121.4900 - (31.22 - lat) * 0.45;
    return lon > riverLon;
  };
  return isPudong(coordsA) !== isPudong(coordsB);
}

function computeTravelSummary(originCoords, place) {
  const km = haversineKm(originCoords, place.coords);
  const crossesRiver = crossesHuangpuRiver(originCoords, place.coords);
  const roadKm = km * (crossesRiver ? 1.85 : 1.3);
  const isParis = state.activeCity === 'paris';
  const isSeoul = state.activeCity === 'seoul';
  const carLabel = isParis ? 'Uber' : isSeoul ? 'Taxi' : 'Didi';
  const carMin = Math.max(5, Math.round((roadKm / 24) * 60 + (crossesRiver ? 6 : 3)));
  let carPriceTxt = '';
  if (isParis) {
    const eurVal = Math.max(8, Math.round(6 + roadKm * 1.9));
    carPriceTxt = `~${eurVal} €`;
  } else {
    const carRaw = isSeoul
      ? Math.max(4800, Math.round((4800 + Math.max(0, roadKm - 1.6) * 1050) / 500) * 500)
      : Math.max(16, Math.round(14 + Math.max(0, roadKm - 3) * 2.5));
    const carLocal = isSeoul ? `~${carRaw.toLocaleString('fr-FR')} ₩` : `~${carRaw} ¥`;
    const carEur = formatEurRange(carRaw, null, isSeoul ? 'KRW' : 'CNY');
    carPriceTxt = `${carLocal} / ${carEur}`;
  }

  const walkMin = crossesRiver ? null : Math.max(1, Math.round(((km * 1.28) / 4.5) * 60));

  let metroMin = null;
  let metroLines = '';
  try {
    const mRes = computeMetroRoute({ id: 'ai-origin', coords: originCoords }, place);
    if (mRes && mRes.totalMin && !mRes.outOfMetroArea) {
      metroMin = Math.round(mRes.totalMin);
      if (Array.isArray(mRes.segments) && mRes.segments.length) {
        metroLines = Array.from(new Set(mRes.segments.map((s) => s.lineId))).join('->');
      }
    } else if (isParis && km >= 1.0) {
      metroMin = Math.max(10, Math.round((roadKm / 22) * 60 + 7));
    }
  } catch {}

  const parts = [];
  if (walkMin !== null) {
    parts.push(`~${walkMin} min à pied`);
  } else {
    parts.push('fleuve Huangpu à traverser (ferry 2 ¥ ~10 min ou métro)');
  }
  if (metroMin !== null) {
    parts.push(`~${metroMin} min métro${metroLines ? ` (${metroLines})` : ''}`);
  }
  parts.push(`~${carMin} min ${carLabel} (${carPriceTxt})`);

  const bestRealMin = Math.min(
    walkMin !== null ? walkMin : 999,
    metroMin !== null ? metroMin : 999,
    carMin
  );

  return { km, crossesRiver, walkMin, metroMin, carMin, bestRealMin, summary: parts.join(' | ') };
}

function detectRequestedTravelMode(userQuery) {
  const q = normalizeAnchorText(userQuery);
  if (/a pied|en marchant|marcher|sans metro|sans voiture/.test(q)) return 'walk';
  if (/en metro|metro|ligne/.test(q)) return 'metro';
  if (/voiture|didi|taxi|uber|en taxi/.test(q)) return 'car';
  return 'auto';
}

function buildCityPlacesContext(userQuery) {
  const cityPlaces = getCityPlaces();
  const ref = getEffectiveUserCoords();
  const anchorPlace = findMentionedAnchorPlace(userQuery, cityPlaces);
  const activeZone = !anchorPlace && state.activeZoneId
    ? getCityZones().find((z) => z.id === state.activeZoneId) || null
    : null;
  const zoneCenter = activeZone && Array.isArray(activeZone.polygon) && activeZone.polygon.length
    ? [
        activeZone.polygon.reduce((s, c) => s + c[0], 0) / activeZone.polygon.length,
        activeZone.polygon.reduce((s, c) => s + c[1], 0) / activeZone.polygon.length
      ]
    : null;
  const originCoords = anchorPlace ? anchorPlace.coords : zoneCenter || ref.coords;
  const reqMode = detectRequestedTravelMode(userQuery);

  // Send ALL places of the active city (strictly active city only, never the other city)
  const list = cityPlaces
    .map((p) => ({ p, km: haversineKm(originCoords, p.coords), inActiveZone: activeZone ? pointInZone(p.coords, activeZone) : false }))
    .sort((a, b) => a.km - b.km);

  const formatCompactLine = ({ p, km, inActiveZone }) => {
    const st = getPlaceOpenStatus(p);
    const openTxt = st ? st.label : 'Horaires variables';
    const distTxt = km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(1)}km`;
    const styles = Array.isArray(p.shopStyles) && p.shopStyles.length ? ` | ${p.shopStyles.join(',')}` : '';
    const must = p.mustDo ? ' | A_FAIRE' : '';
    const zTag = inActiveZone ? ' | DANS_LA_ZONE' : '';
    const priceShort = getShortEurPrice(p.price || '');
    return `- [[${p.id}]] ${p.name} | ${p.category} (${p.type}) | ${p.neighborhood || ''} | ${distTxt} | ${openTxt} (${p.hours || ''})${priceShort ? ` | ${priceShort}` : ''}${styles}${must}${zTag}`;
  };

  const lines = list.map(formatCompactLine);
  const reqCats = detectRequestedCategories(userQuery);
  let pool = reqCats.size ? list.filter(({ p }) => reqCats.has(p.category)) : list;
  if (activeZone) {
    const inZonePool = pool.filter((x) => x.inActiveZone);
    if (inZonePool.length) pool = inZonePool;
  } else if (state.nearbyMode && state.maxDistanceKm > 0 && !anchorPlace) {
    const inRadiusPool = pool.filter((x) => x.km <= state.maxDistanceKm);
    if (inRadiusPool.length) pool = inRadiusPool;
  }
  const candidates = pool.slice(0, 18);

  // Enrich the top candidates with REAL travel times (walk + real Dijkstra metro + Didi/Taxi + river check)
  const enrichedTop = candidates
    .map(({ p }) => ({ p, tr: computeTravelSummary(originCoords, p) }))
    .sort((a, b) => {
      if (reqMode === 'walk') {
        const aw = a.tr.walkMin !== null ? a.tr.walkMin : 200 + (a.tr.metroMin || a.tr.carMin);
        const bw = b.tr.walkMin !== null ? b.tr.walkMin : 200 + (b.tr.metroMin || b.tr.carMin);
        return aw - bw;
      }
      if (reqMode === 'metro') {
        return (a.tr.metroMin || 999) - (b.tr.metroMin || 999);
      }
      if (reqMode === 'car') {
        return a.tr.carMin - b.tr.carMin;
      }
      return a.tr.bestRealMin - b.tr.bestRealMin;
    })
    .slice(0, 10)
    .map(({ p, tr }) => {
      const st = getPlaceOpenStatus(p);
      const openTxt = st ? st.label : 'Horaires variables';
      const priceShort = getShortEurPrice(p.price || '');
      return `- [[${p.id}]] ${p.name} | ${p.category} (${p.type}) | ${p.neighborhood || ''} | TRAJET RÉEL : ${tr.summary} | ${openTxt} (${p.hours || ''})${priceShort ? ` | ${priceShort}` : ''}`;
    });

  const cityName = state.activeCity === 'paris' ? 'Paris / Île-de-France' : state.activeCity === 'seoul' ? 'Séoul (Corée du Sud)' : 'Shanghai (Chine)';
  const localTime = getCityLocalTimeStr(state.activeCity);
  const nearestSt = findNearestStations(originCoords, 1)[0];
  const metroNote = nearestSt ? `Station métro la plus proche : ${nearestSt.name} (${nearestSt.lines.join('/')}, ~${nearestSt.walkMin} min à pied).` : '';
  const zoneFilterNote = activeZone
    ? `ZONE SÉLECTIONNÉE SUR LA CARTE : ${activeZone.name}${activeZone.vibe ? ` (${activeZone.vibe})` : ''}. Priorise les lieux marqués DANS_LA_ZONE sauf si l'utilisateur cite un autre secteur.`
    : state.nearbyMode && state.maxDistanceKm > 0 && !anchorPlace
      ? `RAYON ACTIF : ${state.maxDistanceKm} km autour de la position (privilégie les lieux dans ce rayon).`
      : '';
  const originDesc = anchorPlace
    ? `Point de référence détecté dans la question : ${anchorPlace.name} (${anchorPlace.neighborhood || ''}) [${anchorPlace.coords[1].toFixed(4)}, ${anchorPlace.coords[0].toFixed(4)}]. Tous les trajets ci-dessous sont calculés depuis CET endroit.`
    : activeZone
      ? `Zone sélectionnée : ${activeZone.name}. Tous les trajets ci-dessous sont calculés depuis cette zone.`
      : `Position actuelle : ${ref.label} [${ref.coords[1].toFixed(4)}, ${ref.coords[0].toFixed(4)}]. Tous les trajets ci-dessous sont calculés depuis cette position.`;
  const fxNote = state.activeCity === 'paris'
    ? 'Les prix sont directement en euros (€).'
    : `Taux de change du jour : 1 € = ${fxRates.CNY.toFixed(2)} ¥ = ${Math.round(fxRates.KRW)} ₩ (quand tu parles de prix, donne toujours le montant en monnaie locale ¥ ou ₩ suivi de sa correspondance en euros).`;

  const systemPrompt = [
    `Tu es l'assistant IA intégré à TravelApp pour un voyageur français actuellement à ${cityName}.`,
    `Heure locale actuelle : ${localTime}. ${fxNote}`,
    `${originDesc} ${metroNote}`,
    ...(zoneFilterNote ? [zoneFilterNote] : []),
    'RÈGLES STRICTES :',
    '1. Propose UNIQUEMENT des lieux issus de la liste TravelApp ci-dessous (ne mentionne aucun lieu hors de cette liste et aucun lieu de l\'autre ville).',
    '2. Cite chaque lieu recommandé avec son identifiant exact entre doubles crochets sous la forme [[id]] (ex: [[amir-muslim]]). L\'appli remplacera [[id]] par son nom et affichera une carte cliquable.',
    '3. Respecte strictement la catégorie demandée (ex: si l\'utilisateur demande un resto halal, propose UNIQUEMENT des lieux de catégorie halal, jamais un musée ou un ferry).',
    '4. Base-toi sur les TRAJETS RÉELS (temps à pied, métro ou Didi/Taxi) fournis ci-dessous, PAS uniquement à vol d\'oiseau ! Si le fleuve Huangpu est entre les deux (ex: Pudong <-> Bund), précise qu\'il faut prendre le ferry (2 ¥) ou 1 arrêt de métro ou un Didi, et mentionne aussi les options accessibles directement à pied sur la même rive si l\'utilisateur veut marcher.',
    '5. Ignore les anciens lieux d\'une discussion précédente si l\'utilisateur change de secteur ou pose une nouvelle question.',
    '6. Privilégie les lieux actuellement OUVERTS sauf si l\'utilisateur demande pour plus tard. Réponds en français naturel, précis et concis (4 à 8 lignes). N\'utilise JAMAIS de tirets longs.',
    ...(enrichedTop.length
      ? ['', `TOP 10 LES PLUS RAPIDES D'ACCÈS (triés par temps de trajet réel${reqMode !== 'auto' ? ` : mode ${reqMode}` : ''}) :`, ...enrichedTop]
      : []),
    '',
    `LISTE COMPLÈTE TRAVELAPP (${cityName}, ${list.length} lieux) :`,
    ...lines
  ].join('\n');

  return { systemPrompt, ref, anchorPlace };
}

function getCleanRecentHistory() {
  const raw = aiState.history.slice(-12);
  const cleaned = [];
  for (const m of raw) {
    if (!m || !m.text || !String(m.text).trim()) continue;
    const role = m.role === 'model' ? 'model' : 'user';
    if (cleaned.length === 0 && role !== 'user') continue;
    if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === role) {
      cleaned[cleaned.length - 1].text += `\n${String(m.text).trim()}`;
    } else {
      cleaned.push({ role, text: String(m.text).trim() });
    }
  }
  return cleaned;
}

async function transcribeGeminiAudio(key, audioPayload) {
  const models = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.5-flash'];
  const body = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: audioPayload.mimeType || 'audio/mp4',
              data: audioPayload.base64
            }
          },
          {
            text: 'Transcris mot pour mot en français ce message vocal. Réponds UNIQUEMENT par la transcription exacte, sans guillemets ni commentaire.'
          }
        ]
      }
    ],
    generationConfig: { temperature: 0, maxOutputTokens: 300 }
  };
  for (const m of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${encodeURIComponent(key)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!res.ok) continue;
      const data = await res.json();
      const tx =
        data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
          ? data.candidates[0].content.parts.filter((p) => !p.thought && p.text).map((p) => p.text).join('').trim()
          : '';
      if (tx) return tx.replace(/^["«]|["»]$/g, '').trim();
    } catch {
      clearTimeout(timer);
    }
  }
  return '';
}

async function callGeminiWithHarness(userQuery, audioPayload = null, onTranscript = null) {
  const primaryKey = getGeminiKey();
  const backupKey = getBackupAiKey();
  const backupForced = getBackupAiProvider();
  if (!primaryKey && !backupKey) {
    return { error: 'Aucune clé IA enregistrée. Cliquez sur « Clé IA » en haut pour coller votre clé API.' };
  }

  const forceBackup = isForceBackupEnabled();
  // If primary failed earlier in China (geo-block / network), go straight to backup while in Shanghai
  const useBackupFirst = Boolean(
    backupKey &&
    (forceBackup || !primaryKey || (state.activeCity === 'shanghai' && aiState.preferBackupInChina && !audioPayload))
  );

  const attemptOrder = forceBackup
    ? [{ key: backupKey, forced: backupForced, isBackup: true }]
    : useBackupFirst
      ? [
          { key: backupKey, forced: backupForced, isBackup: true },
          ...(primaryKey ? [{ key: primaryKey, forced: 'auto', isBackup: false }] : [])
        ]
      : [
          { key: primaryKey, forced: 'auto', isBackup: false },
          ...(backupKey ? [{ key: backupKey, forced: backupForced, isBackup: true }] : [])
        ];

  let lastRes = null;
  for (const slot of attemptOrder) {
    const res = await callSingleProviderWithHarness(slot.key, slot.forced, slot.isBackup, userQuery, audioPayload, onTranscript);
    if (res && res.text) {
      if (!slot.isBackup && state.activeCity === 'shanghai') {
        aiState.preferBackupInChina = false;
      }
      return res;
    }
    lastRes = res;
    // If primary failed in Shanghai with network/timeout/geo-block and we have a backup key, remember for this session
    if (!slot.isBackup && backupKey && state.activeCity === 'shanghai' && res && res.error && /location|réseau|Délai|400|403|429/i.test(res.error)) {
      aiState.preferBackupInChina = true;
    }
  }
  return lastRes || { error: 'Impossible de joindre l\'IA. Vérifiez votre clé IA et votre connexion.' };
}

async function callSingleProviderWithHarness(key, forcedProvider, isBackup, userQuery, audioPayload = null, onTranscript = null) {
  const provider = detectAiProvider(key, forcedProvider);
  if (!key || !provider) {
    return { error: 'Clé IA manquante.' };
  }

  let effectiveQuery = userQuery || '';
  let transcriptFromAudio = null;

  // Step 1 for iPhone voice: transcribe audio FIRST so anchor-place detection & distances match desktop 100%!
  if (audioPayload && audioPayload.base64 && (provider.id === 'gemini-vertex' || provider.id === 'gemini-studio')) {
    const tx = await transcribeGeminiAudio(key, audioPayload);
    if (tx) {
      effectiveQuery = tx;
      transcriptFromAudio = tx;
      if (typeof onTranscript === 'function') onTranscript(tx);
    }
  }

  const { systemPrompt, anchorPlace } = buildCityPlacesContext(effectiveQuery);
  const recentHistory = getCleanRecentHistory();
  const chosenModel = isBackup ? 'auto' : getSelectedAiModel();
  let lastError = '';

  // Auto-detect live models from provider API when in Auto mode
  let detectedModels = [];
  if (chosenModel === 'auto' && !isBackup) {
    detectedModels = await fetchAvailableModelsForKey(key);
  }

  // 1. Google Gemini (AI Studio & Vertex Express: both AIza* and AQ.* keys)
  if (provider.id === 'gemini-vertex' || provider.id === 'gemini-studio') {
    const isAQ = provider.id === 'gemini-vertex';
    const hosts = isAQ
      ? ['generativelanguage', 'aiplatform']
      : ['generativelanguage'];
    const fallbackModels = ['gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-flash-latest', 'gemini-3.5-flash', 'gemini-2.5-flash'];
    // Always keep fast fallback models after a manually chosen model so a 429/503 quota never blocks you in the street!
    const candidateModels = chosenModel !== 'auto'
      ? Array.from(new Set([chosenModel, ...fallbackModels]))
      : Array.from(new Set([...detectedModels.map((m) => m.id).slice(0, 5), ...fallbackModels]));
    const attempts = [];
    for (const host of hosts) {
      for (const model of candidateModels) {
        attempts.push({ host, model });
      }
    }
    const recentTurns = recentHistory.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }]
    }));

    const userParts = [];
    if (!effectiveQuery && audioPayload && audioPayload.base64) {
      userParts.push({
        inlineData: {
          mimeType: audioPayload.mimeType || 'audio/mp4',
          data: audioPayload.base64
        }
      });
      userParts.push({
        text: 'Écoute cet audio en français. Commence OBLIGATOIREMENT ta réponse par une première ligne exactement au format "TRANSCRIPTION: <ce que l\'utilisateur a dit mot pour mot>", puis fais un saut de ligne et réponds directement à la demande en respectant strictement la liste TravelApp et les identifiants [[id]].'
      });
    } else {
      userParts.push({ text: effectiveQuery });
    }
    recentTurns.push({ role: 'user', parts: userParts });

    for (const att of attempts) {
      const endpoint = att.host === 'aiplatform'
        ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${att.model}:generateContent?key=${encodeURIComponent(key)}`
        : `https://generativelanguage.googleapis.com/v1beta/models/${att.model}:generateContent?key=${encodeURIComponent(key)}`;
      const isHeavyModel = /pro|gemini-4/i.test(att.model);
      const body = {
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: recentTurns,
        generationConfig: { temperature: 0.15, maxOutputTokens: isHeavyModel ? 2400 : 1600 }
      };

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), isHeavyModel ? 35000 : 25000);
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) {
          let errMsg = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) {
              errMsg = `HTTP ${res.status} (${errJson.error.message.slice(0, 300)})`;
            }
          } catch {}
          lastError = errMsg;
          continue;
        }
        const data = await res.json();
        const rawOut =
          data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts
            ? data.candidates[0].content.parts
                .filter((p) => !p.thought && p.text)
                .map((p) => p.text)
                .join('')
                .trim()
            : '';
        if (rawOut) {
          let transcript = transcriptFromAudio;
          let text = rawOut;
          if (!transcript && audioPayload && audioPayload.base64) {
            const mTx = rawOut.match(/^TRANSCRIPTION\s*:\s*([^\n]+)\n+([\s\S]*)$/i);
            if (mTx) {
              transcript = mTx[1].trim().replace(/^["«]|["»]$/g, '');
              text = mTx[2].trim();
            }
          }
          const finalAnchor = transcript ? findMentionedAnchorPlace(transcript, getCityPlaces()) || anchorPlace : anchorPlace;
          return { text: text || rawOut, engine: att.model, anchorPlace: finalAnchor, transcript };
        }
        lastError = 'Réponse vide du modèle.';
      } catch (err) {
        clearTimeout(timer);
        lastError = err && err.name === 'AbortError' ? 'Délai dépassé.' : 'Erreur réseau lors de l\'appel API.';
      }
    }
    return { error: `Impossible de joindre l'IA : ${lastError || 'vérifiez votre clé IA et votre connexion.'}` };
  }

  // If audio was recorded for non-Gemini provider, transcribe via OpenAI/Groq Whisper first
  if (audioPayload && audioPayload.blob && (provider.id === 'openai' || provider.id === 'groq')) {
    try {
      const ext = (audioPayload.mimeType || '').includes('webm') ? 'webm' : 'mp4';
      const form = new FormData();
      form.append('file', audioPayload.blob, `voice.${ext}`);
      form.append('model', provider.id === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1');
      form.append('language', 'fr');
      const txUrl = provider.id === 'groq'
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://api.openai.com/v1/audio/transcriptions';
      const txRes = await fetch(txUrl, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}` },
        body: form
      });
      if (txRes.ok) {
        const txData = await txRes.json();
        if (txData && txData.text) {
          effectiveQuery = txData.text.trim();
          transcriptFromAudio = effectiveQuery;
          if (typeof onTranscript === 'function') onTranscript(effectiveQuery);
        }
      } else {
        lastError = `Transcription audio HTTP ${txRes.status}`;
      }
    } catch {
      lastError = 'Erreur lors de la transcription audio.';
    }
  }
  if (!effectiveQuery) {
    return { error: lastError || 'Ce fournisseur ne prend pas en charge l\'audio direct : utilisez le micro du clavier.' };
  }
  const rebuilt = effectiveQuery !== userQuery ? buildCityPlacesContext(effectiveQuery) : null;
  const activeSystemPrompt = rebuilt ? rebuilt.systemPrompt : systemPrompt;
  const activeAnchor = rebuilt ? rebuilt.anchorPlace : anchorPlace;

  // 2. Anthropic Claude (sk-ant-*)
  if (provider.id === 'anthropic') {
    const msgs = recentHistory.map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.text
    }));
    msgs.push({ role: 'user', content: effectiveQuery });
    const fallbackClaude = ['claude-sonnet-4-6', 'claude-haiku-4-5-20251001', 'claude-opus-4-6', 'claude-3-5-haiku-latest'];
    const claudeModels = chosenModel !== 'auto'
      ? Array.from(new Set([chosenModel, ...fallbackClaude]))
      : Array.from(new Set([...detectedModels.map((m) => m.id).slice(0, 4), ...fallbackClaude]));
    for (const model of claudeModels) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      try {
        const res = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': key,
            'anthropic-version': '2023-06-01',
            'anthropic-dangerous-direct-browser-access': 'true'
          },
          body: JSON.stringify({
            model,
            max_tokens: 1200,
            system: activeSystemPrompt,
            messages: msgs
          }),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) {
          let errMsg = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) {
              errMsg = `HTTP ${res.status} (${errJson.error.message.slice(0, 220)})`;
            }
          } catch {}
          lastError = errMsg;
          continue;
        }
        const data = await res.json();
        const text = Array.isArray(data.content) ? data.content.map((c) => c.text || '').join('').trim() : '';
        if (text) return { text, engine: model, anchorPlace: activeAnchor, transcript: effectiveQuery !== userQuery ? effectiveQuery : null };
      } catch (err) {
        clearTimeout(timer);
        lastError = err && err.name === 'AbortError' ? 'Délai dépassé (25s).' : 'Erreur réseau API.';
      }
    }
    return { error: `Impossible de joindre l'IA : ${lastError || 'vérifiez votre clé IA.'}` };
  }

  // 3. OpenAI / OpenRouter / Groq / DeepSeek / Alibaba Qwen / SiliconFlow / Zhipu GLM
  const compatDefaults = {
    openai: { urls: ['https://api.openai.com/v1/chat/completions'], fallbacks: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-4o'] },
    openrouter: {
      urls: ['https://openrouter.ai/api/v1/chat/completions'],
      fallbacks: [
        'z-ai/glm-5.3:free',
        'z-ai/glm-5.3',
        'openrouter/free'
      ]
    },
    groq: { urls: ['https://api.groq.com/openai/v1/chat/completions'], fallbacks: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'] },
    deepseek: { urls: ['https://api.deepseek.com/chat/completions'], fallbacks: ['deepseek-chat'] },
    qwen: { urls: ['https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions'], fallbacks: ['qwen-plus', 'qwen-turbo'] },
    siliconflow: { urls: ['https://api.siliconflow.cn/v1/chat/completions'], fallbacks: ['Qwen/Qwen2.5-7B-Instruct', 'THUDM/glm-4-9b-chat', 'deepseek-ai/DeepSeek-V3'] },
    zhipu: { urls: ['https://api.z.ai/api/paas/v4/chat/completions', 'https://open.bigmodel.cn/api/paas/v4/chat/completions'], fallbacks: ['glm-4.7-flash', 'glm-4.5-flash', 'glm-4-flash'] }
  }[provider.id] || { urls: ['https://api.openai.com/v1/chat/completions'], fallbacks: ['gpt-4.1-mini', 'gpt-4o-mini'] };

  const compatModels = chosenModel !== 'auto'
    ? Array.from(new Set([chosenModel, ...compatDefaults.fallbacks]))
    : Array.from(new Set([...detectedModels.map((m) => m.id).slice(0, 3), ...compatDefaults.fallbacks]));

  const messages = [
    { role: 'system', content: activeSystemPrompt },
    ...recentHistory.map((m) => ({
      role: m.role === 'model' ? 'assistant' : 'user',
      content: m.text
    })),
    { role: 'user', content: effectiveQuery }
  ];

  for (const endpointUrl of compatDefaults.urls) {
    for (const model of compatModels) {
      const isReasoningOai = provider.id === 'openai' && /^(o1|o3|o4|gpt-5)/i.test(model);
      const payload = isReasoningOai
        ? { model, max_completion_tokens: 1600, messages }
        : provider.id === 'openrouter'
          ? { model, temperature: 0.15, max_tokens: 2200, reasoning: { exclude: true, max_tokens: 200 }, messages }
          : { model, temperature: 0.15, max_tokens: 1200, messages };

      const reqHeaders = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`
      };
      if (provider.id === 'openrouter') {
        reqHeaders['HTTP-Referer'] = `${window.location.origin}${window.location.pathname}`;
        reqHeaders['X-Title'] = 'TravelApp';
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      try {
        const res = await fetch(endpointUrl, {
          method: 'POST',
          headers: reqHeaders,
          body: JSON.stringify(payload),
          signal: controller.signal
        });
        clearTimeout(timer);
        if (res.ok) {
          const data = await res.json();
          const text =
            data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content
              ? data.choices[0].message.content.trim()
              : '';
          const routedModel = (data && data.model) ? data.model : model;
          if (text) return { text, engine: routedModel, anchorPlace: activeAnchor, transcript: effectiveQuery !== userQuery ? effectiveQuery : null };
          lastError = 'Réponse vide du modèle.';
        } else {
          let errMsg = `HTTP ${res.status}`;
          try {
            const errJson = await res.json();
            if (errJson && errJson.error && errJson.error.message) {
              errMsg = `HTTP ${res.status} (${errJson.error.message.slice(0, 220)})`;
            }
          } catch {}
          lastError = errMsg;
        }
      } catch (err) {
        clearTimeout(timer);
        lastError = err && err.name === 'AbortError' ? 'Délai dépassé (25s).' : 'Erreur réseau API.';
      }
    }
  }
  return { error: `Impossible de joindre l'IA : ${lastError || 'vérifiez votre clé IA et votre connexion.'}` };
}

function appendAiMessage(role, rawText, engineLabel, anchorPlace = null) {
  if (!elAiMessages) return;
  const cityPlaces = getCityPlaces();
  const byId = new Map(cityPlaces.map((p) => [p.id, p]));
  const ref = getEffectiveUserCoords();
  const distOrigin = anchorPlace ? anchorPlace.coords : ref.coords;

  // Extract [[place-id]] references and replace them cleanly in displayed text
  const citedPlaces = [];
  const seenIds = new Set();
  const displayText = String(rawText || '')
    .replace(/\u2014/g, ' : ')
    .replace(/\u2013/g, '-')
    .replace(/\[\[([a-z0-9-]+)\]\]/gi, (full, pid) => {
      const found = byId.get(pid);
      if (found) {
        if (!seenIds.has(found.id)) {
          seenIds.add(found.id);
          citedPlaces.push(found);
        }
        return found.name;
      }
      return pid;
    });

  const wrapper = document.createElement('div');
  wrapper.className = `ai-msg ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'ai-bubble';
  bubble.textContent = displayText;
  wrapper.appendChild(bubble);

  if (role === 'assistant' && engineLabel) {
    const cap = document.createElement('div');
    cap.className = 'ai-model-caption';
    cap.textContent = `IA · ${engineLabel}`;
    wrapper.appendChild(cap);
  }

  if (role === 'assistant' && citedPlaces.length) {
    const cardsBox = document.createElement('div');
    cardsBox.className = 'ai-place-cards';
    citedPlaces.forEach((place) => {
      const km = haversineKm(distOrigin, place.coords);
      const dist = km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`;
      const st = getPlaceOpenStatus(place);
      const card = document.createElement('button');
      card.className = 'ai-place-card';
      card.innerHTML = `
        <div class="ai-place-card-main">
          <div class="ai-place-card-title">${escapeHtml(place.name)}</div>
          <div class="ai-place-card-meta">
            <span>${dist}</span>
            ${st ? `<span class="status-pill ${st.open ? 'open' : 'closed'}"><span class="status-dot"></span>${st.label}</span>` : ''}
            <span>${escapeHtml(place.type || '')}</span>
          </div>
        </div>
        <span class="ai-place-card-go">Voir →</span>
      `;
      card.addEventListener('click', () => {
        if (window.innerWidth <= 820) {
          aiState.returnOnDetailClose = true;
          aiState.activeBatchPlaces = citedPlaces;
          toggleAiPanel(false);
        } else {
          aiState.returnOnDetailClose = false;
          aiState.activeBatchPlaces = [];
        }
        selectPlace(place);
      });
      cardsBox.appendChild(card);
    });
    wrapper.appendChild(cardsBox);

    if (citedPlaces.length >= 2) {
      const fitBtn = document.createElement('button');
      fitBtn.className = 'ai-route-all-btn';
      fitBtn.textContent = `Cadrer ces ${citedPlaces.length} lieux sur la carte`;
      fitBtn.addEventListener('click', () => {
        const bounds = new maplibregl.LngLatBounds();
        citedPlaces.forEach((p) => bounds.extend(p.coords));
        const isDesktop = window.innerWidth > 820;
        if (!isDesktop) {
          toggleAiPanel(false);
        }
        map.fitBounds(bounds, {
          padding: { top: 80, bottom: 80, left: isDesktop ? 390 : 35, right: isDesktop ? 450 : 50 },
          maxZoom: 15.2,
          pitch: state.is3D ? 50 : 0,
          duration: 900
        });
      });
      wrapper.appendChild(fitBtn);
    }
  }

  elAiMessages.appendChild(wrapper);
  elAiMessages.scrollTop = elAiMessages.scrollHeight;
}

function getAiChatStorageKey() {
  return `travelapp_ai_chat_${state.activeCity}`;
}

function saveAiHistory() {
  try {
    localStorage.setItem(getAiChatStorageKey(), JSON.stringify(aiState.history.slice(-20)));
  } catch {}
}

function loadAiHistoryForCity() {
  if (!elAiMessages) return;
  elAiMessages.innerHTML = '';
  aiState.history = [];
  try {
    const raw = localStorage.getItem(getAiChatStorageKey());
    if (raw) {
      const saved = JSON.parse(raw);
      if (Array.isArray(saved) && saved.length) {
        aiState.history = saved.slice(-20);
        aiState.history.forEach((m) => {
          appendAiMessage(m.role === 'model' ? 'assistant' : 'user', m.text);
        });
        return;
      }
    }
  } catch {}
  initAiWelcome();
}

function initAiWelcome() {
  if (!elAiMessages || elAiMessages.children.length > 0) return;
  const cityLabel = state.activeCity === 'paris' ? 'Paris' : state.activeCity === 'seoul' ? 'Séoul' : 'Shanghai';
  const hasKey = Boolean(getGeminiKey());
  appendAiMessage(
    'assistant',
    `Bonjour ! Je suis calé sur ${cityLabel} avec tous vos lieux, leurs horaires, les prix en monnaie locale + euros et votre position. Demandez-moi quoi faire maintenant, un resto ouvert, du shopping ou un enchaînement de plusieurs endroits.${hasKey ? '' : ' Cliquez sur « Clé IA » en haut pour coller votre clé API et activer l\'Assistant.'}`
  );
}

function toggleAiPanel(forceOpen) {
  aiState.open = typeof forceOpen === 'boolean' ? forceOpen : !aiState.open;
  if (elAiPanel) elAiPanel.classList.toggle('hidden', !aiState.open);
  if (elAiToggle) elAiToggle.classList.toggle('active', aiState.open);
  if (elMobileAi) elMobileAi.classList.toggle('active', aiState.open);
  if (elDetailCard) {
    elDetailCard.classList.toggle('beside-ai', Boolean(aiState.open && window.innerWidth > 820));
  }
  if (aiState.open) {
    aiState.returnOnDetailClose = false;
    elSidebar.classList.remove('open');
    if (elWalkHud && state.walkMode) elWalkHud.classList.add('hidden');
    syncAiBadge();
    if (elAiMessages && elAiMessages.children.length === 0) {
      loadAiHistoryForCity();
    }
  } else if (state.walkMode && elWalkHud) {
    elWalkHud.classList.remove('hidden');
  }
}

async function handleAiSubmit(queryText) {
  const q = String(queryText || '').trim();
  if (!q || aiState.busy) return;

  if (!getGeminiKey() && !getBackupAiKey()) {
    if (elAiSettingsBox) elAiSettingsBox.classList.remove('hidden');
    appendAiMessage('user', q);
    appendAiMessage('assistant', 'Aucune clé IA n\'est enregistrée sur cet appareil. Collez votre clé dans « Clé IA » juste au-dessus puis réessayez.');
    return;
  }

  aiState.busy = true;
  if (elAiSendBtn) elAiSendBtn.disabled = true;
  appendAiMessage('user', q);

  const thinking = document.createElement('div');
  thinking.className = 'ai-msg assistant';
  thinking.innerHTML = '<div class="ai-bubble" style="color:#86868b;">Réflexion de l\'IA en cours...</div>';
  elAiMessages.appendChild(thinking);
  elAiMessages.scrollTop = elAiMessages.scrollHeight;

  const result = await callGeminiWithHarness(q);
  thinking.remove();

  if (result && result.text) {
    aiState.history.push({ role: 'user', text: q });
    aiState.history.push({ role: 'model', text: result.text });
    saveAiHistory();
    appendAiMessage('assistant', result.text, result.engine, result.anchorPlace || null);
  } else {
    appendAiMessage('assistant', (result && result.error) || 'Erreur lors de la réponse de l\'IA. Vérifiez votre clé IA et votre connexion.');
  }

  aiState.busy = false;
  if (elAiSendBtn) elAiSendBtn.disabled = false;
}

if (elAiToggle) elAiToggle.addEventListener('click', () => toggleAiPanel());
if (elMobileAi) elMobileAi.addEventListener('click', () => toggleAiPanel());
if (elAiClose) elAiClose.addEventListener('click', () => toggleAiPanel(false));

if (elAiClear) {
  elAiClear.addEventListener('click', () => {
    aiState.history = [];
    try { localStorage.removeItem(getAiChatStorageKey()); } catch {}
    if (elAiMessages) elAiMessages.innerHTML = '';
    initAiWelcome();
  });
}

if (elAiSettingsBtn && elAiSettingsBox) {
  elAiSettingsBtn.addEventListener('click', () => {
    const opening = elAiSettingsBox.classList.contains('hidden');
    elAiSettingsBox.classList.toggle('hidden');
    syncAiBadge();
    if (opening) {
      const k = getGeminiKey();
      if (k) fetchAvailableModelsForKey(k);
      else renderAiModelDropdown();
    }
  });
}

if (elAiModelSelect) {
  elAiModelSelect.addEventListener('change', () => {
    setSelectedAiModel(elAiModelSelect.value);
    showToast(
      elAiModelSelect.value === 'auto'
        ? 'Modèle en détection automatique.'
        : `Modèle sélectionné : ${elAiModelSelect.value}`,
      2400
    );
  });
}

if (elAiKeySave && elAiKeyInput) {
  elAiKeySave.addEventListener('click', async () => {
    const val = sanitizeAiKey(elAiKeyInput.value);
    if (!val) {
      showToast('Collez une clé IA valide.', 2600);
      return;
    }
    const prev = getGeminiKey();
    localStorage.setItem(GEMINI_KEY_STORAGE, val);
    if (prev !== val) {
      setSelectedAiModel('auto');
    }
    syncAiBadge();
    const list = await fetchAvailableModelsForKey(val, true);
    showToast(
      list.length
        ? `Clé IA enregistrée (${list.length} modèles détectés).`
        : 'Clé IA enregistrée sur cet appareil.',
      3000
    );
  });
}

if (elAiBackupKeySave && elAiBackupKeyInput) {
  elAiBackupKeySave.addEventListener('click', () => {
    const val = sanitizeAiKey(elAiBackupKeyInput.value);
    if (!val) {
      localStorage.removeItem(AI_BACKUP_KEY_STORAGE);
      aiState.preferBackupInChina = false;
      syncAiBadge();
      showToast('Clé de secours effacée.', 2200);
      return;
    }
    localStorage.setItem(AI_BACKUP_KEY_STORAGE, val);
    syncAiBadge();
    showToast('Clé de secours Chine enregistrée !', 2800);
  });
}

if (elAiBackupProviderSelect) {
  elAiBackupProviderSelect.addEventListener('change', () => {
    localStorage.setItem(AI_BACKUP_PROVIDER_STORAGE, elAiBackupProviderSelect.value || 'auto');
    showToast('Fournisseur de secours mis à jour.', 2000);
  });
}

if (elAiForceBackupToggle) {
  elAiForceBackupToggle.addEventListener('change', () => {
    if (elAiForceBackupToggle.checked && !getBackupAiKey()) {
      elAiForceBackupToggle.checked = false;
      showToast('Enregistrez d\'abord une clé de secours.', 2400);
      return;
    }
    localStorage.setItem(AI_FORCE_BACKUP_STORAGE, elAiForceBackupToggle.checked ? '1' : '0');
    syncAiBadge();
    showToast(
      elAiForceBackupToggle.checked
        ? 'Mode test : clé de secours utilisée seule.'
        : 'Retour à la clé principale (secours auto en Chine).',
      2600
    );
  });
}

if (elAiKeyDelete) {
  elAiKeyDelete.addEventListener('click', () => {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
    localStorage.removeItem(AI_BACKUP_KEY_STORAGE);
    localStorage.removeItem(AI_BACKUP_PROVIDER_STORAGE);
    localStorage.removeItem(AI_FORCE_BACKUP_STORAGE);
    setSelectedAiModel('auto');
    aiState.availableModels = [];
    aiState.modelsLoadedForKey = '';
    aiState.preferBackupInChina = false;
    renderAiModelDropdown();
    if (elAiKeyInput) elAiKeyInput.value = '';
    if (elAiBackupKeyInput) elAiBackupKeyInput.value = '';
    syncAiBadge();
    showToast('Clés IA supprimées.', 2600);
  });
}

if (elAiShareLinkBtn) {
  elAiShareLinkBtn.addEventListener('click', async () => {
    const k = getGeminiKey();
    const bk = getBackupAiKey();
    const bp = getBackupAiProvider();
    if (!k && !bk) {
      showToast('Enregistrez d\'abord votre clé IA.', 2600);
      return;
    }
    const base = `${window.location.origin}${window.location.pathname}`;
    const hashParts = [];
    if (k) hashParts.push(`key=${encodeURIComponent(k)}`);
    if (bk) hashParts.push(`backup=${encodeURIComponent(bk)}`);
    if (bk && bp && bp !== 'auto') hashParts.push(`bprov=${encodeURIComponent(bp)}`);
    const link = `${base}#${hashParts.join('&')}`;
    try {
      await navigator.clipboard.writeText(link);
      showToast('Lien privé copié ! Envoyez-le à votre ami par message.', 3500);
    } catch {
      showToast('Impossible de copier automatiquement.', 3000);
    }
  });
}

elAiSuggestBtns.forEach((btn) => {
  btn.addEventListener('click', () => handleAiSubmit(btn.dataset.prompt));
});

if (elAiForm && elAiInput) {
  elAiForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isRecordingVoice && mediaRec && mediaRec.state !== 'inactive') {
      stopAllVoiceRecording();
      return;
    }
    const val = elAiInput.value;
    if (isRecordingVoice || speechRec) {
      stopAllVoiceRecording(true);
    }
    voiceBaseText = '';
    voiceCommittedText = '';
    elAiInput.value = '';
    elAiInput.blur();
    // Guard against late iOS keyboard dictation or speech buffer flush right after submit
    const sentTrim = val.trim();
    if (sentTrim) {
      setTimeout(() => {
        if (!isRecordingVoice && elAiInput && elAiInput.value.trim() === sentTrim) {
          elAiInput.value = '';
        }
      }, 160);
    }
    handleAiSubmit(val);
  });
}

// Voice Input for Assistant (continuous manual-stop speech recognition + audio recorder for iOS PWA)
let speechRec = null;
let mediaRec = null;
let mediaStream = null;
let audioChunks = [];
let isRecordingVoice = false;
let voiceManualStop = false;
let voiceSessionId = 0;
let voiceBaseText = '';
let voiceCommittedText = '';

function setMicVisual(active, mode = 'speech') {
  isRecordingVoice = active;
  if (elAiMicBtn) {
    elAiMicBtn.classList.toggle('recording', active);
    elAiMicBtn.innerHTML = active
      ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="5" width="14" height="14" rx="2"></rect></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="11" rx="3"></rect><path d="M5 10a7 7 0 0 0 14 0"></path><line x1="12" y1="17" x2="12" y2="21"></line><line x1="9" y1="21" x2="15" y2="21"></line></svg>';
  }
  if (elAiInput) {
    elAiInput.placeholder = active
      ? mode === 'media'
        ? 'Enregistrement... Prenez votre temps, puis ■ pour envoyer'
        : 'Écoute active... Prenez votre temps, puis ■ ou envoyer'
      : 'Parlez ou écrivez votre question...';
  }
}

function stopAllVoiceRecording(discardLateResults = false) {
  voiceManualStop = true;
  if (discardLateResults) {
    voiceSessionId += 1;
    voiceBaseText = '';
    voiceCommittedText = '';
  }
  if (speechRec) {
    const recToStop = speechRec;
    speechRec = null;
    if (discardLateResults) {
      recToStop.onresult = null;
      recToStop.onend = null;
      recToStop.onerror = null;
      try { recToStop.abort(); } catch {}
    } else {
      try { recToStop.stop(); } catch {}
    }
    setMicVisual(false);
    if (!discardLateResults && elAiInput) elAiInput.focus();
    return;
  }
  if (mediaRec && mediaRec.state !== 'inactive') {
    // Do NOT stop mediaStream tracks before onstop fires on iOS Safari, otherwise the audio buffer is lost!
    setMicVisual(false);
    try {
      mediaRec.requestData && mediaRec.requestData();
    } catch {}
    try {
      mediaRec.stop();
    } catch {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
      }
      mediaRec = null;
    }
    return;
  }
  if (mediaStream) {
    mediaStream.getTracks().forEach((t) => t.stop());
    mediaStream = null;
  }
  setMicVisual(false);
}

async function handleVoiceAudioBlob(blob, mimeType) {
  if (!blob || blob.size < 200) {
    showToast('Vocal trop court ou vide : parlez 2 secondes puis appuyez sur ■.', 3500);
    return;
  }
  if (!getGeminiKey()) {
    showToast('Ajoutez votre clé dans Clé IA pour envoyer un vocal directement.', 3800);
    return;
  }
  if (aiState.busy) return;
  aiState.busy = true;
  if (elAiSendBtn) elAiSendBtn.disabled = true;
  appendAiMessage('user', 'Message vocal envoyé');
  const lastUserBubble = elAiMessages ? elAiMessages.querySelector('.ai-msg.user:last-of-type .ai-bubble') : null;

  const thinking = document.createElement('div');
  thinking.className = 'ai-msg assistant';
  thinking.innerHTML = '<div class="ai-bubble" style="color:#86868b;">Écoute de votre vocal...</div>';
  elAiMessages.appendChild(thinking);
  elAiMessages.scrollTop = elAiMessages.scrollHeight;

  try {
    const base64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || '');
        const idx = res.indexOf(',');
        resolve(idx >= 0 ? res.slice(idx + 1) : res);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    const cleanMime = (mimeType || blob.type || 'audio/mp4').split(';')[0] || 'audio/mp4';
    const result = await callGeminiWithHarness('', { base64, mimeType: cleanMime, blob }, (liveTx) => {
      if (liveTx && lastUserBubble) lastUserBubble.textContent = liveTx;
    });
    thinking.remove();
    if (result && result.text) {
      const userTextForHistory = result.transcript || '(Message vocal)';
      if (result.transcript && lastUserBubble) {
        lastUserBubble.textContent = result.transcript;
      }
      aiState.history.push({ role: 'user', text: userTextForHistory });
      aiState.history.push({ role: 'model', text: result.text });
      saveAiHistory();
      appendAiMessage('assistant', result.text, result.engine, result.anchorPlace || null);
    } else {
      appendAiMessage('assistant', (result && result.error) || 'Je n\'ai pas réussi à traiter l\'audio. Vérifiez votre clé IA ou utilisez le micro du clavier iPhone.');
    }
  } catch {
    thinking.remove();
    appendAiMessage('assistant', 'Erreur lors de la lecture du vocal. Réessayez.');
  }

  aiState.busy = false;
  if (elAiSendBtn) elAiSendBtn.disabled = false;
}

async function startMediaRecorderFallback() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
    showToast('Micro indisponible ici : utilisez le micro du clavier de votre iPhone.', 3500);
    return;
  }
  try {
    voiceManualStop = false;
    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const preferred = ['audio/mp4', 'audio/aac', 'audio/webm;codecs=opus', 'audio/webm'];
    const mimeType = preferred.find((m) => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) || '';
    audioChunks = [];
    mediaRec = mimeType ? new MediaRecorder(mediaStream, { mimeType }) : new MediaRecorder(mediaStream);
    mediaRec.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) audioChunks.push(ev.data);
    };
    mediaRec.onstop = () => {
      const finalType = mimeType || (audioChunks[0] && audioChunks[0].type) || 'audio/mp4';
      const blob = new Blob(audioChunks, { type: finalType });
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
        mediaStream = null;
      }
      mediaRec = null;
      setMicVisual(false);
      handleVoiceAudioBlob(blob, finalType);
    };
    mediaRec.start(250);
    setMicVisual(true, 'media');
    showToast('Micro actif : prenez votre temps, puis appuyez sur ■ pour envoyer.', 2800);
  } catch {
    setMicVisual(false);
    showToast('Accès micro refusé. Autorisez le micro dans Safari ou utilisez le micro du clavier.', 3600);
  }
}

function startContinuousSpeechSession(SpeechRec) {
  try {
    const mySession = voiceSessionId;
    const rec = new SpeechRec();
    rec.lang = 'fr-FR';
    rec.interimResults = true;
    rec.continuous = true;
    speechRec = rec;
    let sessionFinal = '';

    rec.onstart = () => {
      if (mySession === voiceSessionId && !voiceManualStop) setMicVisual(true, 'speech');
    };
    rec.onresult = (event) => {
      if (mySession !== voiceSessionId || voiceManualStop) return;
      let finals = '';
      let interim = '';
      for (let i = 0; i < event.results.length; i++) {
        const txt = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finals += txt;
        } else {
          interim += txt;
        }
      }
      sessionFinal = finals;
      const combined = [voiceBaseText, voiceCommittedText, finals, interim].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      if (elAiInput) elAiInput.value = combined;
    };
    rec.onerror = (ev) => {
      if (mySession !== voiceSessionId) return;
      // Ignore harmless silence/no-speech pauses while the user is thinking
      if (ev && (ev.error === 'no-speech' || ev.error === 'aborted')) {
        return;
      }
      voiceManualStop = true;
      speechRec = null;
      setMicVisual(false);
      if (getGeminiKey() && !isForceBackupEnabled()) {
        startMediaRecorderFallback();
      } else {
        showToast('Micro bloqué : utilisez le micro du clavier ou ajoutez votre clé IA.', 3400);
      }
    };
    rec.onend = () => {
      if (mySession !== voiceSessionId) return;
      if (sessionFinal.trim()) {
        voiceCommittedText = [voiceCommittedText, sessionFinal.trim()].filter(Boolean).join(' ').trim();
      }
      // Browser stopped due to a pause/hesitation: automatically keep listening until manual stop!
      if (isRecordingVoice && !voiceManualStop) {
        setTimeout(() => {
          if (mySession === voiceSessionId && isRecordingVoice && !voiceManualStop) {
            startContinuousSpeechSession(SpeechRec);
          }
        }, 120);
        return;
      }
      speechRec = null;
      setMicVisual(false);
    };
    rec.start();
    return true;
  } catch {
    speechRec = null;
    return false;
  }
}

function toggleVoiceInput() {
  if (isRecordingVoice) {
    stopAllVoiceRecording();
    return;
  }

  // On iPhone/iPad (Safari or Home-Screen PWA), MediaRecorder -> AI audio is far more reliable than webkitSpeechRecognition!
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (isIOS && getGeminiKey() && !isForceBackupEnabled()) {
    startMediaRecorderFallback();
    return;
  }

  if (SpeechRec) {
    voiceSessionId += 1;
    voiceManualStop = false;
    voiceBaseText = elAiInput ? elAiInput.value.trim() : '';
    voiceCommittedText = '';
    setMicVisual(true, 'speech');
    if (startContinuousSpeechSession(SpeechRec)) {
      showToast('Micro actif : prenez votre temps, il ne coupe plus tout seul.', 2600);
      return;
    }
    setMicVisual(false);
  }

  startMediaRecorderFallback();
}

if (elAiMicBtn) elAiMicBtn.addEventListener('click', toggleVoiceInput);

// Register PWA Service Worker for offline metro + places access
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// Boot
resolveGeminiKeyFromHash();
syncAiBadge();
refreshLiveFxRates();
loadAllData().then(() => {
  const params = new URLSearchParams(window.location.search);
  if (params.get('nearby') === '1') {
    activateNearbyMode();
  }
});
