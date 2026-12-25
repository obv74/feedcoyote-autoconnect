// Decides whether a Feedcoyote location string ("Miami, United States", "Texas, USA",
// "Woodbridge, VA 22191, USA", "Brooklyn, New York") is in the United States.
// Feedcoyote puts the country last, so the last comma part decides whenever it can.
(() => {
  const STATES = {
    AL:'alabama',AK:'alaska',AZ:'arizona',AR:'arkansas',CA:'california',CO:'colorado',CT:'connecticut',
    DE:'delaware',FL:'florida',GA:'georgia',HI:'hawaii',ID:'idaho',IL:'illinois',IN:'indiana',IA:'iowa',
    KS:'kansas',KY:'kentucky',LA:'louisiana',ME:'maine',MD:'maryland',MA:'massachusetts',MI:'michigan',
    MN:'minnesota',MS:'mississippi',MO:'missouri',MT:'montana',NE:'nebraska',NV:'nevada',NH:'new hampshire',
    NJ:'new jersey',NM:'new mexico',NY:'new york',NC:'north carolina',ND:'north dakota',OH:'ohio',
    OK:'oklahoma',OR:'oregon',PA:'pennsylvania',RI:'rhode island',SC:'south carolina',SD:'south dakota',
    TN:'tennessee',TX:'texas',UT:'utah',VT:'vermont',VA:'virginia',WA:'washington',WV:'west virginia',
    WI:'wisconsin',WY:'wyoming',DC:'district of columbia',PR:'puerto rico'
  };
  const STATE_NAMES = Object.values(STATES);

  // Explicit US country spellings (matched against the whole last comma part)
  const US_COUNTRY = /^(the )?(united states( of america)?|unitedstates|u\.?\s?s\.?(\s?a\.?)?)$/i;

  // Well-known US cities (for profiles that only show a city)
  const US_CITIES = ['new york city','nyc','los angeles','chicago','houston','phoenix','philadelphia','san antonio',
    'san diego','dallas','austin','san jose','san francisco','seattle','denver','boston','miami','atlanta',
    'las vegas','detroit','nashville','portland','orlando','tampa','charlotte','baltimore','brooklyn','queens',
    'bronx','manhattan','minneapolis','raleigh','sacramento','pittsburgh','cleveland','columbus','indianapolis',
    'memphis','milwaukee','kansas city','st. louis','saint louis','new orleans','honolulu','salt lake city',
    'jacksonville','fort worth','el paso','oklahoma city','albuquerque','tucson','fresno','long beach','oakland',
    'omaha','tulsa','arlington','newark','jersey city','savannah','cincinnati','buffalo','richmond','scottsdale',
    'fort lauderdale','silicon valley','bay area','washington dc','washington, d.c.','washington d.c.'];

  // "Georgia" is also a country, so without "USA" it only counts next to one of these
  const GEORGIA_US_CITIES = ['atlanta','savannah','augusta','columbus','macon','athens','marietta','alpharetta',
    'roswell','sandy springs','decatur','albany','warner robins','johns creek','lawrenceville','kennesaw'];

  // Other countries/cities – rejects locations that name one but do not end in a US state or country
  const OTHER = /\b(nigeria|kenya|ghana|south africa|egypt|morocco|ethiopia|uganda|tanzania|rwanda|cameroon|senegal|zimbabwe|zambia|india|pakistan|bangladesh|sri lanka|nepal|philippines|indonesia|malaysia|singapore|vietnam|thailand|china|japan|korea|taiwan|hong kong|uae|united arab emirates|dubai|saudi arabia|qatar|kuwait|oman|bahrain|israel|turkey|türkiye|iran|iraq|jordan|lebanon|canada|mexico|brazil|argentina|colombia|chile|peru|venezuela|ecuador|jamaica|trinidad|barbados|bahamas|haiti|dominican republic|united kingdom|uk|england|scotland|wales|ireland|france|germany|spain|portugal|italy|netherlands|belgium|switzerland|austria|sweden|norway|denmark|finland|poland|ukraine|russia|romania|greece|hungary|czech|serbia|croatia|bulgaria|australia|new zealand|tbilisi|lagos|abuja|nairobi|accra|karachi|lahore|delhi|mumbai|manila|cebu|london|toronto|vancouver|ontario|quebec|british columbia|alberta)\b/i;

  function isUS(raw) {
    const parts = (raw || '').split(',').map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean);
    if (!parts.length) return false;
    const low = parts.map(s => s.toLowerCase());
    const last = parts[parts.length - 1].replace(/\s+\d{5}(-\d{4})?$/, '');   // "TX 78701" → "TX"
    const lastLow = last.toLowerCase();

    if (US_COUNTRY.test(last)) return true;                        // "Houston, TX, USA"

    if (lastLow === 'georgia') return low.slice(0, -1).some(p => GEORGIA_US_CITIES.includes(p));
    if (STATE_NAMES.includes(lastLow)) return true;                // "Texas", "Santa Fe, New Mexico"

    if (OTHER.test(raw)) return false;                             // "Lagos, Nigeria"
    if (parts.length > 1 && /^[A-Z]{2}$/.test(last) && STATES[last]) return true;   // "Austin, TX"

    // city with no country or state – only trusted when nothing else follows it,
    // so "San Jose, Costa Rica" is not mistaken for San Jose, California
    return US_CITIES.includes(low.join(', ')) || (parts.length === 1 && US_CITIES.some(c => c.length > 6 && low[0].includes(c)));
  }

  window.__fcIsUS = isUS;
})();
