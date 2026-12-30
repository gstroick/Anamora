"""Build the simulation's map data for the seven-county Twin Cities service area:
public/mapdata.json (streets and water, U.S. Census TIGER/Line 2024, public domain) and
src/routes.js (driving routes from the OSRM demo server, (c) OpenStreetMap contributors, ODbL).
Needs: pip install pyshp. Run once: python3 tools/build_map.py  (downloads are cached in /tmp/tiger)."""
import io, json, math, os, time, urllib.request, zipfile, shapefile
UA = {'User-Agent': 'einstein-map-build/1.0'}
os.makedirs('/tmp/tiger', exist_ok=True)
BASE = 'https://www2.census.gov/geo/tiger/'
COUNTIES = {'003': 'Anoka', '019': 'Carver', '037': 'Dakota', '053': 'Hennepin', '123': 'Ramsey', '139': 'Scott', '163': 'Washington'}
def fetch(path):
    local = '/tmp/tiger/' + path.split('/')[-1]
    if not os.path.exists(local): urllib.request.urlretrieve(BASE + path, local)
    z = zipfile.ZipFile(local); stem = local.split('/')[-1][:-4]
    return shapefile.Reader(**{e: io.BytesIO(z.read(f'{stem}.{e}')) for e in ('shp', 'shx', 'dbf')}, encoding='latin-1')
def get(url):
    r = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90)); time.sleep(1); return r
def dp(pts, tol):  # Douglas-Peucker on (lat, lng) with longitude scaled
    if len(pts) < 3: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); ay, ax = pts[a]; by, bx = pts[b]; dx, dy = (bx - ax) * .707, by - ay; L = dx * dx + dy * dy
        best, bi = tol * tol, None
        for i in range(a + 1, b):
            py, px = (pts[i][0] - ay), (pts[i][1] - ax) * .707
            t = max(0, min(1, (px * dx + py * dy) / L)) if L else 0
            d = (px - t * dx) ** 2 + (py - t * dy) ** 2
            if d > best: best, bi = d, i
        if bi is not None: keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]
def pack(pts):  # integer deltas of 1e-5 degrees
    out, py, px = [], 0, 0
    for lat, lng in pts:
        y, x = round(lat * 1e5), round(lng * 1e5); out += [y - py, x - px]; py, px = y, x
    return out
def parts(shape):  # a shape's rings or lines as (lat, lng)
    ends = list(shape.parts) + [len(shape.points)]
    return [[(y, x) for x, y in shape.points[a:b]] for a, b in zip(ends, ends[1:])]

names = []
index = {}
def nid(n):
    if not n: return -1
    if n not in index: index[n] = len(names); names.append(n)
    return index[n]
roads = {'m': [], 'a': [], 'l': []}; lakes = []
for fips in COUNTIES:
    for rec in fetch(f'TIGER2024/ROADS/tl_2024_27{fips}_roads.zip').iterShapeRecords():
        code, name = rec.record['MTFCC'], rec.record['FULLNAME']
        if code not in ('S1100', 'S1200', 'S1400'): continue
        arterial = any(k in name for k in ('Co Rd', 'County Road', 'Co Hwy', 'State Hwy', 'US Hwy'))
        cls = 'm' if code == 'S1100' else 'a' if code == 'S1200' or arterial else 'l'
        for line in parts(rec.shape):
            roads[cls].append([nid(name), pack(dp(line, .00012 if cls != 'l' else .00009))])
    for rec in fetch(f'TIGER2024/AREAWATER/tl_2024_27{fips}_areawater.zip').iterShapeRecords():
        if rec.record['AWATER'] < 60000: continue
        lakes += [pack(dp(r, .00025)) for r in parts(rec.shape) if len(r) > 3]
counties = []
for rec in fetch('GENZ2024/shp/cb_2024_us_county_500k.zip').iterShapeRecords():
    if rec.record['STATEFP'] == '27' and rec.record['COUNTYFP'] in COUNTIES:
        counties.append([COUNTIES[rec.record['COUNTYFP']], pack(dp(parts(rec.shape)[0], .0006))])
json.dump({'names': names, 'roads': roads, 'lakes': lakes, 'counties': counties}, open('public/mapdata.json', 'w'), separators=(',', ':'))
print({k: len(v) for k, v in roads.items()}, len(lakes), len(counties), os.path.getsize('public/mapdata.json'))

# ---- simulated stops and routes
DEPOT = (44.86736, -93.40692)
STOPS = {'c1': (44.92835, -93.32916), 'c2': (44.91226, -93.29094), 'c3': (44.84141, -93.30894), 'c4': (44.93984, -93.12751), 'c5': (44.92696, -93.17507), 'c6': (44.95819, -93.32686), 'c7': (45.02222, -93.47733),
         'c8': (44.87615, -93.32102), 'c9': (44.93899, -93.35943), 'c10': (44.94506, -93.41863), 'c11': (44.73195, -93.22291), 'c12': (45.06032, -93.32494)}
TOURS = {'aster': ['c1', 'c2', 'c3'], 'birch': ['c4', 'c5'], 'cedar': ['c6', 'c7'], 'alma': ['c8', 'c9', 'c10'], 'aft2': ['c11', 'c12']}
snap = {}
for k, (la, ln) in STOPS.items():
    p = get(f'https://router.project-osrm.org/nearest/v1/driving/{ln},{la}')['waypoints'][0]['location']; snap[k] = [round(p[1], 5), round(p[0], 5)]
routes = {}
for v, ids in TOURS.items():
    pts = [DEPOT] + [tuple(snap[i]) for i in ids] + [DEPOT]; routes[v] = []
    for a, b in zip(pts, pts[1:]):
        r = get(f'https://router.project-osrm.org/route/v1/driving/{a[1]},{a[0]};{b[1]},{b[0]}?overview=full&geometries=geojson')['routes'][0]
        line = [(c[1], c[0]) for c in r['geometry']['coordinates']]
        routes[v].append(pack(dp(line, .00004)))

open('src/routes.js', 'w').write('// Generated by tools/build_map.py. Driving routes (c) OpenStreetMap contributors (ODbL), via OSRM.\nexport default ' + json.dumps({'stops': snap, 'routes': routes}, separators=(',', ':')) + ';\n')
print('routes', {k: len(v) for k, v in routes.items()}, os.path.getsize('src/routes.js'))
