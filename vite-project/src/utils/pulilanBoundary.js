/**
 * Totoong municipal boundary ng Pulilan, Bulacan (mula sa OpenStreetMap).
 * Ginagamit para i-validate na nasa loob mismo ng bayan ang napiling lokasyon,
 * hindi lang sa parihabang paligid nito.
 */

const BOUNDARY_CACHE_KEY = "pulilan_boundary_geojson_v1";
const NOMINATIM_URL =
	"https://nominatim.openstreetmap.org/search?q=Pulilan%2C+Bulacan%2C+Philippines&format=jsonv2&polygon_geojson=1&limit=1";

// Malawak na rectangle na sakop ng mapa (may padding para makita ang boundary).
export const PULILAN_VIEW_BOUNDS = [
	[14.855, 120.775], // south-west
	[14.975, 120.915], // north-east
];
export const PULILAN_CENTER = [14.9042, 120.8482];

let boundaryPromise = null;

async function fetchBoundary() {
	// Subukan muna ang cache para isang beses lang ang network call.
	try {
		const cached = localStorage.getItem(BOUNDARY_CACHE_KEY);
		if (cached) return JSON.parse(cached);
	} catch {
		// sira ang cache? kunin na lang ulit
	}

	const res = await fetch(NOMINATIM_URL, { headers: { Accept: "application/json" } });
	if (!res.ok) throw new Error("Hindi makuha ang boundary ng Pulilan.");
	const results = await res.json();
	const geojson = results?.[0]?.geojson;
	if (!geojson || (geojson.type !== "Polygon" && geojson.type !== "MultiPolygon")) {
		throw new Error("Walang polygon boundary sa response.");
	}

	try {
		localStorage.setItem(BOUNDARY_CACHE_KEY, JSON.stringify(geojson));
	} catch {
		// puno ang storage — ok lang, gagana pa rin
	}
	return geojson;
}

/** GeoJSON ng boundary (naka-cache). Null kapag hindi makuha. */
export function getPulilanBoundary() {
	if (!boundaryPromise) {
		boundaryPromise = fetchBoundary().catch(() => {
			boundaryPromise = null; // para masubukan ulit sa susunod
			return null;
		});
	}
	return boundaryPromise;
}

// Ray casting: nasa loob ba ng ring ang point? (GeoJSON order: [lng, lat])
function pointInRing(lat, lng, ring) {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];
		const intersects = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
		if (intersects) inside = !inside;
	}
	return inside;
}

function pointInPolygon(lat, lng, polygonCoords) {
	// polygonCoords[0] = outer ring, ang sumunod ay mga butas (holes).
	if (!pointInRing(lat, lng, polygonCoords[0])) return false;
	for (let i = 1; i < polygonCoords.length; i++) {
		if (pointInRing(lat, lng, polygonCoords[i])) return false;
	}
	return true;
}

function pointInGeojson(lat, lng, geojson) {
	if (geojson.type === "Polygon") return pointInPolygon(lat, lng, geojson.coordinates);
	if (geojson.type === "MultiPolygon") {
		return geojson.coordinates.some((polygon) => pointInPolygon(lat, lng, polygon));
	}
	return false;
}

/** Fallback kapag hindi makuha ang polygon: itanong sa reverse geocoder kung "Pulilan" ang bayan. */
async function isPulilanByReverseGeocode(lat, lng) {
	try {
		const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
		const res = await fetch(url);
		if (!res.ok) return false;
		const data = await res.json();
		const fields = [data.city, data.locality, ...(data.localityInfo?.administrative || []).map((a) => a.name)];
		return fields.filter(Boolean).some((name) => /pulilan/i.test(name));
	} catch {
		return false;
	}
}

/** Nasa loob ba mismo ng bayan ng Pulilan ang point? */
export async function isWithinPulilan(lat, lng) {
	const geojson = await getPulilanBoundary();
	if (geojson) return pointInGeojson(lat, lng, geojson);
	return isPulilanByReverseGeocode(lat, lng);
}

/** Paikliin ang mahabang Nominatim display name (hal. unang 3 bahagi lang). */
function shortPlaceName(displayName) {
	return (displayName || "")
		.split(",")
		.map((part) => part.trim())
		.filter((part) => part && !/^\d{4}$/.test(part) && part !== "Philippines")
		.slice(0, 3)
		.join(", ");
}

/**
 * Maghanap ng lugar sa loob ng Pulilan (Nominatim/OpenStreetMap).
 * Naka-bound sa sakop ng bayan at fini-filter pa gamit ang boundary polygon.
 */
export async function searchPlacesInPulilan(query) {
	const text = query?.trim();
	if (!text) return [];

	// viewbox: left(lng), top(lat), right(lng), bottom(lat)
	const viewbox = `${PULILAN_VIEW_BOUNDS[0][1]},${PULILAN_VIEW_BOUNDS[1][0]},${PULILAN_VIEW_BOUNDS[1][1]},${PULILAN_VIEW_BOUNDS[0][0]}`;
	const url =
		`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(text)}` +
		`&format=jsonv2&limit=8&bounded=1&viewbox=${viewbox}`;

	const res = await fetch(url, { headers: { Accept: "application/json" } });
	if (!res.ok) throw new Error("Hindi makapaghanap ng lugar ngayon. Subukan ulit.");
	const rows = await res.json();

	const results = [];
	for (const row of rows || []) {
		const latitude = Number(row.lat);
		const longitude = Number(row.lon);
		if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
		// Siguraduhing nasa loob mismo ng bayan, hindi lang sa parihabang paligid.
		if (!(await isWithinPulilan(latitude, longitude))) continue;
		results.push({
			id: `${row.place_id}`,
			name: shortPlaceName(row.display_name),
			fullName: row.display_name,
			latitude,
			longitude,
		});
	}
	return results;
}
