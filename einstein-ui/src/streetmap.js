// Zoomable Twin Cities street map (Leaflet) with SUV vehicle markers.
// Streets and water are drawn in the browser from mapdata.json, so no map account or tile service is needed.
import L from 'leaflet';

const CITIES = [['Minneapolis', 44.9778, -93.265], ['St. Paul', 44.9537, -93.09], ['Bloomington', 44.8408, -93.2983], ['Edina', 44.8897, -93.3501], ['St. Louis Park', 44.9483, -93.348], ['Richfield', 44.8833, -93.283], ['Roseville', 45.0061, -93.1566], ['Eden Prairie', 44.8547, -93.4708], ['Minnetonka', 44.9212, -93.4687], ['Plymouth', 45.0105, -93.4555], ['Maple Grove', 45.0725, -93.4558], ['Brooklyn Park', 45.0941, -93.3563], ['Coon Rapids', 45.1732, -93.303], ['Blaine', 45.1608, -93.2349], ['Woodbury', 44.9239, -92.9594], ['Eagan', 44.8041, -93.1669], ['Burnsville', 44.7677, -93.2777], ['Lakeville', 44.6497, -93.2427], ['Shakopee', 44.7974, -93.5273], ['Chaska', 44.7894, -93.6022], ['Stillwater', 45.0564, -92.806]];
const CELL = 1 / 16; // index cell size in world units (the whole world is 256 units wide at zoom 0)
const world = (lat, lng) => { const s = Math.sin((lat * Math.PI) / 180); return [((lng + 180) / 360) * 256, (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256]; };

function shape(delta) {
  const p = new Float64Array(delta.length); let y = 0, x = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < delta.length; i += 2) {
    y += delta[i]; x += delta[i + 1];
    const [wx, wy] = world(y / 1e5, x / 1e5); p[i] = wx; p[i + 1] = wy;
    x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy);
  }
  return { p, x0, y0, x1, y1 };
}
function indexOf(shapes) {
  const cells = new Map();
  shapes.forEach((s, n) => {
    for (let cx = Math.floor(s.x0 / CELL); cx <= Math.floor(s.x1 / CELL); cx++) for (let cy = Math.floor(s.y0 / CELL); cy <= Math.floor(s.y1 / CELL); cy++) {
      const key = `${cx},${cy}`; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(n);
    }
  });
  return (x0, y0, x1, y1) => {
    const found = new Set();
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) for (const n of cells.get(`${cx},${cy}`) || []) found.add(n);
    return [...found].sort((a, b) => a - b).map((n) => shapes[n]).filter((s) => s.x1 >= x0 && s.x0 <= x1 && s.y1 >= y0 && s.y0 <= y1);
  };
}
let loading = null;
function mapData() {
  loading ||= fetch('mapdata.json').then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); }).then((d) => {
    const layer = (list) => indexOf(list.map(([n, delta]) => Object.assign(shape(delta), { name: d.names[n] || '' })));
    return { m: layer(d.roads.m), a: layer(d.roads.a), l: layer(d.roads.l), lakes: indexOf(d.lakes.map(shape)), counties: d.counties.map(([name, delta]) => Object.assign(shape(delta), { name })) };
  }).catch((e) => { loading = null; throw e; });
  return loading;
}

