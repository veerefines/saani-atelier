// A stand-in for Google Places (New) and OpenStreetMap Nominatim in tests.
//   POST /v1/places:searchText  (needs the X-Goog-Api-Key header)
//   GET  /osm/search?q=...
// "Fake Cafe" is found by Google; "Faraway" is outside Milano's area; "OnlyOSM" is found only by OSM;
// anything else finds nothing. usage: node tests/fake-places.js <port> <dir>
const http = require('http');
const [port] = process.argv.slice(2);
const send = (res, code, body) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
};
http
  .createServer((req, res) => {
    const url = new URL(req.url || '/', 'http://x');
    if (req.method === 'POST' && url.pathname === '/v1/places:searchText') {
      if (req.headers['x-goog-api-key'] !== 'test-places-key') return send(res, 403, {});
      let b = '';
      req.on('data', (c) => (b += c));
      req.on('end', () => {
        const q = String(JSON.parse(b || '{}').textQuery || '').toLowerCase();
        if (q.includes('fake cafe')) return send(res, 200, { places: [{ id: 'gp-fake-cafe', displayName: { text: 'Fake Cafe' }, formattedAddress: 'Via Finta 1, 20121 Milano MI', location: { latitude: 45.4701, longitude: 9.1822 }, rating: 4.6, googleMapsUri: 'https://maps.google.com/?cid=1' }] });
        if (q.includes('faraway')) return send(res, 200, { places: [{ id: 'gp-faraway', displayName: { text: 'Faraway Bar' }, formattedAddress: 'Paris', location: { latitude: 48.85, longitude: 2.35 } }] });
        send(res, 200, {});
      });
      return;
    }
    if (req.method === 'GET' && url.pathname.startsWith('/v1/places/')) {
      if (req.headers['x-goog-api-key'] !== 'test-places-key') return send(res, 403, {});
      if (url.pathname === '/v1/places/gp-fake-cafe/photos/p1/media') return send(res, 200, { photoUri: 'https://lh3.googleusercontent.com/fake-cafe-p1' });
      if (url.pathname === '/v1/places/gp-fake-cafe')
        return send(res, 200, {
          id: 'gp-fake-cafe',
          rating: 4.6,
          userRatingCount: 812,
          priceLevel: 'PRICE_LEVEL_MODERATE',
          regularOpeningHours: { weekdayDescriptions: ['Monday: 7:00 AM – 7:00 PM'] },
          editorialSummary: { text: 'Tiny espresso bar with famous cornetti.' },
          googleMapsUri: 'https://maps.google.com/?cid=1',
          reviews: [{ rating: 5, text: { text: 'The pistachio cornetto is worth the queue.' }, relativePublishTimeDescription: 'a week ago', authorAttribution: { displayName: 'Giulia R.' } }],
          photos: [{ name: 'places/gp-fake-cafe/photos/p1', authorAttributions: [{ displayName: 'Marco' }] }],
        });
      return send(res, 404, {});
    }
    if (url.pathname === '/v1/forecast') {
      const t = '2026-12-05'; // the first day of the test trip
      return send(res, 200, { daily: { time: [t], temperature_2m_max: [14.4], temperature_2m_min: [6.2], precipitation_probability_max: [80], weather_code: [63], sunset: [`${t}T16:45`] } });
    }
    if (url.pathname.startsWith('/routed-foot/') || url.pathname.startsWith('/routed-car/')) {
      const [a, b] = decodeURIComponent(url.pathname.split('/').pop() || '').split(';').map((p) => p.split(',').map(Number));
      return send(res, 200, { code: 'Ok', routes: [{ duration: 600, distance: 900, geometry: { coordinates: [a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b] } }] });
    }
    if (url.pathname === '/wiki/w/api.php') return send(res, 200, { query: { geosearch: [], pages: {} } });
    if (url.pathname === '/osm/search') {
      const q = (url.searchParams.get('q') || '').toLowerCase();
      if (q.includes('onlyosm')) return send(res, 200, [{ name: 'Only OSM Library', display_name: 'Only OSM Library, Via Mappa 2, Milano', lat: '45.48', lon: '9.2', osm_type: 'node', osm_id: 42 }]);
      if (q === 'bergamo') return send(res, 200, [{ lat: '45.6983', lon: '9.6773' }]);
      return send(res, 200, []);
    }
    send(res, 404, {});
  })
  .listen(Number(port));
