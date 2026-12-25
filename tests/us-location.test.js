// Run with: node tests/us-location.test.js
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const window = {};
new Function('window', fs.readFileSync(path.join(__dirname, '..', 'us-location.js'), 'utf8'))(window);
const isUS = window.__fcIsUS;

const US = [
  // formats seen on live cards
  'Houston, TX, USA', 'Houston, United States', 'Washington, United States', 'Pennsylvania, USA',
  'Woodbridge, VA 22191, USA', 'Village of Pelham, NY, USA', 'Vancouver, WA, USA', 'Mobile, AL, USA',
  // no country given
  'Texas', 'Brooklyn, New York', 'Austin, TX', 'Austin, TX 78701', 'Santa Fe, New Mexico', 'Atlanta, Georgia',
  'Georgia, USA', 'Lebanon, PA, USA', 'Miami', 'Washington, D.C.', 'San Juan, Puerto Rico', 'Miami, US',
];
const NOT_US = [
  // formats seen on live cards
  'Warri, Delta, Nigeria', 'India', 'Vancouver, Canada', 'Hastings, UK', 'Tunis, Tunisie', 'Ankara, Türkiye',
  'São Paulo, State of São Paulo, Brazil', 'Panama City, Panama', 'Riga, Latvia', 'Mexico City, Mexico',
  'Birkirkara, Malta', 'Benguela, Angola', 'Luxembourg, Luxembourg',
  // look-alikes
  'San Jose, Costa Rica', 'Batumi, Georgia', 'Tbilisi, Georgia', 'Georgia', 'Mumbai, IN', '', null, undefined,
];

for (const l of US) assert.strictEqual(isUS(l), true, `should be US: ${l}`);
for (const l of NOT_US) assert.strictEqual(isUS(l), false, `should not be US: ${l}`);
console.log(`ok – ${US.length + NOT_US.length} locations`);