function drawTile(canvas, data, coords) {
  const ratio = Math.min(2, window.devicePixelRatio || 1), z = coords.z, k = 2 ** z, M = 100;
  canvas.width = canvas.height = 256 * ratio;
  const g = canvas.getContext('2d'); g.scale(ratio, ratio); g.translate(-coords.x * 256, -coords.y * 256);
  const x0 = (coords.x * 256 - M) / k, y0 = (coords.y * 256 - M) / k, x1 = ((coords.x + 1) * 256 + M) / k, y1 = ((coords.y + 1) * 256 + M) / k;
  const trace = (s) => { g.moveTo(s.p[0] * k, s.p[1] * k); for (let i = 2; i < s.p.length; i += 2) g.lineTo(s.p[i] * k, s.p[i + 1] * k); };
  g.fillStyle = '#f2efe9'; g.fillRect(coords.x * 256, coords.y * 256, 256, 256);
  g.lineJoin = g.lineCap = 'round';
  g.fillStyle = '#aad3df'; g.beginPath(); for (const s of data.lakes(x0, y0, x1, y1)) { trace(s); g.closePath(); } g.fill('evenodd');
  const roads = (list, width, color) => { if (!list.length || width <= 0) return; g.beginPath(); list.forEach(trace); g.lineWidth = width; g.strokeStyle = color; g.stroke(); };
  const local = z >= 13 ? data.l(x0, y0, x1, y1) : [], art = data.a(x0, y0, x1, y1), mot = data.m(x0, y0, x1, y1);
  const lw = z >= 17 ? 10 : z >= 16 ? 7 : z >= 15 ? 4.5 : z >= 14 ? 2.4 : 1.2, aw = z >= 17 ? 14 : z >= 15 ? 8 : z >= 13 ? 4 : z >= 11 ? 1.8 : 0.9, mw = z >= 17 ? 18 : z >= 15 ? 11 : z >= 13 ? 6 : z >= 11 ? 3.5 : 2;
  if (z >= 15) roads(local, lw + 2, '#cfc9c0');
  roads(local, lw, z >= 14 ? '#ffffff' : '#d9d4cb');
  if (z >= 13) roads(art, aw + 2, '#c9a94f');
  roads(art, aw, z >= 13 ? '#fbe29a' : '#cfae55');
  if (z >= 13) roads(mot, mw + 2, '#b9603a');
  roads(mot, mw, '#ee9a6b');
  g.setLineDash([7, 4]); g.lineWidth = 2; g.strokeStyle = '#7b2fbf'; g.beginPath(); data.counties.forEach(trace); g.stroke(); g.setLineDash([]);

  // Labels are placed from map positions only, so neighbouring tiles draw the same label in the same place.
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const used = new Set();
  const write = (text, x, y, angle, size, color, bold) => {
    g.save(); g.translate(x, y); g.rotate(angle); g.font = `${bold ? 700 : 500} ${size}px system-ui, sans-serif`;
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.strokeText(text, 0, 0); g.fillStyle = color; g.fillText(text, 0, 0); g.restore();
  };
  const label = (list, size, color, spacing) => {
    for (const s of list) {
      if (!s.name) continue;
      let best = 0, at = null;
      for (let i = 2; i < s.p.length; i += 2) { const dx = (s.p[i] - s.p[i - 2]) * k, dy = (s.p[i + 1] - s.p[i - 1]) * k, d = Math.hypot(dx, dy); if (d > best) { best = d; at = [(s.p[i] + s.p[i - 2]) * k / 2, (s.p[i + 1] + s.p[i - 1]) * k / 2, Math.atan2(dy, dx)]; } }
      if (!at || (s.x1 - s.x0 + s.y1 - s.y0) * k < s.name.length * size * 0.5) continue;
      const cell = `${s.name}|${Math.floor(at[0] / spacing)}|${Math.floor(at[1] / spacing)}`; if (used.has(cell)) continue; used.add(cell);
      let a = at[2]; if (a > Math.PI / 2) a -= Math.PI; if (a < -Math.PI / 2) a += Math.PI;
      write(s.name, at[0], at[1], a, size, color, false);
    }
  };
  if (z >= 10) label(mot, 11, '#6b2e12', 420);
  if (z >= 13) label(art, 11, '#4d3d0a', 300);
  if (z >= 15) label(local, 11, '#44413c', 220);
  if (z <= 14) for (const [name, lat, lng] of CITIES) { const [x, y] = world(lat, lng); if (x >= x0 && x <= x1 && y >= y0 && y <= y1) write(name, x * k, y * k, 0, z >= 12 ? 15 : z >= 11 ? 12 : 11, '#333', true); }
  if (z <= 10) for (const c of data.counties) write(`${c.name} County`, ((c.x0 + c.x1) / 2) * k, ((c.y0 + c.y1) / 2) * k + 14, 0, 11, '#5a2290', false);
}
const Streets = L.GridLayer.extend({
  createTile(coords, done) {
    const canvas = document.createElement('canvas'); canvas.style.width = canvas.style.height = '256px';
    mapData().then((data) => { drawTile(canvas, data, coords); done(null, canvas); }, (e) => { this.fire('dataerror'); done(e, canvas); });
    return canvas;
  },
});

