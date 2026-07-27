const PULILAN = {
	latitude: 14.9014,
	longitude: 120.8489,
	label: "Pulilan",
};

const WMO_CODES = {
	0: { label: "Clear", icon: "wb_sunny" },
	1: { label: "Mostly clear", icon: "wb_sunny" },
	2: { label: "Partly cloudy", icon: "cloud" },
	3: { label: "Cloudy", icon: "cloud" },
	45: { label: "Foggy", icon: "cloud" },
	48: { label: "Foggy", icon: "cloud" },
	51: { label: "Drizzle", icon: "water" },
	53: { label: "Drizzle", icon: "water" },
	55: { label: "Drizzle", icon: "water" },
	56: { label: "Freezing drizzle", icon: "water" },
	57: { label: "Freezing drizzle", icon: "water" },
	61: { label: "Rain", icon: "water" },
	63: { label: "Rain", icon: "water" },
	65: { label: "Heavy rain", icon: "water" },
	66: { label: "Freezing rain", icon: "water" },
	67: { label: "Freezing rain", icon: "water" },
	71: { label: "Snow", icon: "cloud" },
	73: { label: "Snow", icon: "cloud" },
	75: { label: "Heavy snow", icon: "cloud" },
	77: { label: "Snow grains", icon: "cloud" },
	80: { label: "Rain showers", icon: "water" },
	81: { label: "Rain showers", icon: "water" },
	82: { label: "Heavy showers", icon: "water" },
	85: { label: "Snow showers", icon: "cloud" },
	86: { label: "Snow showers", icon: "cloud" },
	95: { label: "Thunderstorm", icon: "bolt" },
	96: { label: "Thunderstorm", icon: "bolt" },
	99: { label: "Thunderstorm", icon: "bolt" },
};

function mapWeatherCode(code) {
	return WMO_CODES[code] ?? { label: "Weather", icon: "cloud" };
}

export async function fetchPulilanWeather() {
	const params = new URLSearchParams({
		latitude: String(PULILAN.latitude),
		longitude: String(PULILAN.longitude),
		current:
			"temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,rain,showers,weather_code,wind_speed_10m,is_day",
		daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
		timezone: "Asia/Manila",
		forecast_days: "1",
	});

	const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
	if (!response.ok) {
		throw new Error("Weather unavailable");
	}

	const data = await response.json();
	const current = data.current;

	// Actual precipitation right now (mm sa nakaraang ~15 min) — mas "live" kaysa weather code.
	const precipitationNow =
		(current.precipitation ?? 0) + (current.rain ?? 0) + (current.showers ?? 0);

	// Trace amounts (< 0.5mm) ay halos hindi ramdam — huwag ituring na umuulan.
	const RAIN_THRESHOLD_MM = 0.5;
	const isRaining = precipitationNow >= RAIN_THRESHOLD_MM;

	let mapped = mapWeatherCode(current.weather_code);
	const RAINY_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82]);
	if (!isRaining && RAINY_CODES.has(current.weather_code)) {
		// Code says rain pero wala o trace lang ang bumabagsak
		mapped =
			precipitationNow > 0
				? { label: "Light drizzle", icon: "water" }
				: { label: "Cloudy", icon: "cloud" };
	}

	return {
		temperature: Math.round(current.temperature_2m),
		feelsLike: Math.round(current.apparent_temperature),
		humidity: Math.round(current.relative_humidity_2m),
		windSpeed: Math.round(current.wind_speed_10m),
		precipitationNow,
		isRaining,
		rainChance: data.daily.precipitation_probability_max?.[0] ?? null,
		description: mapped.label,
		icon: mapped.icon,
		weatherCode: current.weather_code,
		isDay: current.is_day === 1,
		high: Math.round(data.daily.temperature_2m_max[0]),
		low: Math.round(data.daily.temperature_2m_min[0]),
		location: PULILAN.label,
		updatedAt: current.time,
		fetchedAt: Date.now(),
	};
}
