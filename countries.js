// Country list for the popup picker, and country detection for location strings.
(() => {
  // ISO 3166 codes. Puerto Rico is left out: its profiles count as United States.
  const CODES = ('AF AX AL DZ AS AD AO AI AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BR IO VG BN BG ' +
    'BF BI KH CM CA CV KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET ' +
    'FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM ' +
    'JP JE JO KZ KE KI XK KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS ' +
    'MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF KP MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT QA RE RO RU RW BL SH ' +
    'KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA KR SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK ' +
    'TO TT TN TR TM TC TV VI UG UA AE GB US UY UZ VU VA VE VN WF EH YE ZM ZW').split(' ');

  // Clearer labels than the browser's own names
  const LABELS = {
    CD: 'Congo (DRC)', CG: 'Congo (Republic)', CI: 'Ivory Coast', HK: 'Hong Kong', MM: 'Myanmar', MO: 'Macau',
    PS: 'Palestine', TR: 'Turkey',
  };

  // Other spellings, used for matching locations and for the search box
  const ALIASES = {
    AE: ['UAE', 'Emirates'], BA: ['Bosnia'], BS: ['The Bahamas'], CD: ['Democratic Republic of the Congo', 'DR Congo', 'DRC'],
    CG: ['Republic of the Congo', 'Congo'], CI: ["Côte d'Ivoire"], CV: ['Cabo Verde', 'Cape Verde'], CZ: ['Czech Republic', 'Czechia'],
    GB: ['UK', 'Great Britain', 'Britain', 'England', 'Scotland', 'Wales', 'Northern Ireland'], GM: ['The Gambia'],
    IE: ['Republic of Ireland'], KR: ['Korea', 'Republic of Korea'], LA: ['Lao'], MK: ['Macedonia'], MM: ['Burma'],
    NL: ['Holland', 'The Netherlands'], PS: ['Palestinian Territory', 'State of Palestine'], RU: ['Russian Federation'],
    SZ: ['Swaziland'], TL: ['East Timor'], TR: ['Türkiye'], TW: ['Taiwan'], US: ['USA', 'US', 'United States of America', 'America'],
    VA: ['Vatican'], VI: ['US Virgin Islands'], VN: ['Viet Nam'],
  };

  // Profiles may carry the country in the member's own language ("Tunisie", "Deutschland")
  const LANGS = ['en', 'fr', 'es', 'pt', 'de', 'it', 'nl', 'pl', 'tr', 'ru', 'uk', 'ar', 'id', 'vi', 'ro', 'cs', 'sk', 'hu',
    'sv', 'da', 'nb', 'fi', 'el', 'he', 'bg', 'sr', 'hr', 'sr-Latn', 'lt', 'lv', 'et', 'fa', 'hi', 'bn', 'ur', 'th', 'ja', 'ko', 'zh'];

  const norm = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/&/g, ' and ').replace(/[.'’`]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/^the /, '').replace(/\bst\b/g, 'saint');

  const english = new Intl.DisplayNames(['en'], { type: 'region' });
  const COUNTRIES = CODES
    .map(code => ({ code, name: LABELS[code] || english.of(code), aliases: ALIASES[code] || [] }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'));

  let index = null;
  function buildIndex() {
    index = new Map();
    const add = (name, code) => { const k = norm(name); if (k && !index.has(k)) index.set(k, code); };
    // our own names first, so a foreign spelling can never take over an English one
    COUNTRIES.forEach(c => [c.name, ...c.aliases].forEach(n => add(n, c.code)));
    for (const lang of LANGS) {
      const names = new Intl.DisplayNames([lang], { type: 'region', fallback: 'none' });
      CODES.forEach(code => { const n = names.of(code); if (n) add(n, code); });
    }
  }

  // "Houston, TX, USA" → "US", "Warri, Delta, Nigeria" → "NG", unknown → null
  function countryOf(raw) {
    if (!raw || !raw.trim()) return null;
    if (window.__fcIsUS(raw)) return 'US';          // also covers US states and cities with no country
    if (!index) buildIndex();
    const last = raw.split(/[,،、]/).map(s => s.trim()).filter(Boolean).pop() || '';
    const find = s => index.get(norm(s.replace(/\d[\d\s-]*/g, ' '))) || null;    // ignore postcodes
    return find(last) || find(last.split(/\s[-–]\s/).pop());                     // "Dubai - United Arab Emirates"
  }

  // Countries matching a search; names starting with the query come first
  function searchCountries(query) {
    const q = norm(query);
    if (!q) return COUNTRIES;
    const rank = c => {
      const names = [c.name, ...c.aliases].map(norm);
      if (names.some(n => n === q)) return 0;
      if (names[0].startsWith(q)) return 1;
      if (names.some(n => (' ' + n).includes(' ' + q))) return 2;
      return names[0].includes(q) ? 3 : 9;
    };
    return COUNTRIES.map(c => [rank(c), c]).filter(([r]) => r < 9).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  }

  window.__fcCountries = COUNTRIES;
  window.__fcCountryOf = countryOf;
  window.__fcSearchCountries = searchCountries;
})();
