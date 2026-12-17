// Turns a place name ("Candolim, India") into a GeoJSON point using Mapbox.
// Returns null if there is no token, no result, or the request fails,
// so a geocoding problem never blocks saving a listing.
async function geocode(query) {
    const token = process.env.MAPBOX_TOKEN;
    if (!token || !query || !String(query).trim()) return null;

    try {
        const url =
            "https://api.mapbox.com/search/geocode/v6/forward" +
            `?q=${encodeURIComponent(query)}&limit=1&access_token=${token}`;
        const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!res.ok) return null;

        const data = await res.json();
        const feature = data.features && data.features[0];
        if (!feature || !feature.geometry) return null;

        const [lng, lat] = feature.geometry.coordinates;
        return { type: "Point", coordinates: [lng, lat] };
    } catch (err) {
        console.error("Geocoding failed:", err.message);
        return null;
    }
}

module.exports = geocode;