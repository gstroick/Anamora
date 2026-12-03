// Twin Cities metro sales tax rates. Source: MN Dept. of Revenue "Metro Counties Sales and Use Tax Rate Guide",
// effective 10/1/2026 to 12/31/2026. Rates are integers in units of 0.001% (6.875% = 6875), same as domain.js.
// RATES CHANGE QUARTERLY: refresh this table each quarter and confirm street-address rates with the DOR Sales Tax Rate Calculator.
export const RATES_EFFECTIVE = '10/1/2026 to 12/31/2026';
export const STATE = 6875, METRO_HOUSING = 250, METRO_TRANSPORT = 750;

// county: { label, county (county general sales tax), transit (county transit tax), metro (applies metro-area taxes), cities: {name: cityRate} }
const c = (names, extra = {}) => Object.fromEntries(names.map((n) => [n, extra[n] || 0]));
export const COUNTIES = {
  anoka: { label: 'Anoka County', county: 0, transit: 250, metro: true, cities: c(['Andover', 'Anoka', 'Bethel', 'Blaine*', 'Centerville', 'Circle Pines', 'Columbia Heights', 'Columbus', 'Coon Rapids', 'East Bethel', 'Fridley', 'Ham Lake', 'Hilltop', 'Lexington', 'Lino Lakes', 'Nowthen', 'Oak Grove', 'Ramsey', 'St. Francis', 'Spring Lake Park*', 'Linwood Township']) },
  carver: { label: 'Carver County', county: 0, transit: 500, metro: true, cities: c(['Carver', 'Chanhassen', 'Chaska', 'Cologne', 'Hamburg', 'Mayer', 'New Germany', 'Norwood Young America', 'Victoria', 'Waconia', 'Watertown'], { Chanhassen: 500 }) },
  dakota: { label: 'Dakota County', county: 0, transit: 250, metro: true, cities: c(['Apple Valley', 'Burnsville', 'Coates', 'Eagan', 'Empire', 'Farmington', 'Hampton', 'Hastings*', 'Inver Grove Heights', 'Lakeville', 'Lilydale', 'Mendota', 'Mendota Heights', 'Miesville', 'New Trier', 'Northfield*', 'Randolph', 'Rosemount', 'South St. Paul', 'Sunfish Lake', 'Vermillion', 'West St. Paul'], { 'West St. Paul': 500 }) },
  hennepin: { label: 'Hennepin County', county: 150, transit: 500, metro: true, cities: c(['Bloomington', 'Brooklyn Center', 'Brooklyn Park', 'Champlin', 'Chanhassen', 'Corcoran', 'Crystal', 'Dayton*', 'Deephaven', 'Eden Prairie', 'Edina', 'Excelsior', 'Golden Valley', 'Greenfield', 'Hanover*', 'Hopkins', 'Independence', 'Long Lake', 'Loretto', 'Maple Grove', 'Maple Plain', 'Medicine Lake', 'Medina', 'Minneapolis', 'Minneapolis-St. Paul Airport*', 'Minnetonka', 'Minnetonka Beach', 'Minnetrista', 'Mound', 'New Hope', 'Orono', 'Osseo', 'Plymouth', 'Richfield', 'Robbinsdale', 'Rockford*', 'Rogers*', 'St. Anthony*', 'St. Bonifacius*', 'St. Louis Park', 'Shorewood', 'Spring Park', 'Tonka Bay', 'Waconia', 'Watertown', 'Wayzata', 'Woodland'],
    { Bloomington: 500, Chanhassen: 500, Edina: 500, Excelsior: 500, 'Golden Valley': 1250, 'Maple Grove': 500, Minneapolis: 500, Richfield: 500, 'Rogers*': 250 }) },
  ramsey: { label: 'Ramsey County', county: 0, transit: 500, metro: true, cities: c(['Arden Hills', 'Blaine*', 'Falcon Heights', 'Gem Lake', 'Lauderdale', 'Little Canada', 'Maplewood', 'Mounds View', 'New Brighton', 'North Oaks', 'North St. Paul', 'Roseville', 'St. Anthony*', 'St. Paul', 'Shoreview', 'Spring Lake Park*', 'Vadnais Heights', 'White Bear Lake*', 'White Bear Township'], { Roseville: 500, 'St. Paul': 1500 }) },
  scott: { label: 'Scott County', county: 0, transit: 500, metro: true, cities: c(['Belle Plaine', 'Elko New Market', 'Jordan', 'New Prague*', 'Prior Lake', 'Savage', 'Shakopee']) },
  washington: { label: 'Washington County', county: 0, transit: 500, metro: true, cities: c(['Afton', 'Bayport', 'Birchwood Village', 'Cottage Grove', 'Dellwood', 'Forest Lake', 'Grant', 'Hastings*', 'Hugo', 'Lake Elmo', 'Lake St. Croix Beach', 'Lakeland', 'Lakeland Shores', 'Landfall', 'Mahtomedi', 'Marine on St. Croix', 'Newport', 'Oak Park Heights', 'Oakdale', 'Pine Springs', "St. Mary's Point", 'St. Paul Park', 'Scandia', 'Stillwater', 'Willernie', 'White Bear Lake*', 'Woodbury'], { Oakdale: 500, Stillwater: 500, Woodbury: 500 }) },
  // Wright County appears in the DOR metro guide but is outside the seven-county metro taxes (no metro-area rate).
  wright: { label: 'Wright County (partly metro)', county: 0, transit: 500, metro: false, cities: c(['Albertville', 'Annandale', 'Buffalo', 'Clearwater*', 'Cokato', 'Dayton*', 'Delano', 'Hanover*', 'Howard Lake', 'Maple Lake', 'Monticello', 'Montrose', 'Otsego', 'Rockford*', 'South Haven', 'St. Michael', 'Waverly'], { Monticello: 500 }) },
};
export const OUTSIDE = { county: 'other', city: 'Outside metro (state rate only)' };

