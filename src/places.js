import axios from "axios";

// ---------- helpers ----------
function distMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000, toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1), dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------- geolocation ----------
/**
 * If lat/lng are provided, returns them.
 * Otherwise calls Google Geolocation API to infer approximate coords.
 * Throws on failure (no silent mock).
 */
export async function resolveLatLng({ lat, lng, googleKey }) {
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  if (!googleKey) throw new Error("GOOGLE_PLACES_API_KEY missing for geolocation.");

  const url = `https://www.googleapis.com/geolocation/v1/geolocate?key=${googleKey}`;
  // Empty body = IP-based geolocation. Better if you send wifiAccessPoints / cellTowers, but not required.
  const { data } = await axios.post(url, {});
  const loc = data?.location;
  if (!loc?.lat || !loc?.lng) throw new Error("Geolocation failed: no coordinates returned.");
  return { lat: loc.lat, lng: loc.lng };
}

// ---------- places ----------
/**
 * Returns up to `limit` nearby restaurants for the cuisine.
 * Sort: rating desc, then distance asc.
 * Throws on any error (no mock).
 */
export async function findTopPlaces({ lat, lng, cuisine = "restaurant", googleKey, limit = 5 }) {
  if (!googleKey) throw new Error("GOOGLE_PLACES_API_KEY missing for Places API.");
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) throw new Error("findTopPlaces: invalid lat/lng.");

  const url = "https://maps.googleapis.com/maps/api/place/nearbysearch/json";
  const params = {
    key: googleKey,
    location: `${lat},${lng}`,
    rankby: "distance",           // cannot use radius with rankby=distance
    type: "restaurant",
    keyword: cuisine || "restaurant",
  };

  const r = await axios.get(url, { params });
  const items = (r.data?.results || []).map(p => {
    const pLat = p.geometry?.location?.lat;
    const pLng = p.geometry?.location?.lng;
    const d = (pLat && pLng) ? distMeters(lat, lng, pLat, pLng) : Number.POSITIVE_INFINITY;
    return {
      id: p.place_id,
      name: p.name,
      distance_m: d,
      priceLevel: p.price_level ?? 1,
      rating: p.rating ?? 0,
      address: p.vicinity || p.formatted_address || "Unknown",
    };
  });

  const sorted = items
    .filter(i => i.name)
    .sort((a, b) => (b.rating - a.rating) || (a.distance_m - b.distance_m))
    .slice(0, limit);

  if (!sorted.length) throw new Error("Places API returned no results for that query.");
  return sorted;
}
