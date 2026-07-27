const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99]);
const STORM_CODES = new Set([95, 96, 99]);
const CLOUD_CODES = new Set([2, 3, 45, 48, 71, 73, 75, 77, 85, 86]);

/**
 * isRaining (actual precipitation now) overrides the coarse weather code so the
 * animation stops as soon as the rain does — and starts when rain is falling
 * even if the code lags behind.
 */
export function getWeatherScene({ weatherCode = 0, isDay = true, isRaining = null } = {}) {
	// Kapag may actual precipitation data, iyon ang masusunod — kahit storm code pa.
	const raining =
		isRaining === null ? RAIN_CODES.has(weatherCode) || STORM_CODES.has(weatherCode) : isRaining;
	if (raining) return "rain";
	if (!isDay) return "night";
	if (weatherCode <= 1) return "sunny";
	if (CLOUD_CODES.has(weatherCode)) return "cloudy";
	return "cloudy";
}

export function getWeatherTheme({ weatherCode = 0, isDay = true, isRaining = null } = {}) {
	const raining =
		isRaining === null ? RAIN_CODES.has(weatherCode) || STORM_CODES.has(weatherCode) : isRaining;

	if (raining) {
		return {
			colors: ["#0B1420", "#152535", "#243B4F"],
			accent: "#7EB6FF",
		};
	}

	if (!isDay) {
		if (weatherCode <= 1) {
			return {
				colors: ["#0A1628", "#142338", "#1E3348"],
				accent: "#A8C7FA",
			};
		}
		return {
			colors: ["#101820", "#1A2430", "#263240"],
			accent: "#94A3B8",
		};
	}

	if (weatherCode <= 1) {
		return {
			colors: ["#1565C0", "#42A5F5", "#81D4FA"],
			accent: "#FFFFFF",
		};
	}

	if (CLOUD_CODES.has(weatherCode)) {
		return {
			colors: ["#455A64", "#607D8B", "#90A4AE"],
			accent: "#FFFFFF",
		};
	}

	return {
		colors: ["#37474F", "#546E7A", "#78909C"],
		accent: "#FFFFFF",
	};
}