const pct = (r) => (r / 1000).toFixed(3).replace(/0$/, '') + '%';
export function jurisdictionRate(county, city) {
  const k = COUNTIES[county];
  if (!k || !(city in k.cities)) return { total: STATE, parts: [['Minnesota state', STATE]], known: false, straddle: false, label: 'State rate only (outside metro table)' };
  const parts = [['Minnesota state', STATE]];
  if (k.county) parts.push([`${k.label} sales`, k.county]);
  if (k.transit) parts.push([`${k.label.replace(' (partly metro)', '')} transit`, k.transit]);
  if (k.metro) parts.push(['Metro area housing', METRO_HOUSING], ['Metro area transportation', METRO_TRANSPORT]);
  const cr = k.cities[city]; if (cr) parts.push([`${city.replace('*', '')} city`, cr]);
  return { total: parts.reduce((s, p) => s + p[1], 0), parts, known: true, straddle: city.endsWith('*'), label: `${city.replace('*', '')}, ${k.label}` };
}
export const fmtPct = pct;

const ALIASES = [[/\bsaint\b/gi, 'st.'], [/\bst\b(?!\.)/gi, 'st.'], [/\bfort\b/gi, 'ft.']];
const norm = (s) => ALIASES.reduce((t, [re, to]) => t.replace(re, to), s.toLowerCase()).replace(/[.,]/g, ' ').replace(/\s+/g, ' ');
const INDEX = Object.entries(COUNTIES).flatMap(([county, k]) => Object.keys(k.cities).map((city) => ({ county, city, key: norm(city.replace('*', '')) })))
  .sort((a, b) => b.key.length - a.key.length);
// Best-effort match of the city name in a free-text address. Returns null when nothing matches.
export function guessJurisdiction(address) {
  const a = ' ' + norm(address || '') + ' ';
  const hit = INDEX.find((e) => a.includes(' ' + e.key + ' '));
  return hit ? { county: hit.county, city: hit.city } : null;
}
export function caseRate(c) {
  const j = c.taxJ || guessJurisdiction(c.address);
  return j ? jurisdictionRate(j.county, j.city) : jurisdictionRate('other', '');
}
