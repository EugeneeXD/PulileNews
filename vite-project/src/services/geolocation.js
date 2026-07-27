/**
 * Geolocation + reverse geocoding helpers.
 * Uses the browser Geolocation API for lat/long and the free
 * BigDataCloud reverse-geocode endpoint (no API key) to turn
 * coordinates into a readable location name.
 */

export function getCurrentPosition(options = {}) {
	return new Promise((resolve, reject) => {
		if (typeof navigator === "undefined" || !navigator.geolocation) {
			reject(new Error("Geolocation is not supported on this device."));
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(pos) =>
				resolve({
					latitude: pos.coords.latitude,
					longitude: pos.coords.longitude,
					accuracy: pos.coords.accuracy,
				}),
			(err) => reject(err),
			{ enableHighAccuracy: true, timeout: 15000, maximumAge: 0, ...options },
		);
	});
}

/** Reverse geocode coordinates to a human-readable place name. */
export async function reverseGeocode(latitude, longitude) {
	try {
		const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
		const res = await fetch(url);
		if (!res.ok) throw new Error("Reverse geocoding failed");
		const data = await res.json();
		const parts = [
			data.locality,
			data.city,
			data.principalSubdivision,
		].filter(Boolean);
		const unique = [...new Set(parts)];
		return unique.join(", ") || "Unknown location";
	} catch {
		return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
	}
}

/** Convenience: get coordinates AND a location name in one call. */
export async function getGeotag() {
	const { latitude, longitude, accuracy } = await getCurrentPosition();
	const locationName = await reverseGeocode(latitude, longitude);
	return { latitude, longitude, accuracy, locationName };
}

/** Map a Geolocation error into a friendly Taglish message. */
export function getGeolocationErrorMessage(error) {
	if (!error) return "Hindi makuha ang lokasyon.";
	switch (error.code) {
		case 1:
			return "Naka-block ang location permission. Paki-allow para makuha ang geotag.";
		case 2:
			return "Hindi available ang lokasyon ngayon. Subukan ulit.";
		case 3:
			return "Nag-timeout ang paghahanap ng lokasyon. Subukan ulit.";
		default:
			return error.message || "Hindi makuha ang lokasyon.";
	}
}
