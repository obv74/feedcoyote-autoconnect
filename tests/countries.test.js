// Run with: node tests/countries.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const window = {};
for (const f of ['us-location.js', 'countries.js'])
  new Function('window', fs.readFileSync(path.join(__dirname, '..', f), 'utf8'))(window);

const CASES = {
  // formats seen on live cards
  'Houston, TX, USA': 'US', 'Houston, United States': 'US', 'Warri, Delta, Nigeria': 'NG', 'India': 'IN',
  'Vancouver, Canada': 'CA', 'Hastings, UK': 'GB', 'United Kingdom': 'GB', 'Tunis, Tunisie': 'TN', 'Ankara, Türkiye': 'TR',
  'Čačak, Serbia': 'RS', 'Brasília - Federal District, Brazil': 'BR', 'Dubai, United Arab Emirates': 'AE',
  'Mexico City, Mexico': 'MX', 'Panama City, Panama': 'PA', 'Luxembourg, Luxembourg': 'LU', 'Johannesburg, South Africa': 'ZA',
  'Makati City, Philippines': 'PH', 'Minsk, Belarus': 'BY', 'Chisinau, Moldova': 'MD', 'Colombo, Sri Lanka': 'LK',
  // other spellings
  'Dubai - United Arab Emirates': 'AE', 'Istanbul, Turkey': 'TR', 'Abidjan, Côte d’Ivoire': 'CI', 'Berlin, Deutschland': 'DE',
  'Kinshasa, Democratic Republic of the Congo': 'CD', 'Brazzaville, Republic of the Congo': 'CG', 'Prague, Czech Republic': 'CZ',
  'Seoul, South Korea': 'KR', 'Singapore 018956': 'SG', 'Castries, St. Lucia': 'LC', 'Miami, Estados Unidos': 'US',
  // look-alikes
  'Niamey, Niger': 'NE', 'San Jose, Costa Rica': 'CR', 'Batumi, Georgia': 'GE', 'Atlanta, Georgia': 'US', 'Santa Fe, New Mexico': 'US',
  'New Jersey, USA': 'US', 'Saint Helier, Jersey': 'JE', 'Roseau, Dominica': 'DM', 'Santo Domingo, Dominican Republic': 'DO',
  'Conakry, Guinea': 'GN', 'Bissau, Guinea-Bissau': 'GW', 'Malabo, Equatorial Guinea': 'GQ',
  // unknown
  'Somewhere nice': null, '': null, ' , ': null,
};
for (const [loc, code] of Object.entries(CASES)) assert.strictEqual(window.__fcCountryOf(loc), code, loc);
for (const c of window.__fcCountries) assert.strictEqual(window.__fcCountryOf(`Some City, ${c.name}`), c.name === 'Georgia' ? 'GE' : c.code, c.name);

const top = q => (window.__fcSearchCountries(q)[0] || {}).code;
for (const [q, code] of Object.entries({ usa: 'US', uk: 'GB', niger: 'NE', nigeria: 'NG', holland: 'NL', turk: 'TR', cote: 'CI', zzz: undefined }))
  assert.strictEqual(top(q), code, `search: ${q}`);

console.log(`ok – ${Object.keys(CASES).length} locations, ${window.__fcCountries.length} countries`);