/** Overhead view of an SUV, nose up, with the Anamora mark on the roof. */
const suv = (color) => `<svg viewBox="0 0 40 72" aria-hidden="true">
<g fill="#222"><rect x="1" y="11" width="7" height="13" rx="3"/><rect x="32" y="11" width="7" height="13" rx="3"/><rect x="1" y="49" width="7" height="13" rx="3"/><rect x="32" y="49" width="7" height="13" rx="3"/></g>
<path d="M5 24 L0 22 V27 L5 28 Z M35 24 L40 22 V27 L35 28 Z" fill="${color}" stroke="#fff" stroke-width="1"/>
<rect x="4" y="2" width="32" height="68" rx="11" fill="${color}" stroke="#fff" stroke-width="2.5"/>
<path d="M8 23 Q20 17 32 23 L30 30 H10 Z" fill="#1f2a37"/><rect x="10" y="60" width="20" height="5" rx="2" fill="#1f2a37"/>
<rect x="7.5" y="31" width="25" height="27" rx="4" fill="#fff"/>
<image href="assets/anamora-mark.png" x="9" y="36" width="22" height="14.5"/>
<g fill="#ffe9a8"><rect x="9" y="4" width="6" height="3" rx="1.5"/><rect x="25" y="4" width="6" height="3" rx="1.5"/></g></svg>`;

export function streetMap(el, label) {
  const map = L.map(el, { minZoom: 9, maxZoom: 18, zoomSnap: 0.5, wheelPxPerZoomLevel: 90, maxBounds: [[44.2, -94.5], [45.7, -92.2]] }).setView([44.95, -93.27], 11);
  el.setAttribute('aria-label', label); el.setAttribute('role', 'region');
  map.attributionControl.setPrefix(false).addAttribution('Streets: U.S. Census Bureau TIGER/Line 2024. Routes © OpenStreetMap contributors');
  const streets = new Streets({ tileSize: 256, keepBuffer: 2, updateWhenZooming: false });
  streets.on('dataerror', () => { el.classList.add('nostreets'); }).addTo(map);
  const stopLayer = L.layerGroup().addTo(map), vehicles = new Map();
  map.on('zoomend', () => el.classList.toggle('far', map.getZoom() < 10.5)); // client names would pile up far out
  let pending = null;
  const sized = () => el.clientWidth > 0 && el.clientHeight > 0;
  function fit(points, maxZoom = 15) {
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng]));
    if (!sized()) { pending = [points, maxZoom]; return; }
    map.invalidateSize(); map.fitBounds(bounds.pad(0.08), { maxZoom, animate: false });
  }
  const watch = new ResizeObserver(() => { if (!sized()) return; map.invalidateSize(); if (pending) { const [p, z] = pending; pending = null; fit(p, z); } });
  watch.observe(el);
  return {
    map, fit,
    fitArea: () => mapData().then((d) => { const b = d.counties.reduce((a, c) => [Math.min(a[0], c.x0), Math.min(a[1], c.y0), Math.max(a[2], c.x1), Math.max(a[3], c.y1)], [Infinity, Infinity, -Infinity, -Infinity]); const ll = (x, y) => map.unproject([x, y], 0); const nw = ll(b[0], b[1]), se = ll(b[2], b[3]); fit([nw, se]); }),
    contains: (p) => map.getBounds().contains([p.lat, p.lng]),
    setStops(stops) {
      stopLayer.clearLayers();
      for (const s of stops) {
        const depot = s.id === 'depot';
        L.marker([s.lat, s.lng], { icon: L.divIcon({ className: depot ? 'stopicon depot' : 'stopicon', iconSize: depot ? [16, 16] : [12, 12] }), title: depot ? `Depot, ${s.address}` : s.name, keyboard: false })
          .bindTooltip(s.name, { permanent: true, direction: depot ? 'bottom' : 'right', offset: depot ? [0, 6] : [6, 0], className: 'stoplabel stopname' }).addTo(stopLayer);
      }
    },
    /** list: {id, name, color, lat, lng, heading, faded, shift}. Vehicles not listed are removed. */
    setVehicles(list) {
      for (const [id, m] of vehicles) if (!list.some((v) => v.id === id)) { m.remove(); vehicles.delete(id); }
      for (const v of list) {
        let m = vehicles.get(v.id);
        if (!m) {
          m = L.marker([v.lat, v.lng], { icon: L.divIcon({ className: 'suvicon', iconSize: [30, 54], html: `<div class="suv">${suv(v.color)}</div>` }), title: v.name, zIndexOffset: 1000 })
            .bindTooltip(v.name, { direction: 'top', offset: [0, -24], className: 'stoplabel' }).addTo(map);
          vehicles.set(v.id, m);
        }
        m.setLatLng([v.lat, v.lng]);
        const el_ = m.getElement().firstChild;
        el_.style.transform = `translateX(${v.shift || 0}px) rotate(${Math.round(v.heading)}deg)`;
        el_.style.opacity = v.faded ? 0.45 : 1;
      }
    },
    destroy() { watch.disconnect(); map.remove(); },
  };
}
