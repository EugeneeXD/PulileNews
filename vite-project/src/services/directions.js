/**
 * Built-in driving directions gamit ang OSRM public routing API
 * (OpenStreetMap-based, libre, walang API key). Ang ruta ay iginuguhit
 * mismo sa in-app na mapa — walang 3rd party app na binubuksan.
 */

export async function getDrivingRoute(from, to) {
	const url =
		`https://router.project-osrm.org/route/v1/driving/` +
		`${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
		`?overview=full&geometries=geojson`;

	const res = await fetch(url);
	if (!res.ok) throw new Error("Hindi makuha ang ruta. Subukan ulit.");
	const data = await res.json();
	const route = data?.routes?.[0];
	if (!route?.geometry?.coordinates?.length) {
		throw new Error("Walang nahanap na ruta papunta sa lokasyon.");
	}

	return {
		coordinates: route.geometry.coordinates, // [[lng, lat], ...]
		distanceKm: route.distance / 1000,
		durationMin: Math.max(1, Math.round(route.duration / 60)),
	};
}
