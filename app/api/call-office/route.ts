const nyc = new Set([
  'new york', 'new york city', 'nyc', 'manhattan', 'brooklyn', 'queens',
  'bronx', 'the bronx', 'staten island',
]);

function isBostonCall(headers: Headers) {
  if (headers.get('x-vercel-ip-country')?.toUpperCase() !== 'US') return false;
  const state = headers.get('x-vercel-ip-country-region')?.toUpperCase();
  const rawCity = headers.get('x-vercel-ip-city');
  if (!rawCity || (state !== 'MA' && state !== 'NY')) return false;

  try {
    const city = decodeURIComponent(rawCity.replace(/\+/g, ' ')).trim().toLowerCase();
    return state === 'MA' ? city === 'boston' : nyc.has(city);
  } catch {
    return false;
  }
}

// Keep the shared pages static and the visitor's location out of the response.
export function GET(request: Request) {
  const office = isBostonCall(request.headers) ? 'boston' : 'la';
  return Response.json({ office }, { headers: { 'Cache-Control': 'private, no-store' } });
}
