import { useCallback, useEffect, useRef, useState } from "react";
import { fetchPulilanWeather } from "../services/weather.js";
import { getWeatherTheme, getWeatherScene } from "../utils/weatherTheme.js";

const REFRESH_MS = 5 * 60 * 1000; // every 5 minutes
const STALE_MS = 2 * 60 * 1000; // refetch on tab focus if older than 2 minutes

export default function useWeather() {
	const [weather, setWeather] = useState(null);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState("");
	const lastFetchRef = useRef(0);
	const mountedRef = useRef(true);

	const loadWeather = useCallback(async ({ silent = false } = {}) => {
		if (!silent) setRefreshing(true);
		try {
			const data = await fetchPulilanWeather();
			if (!mountedRef.current) return;
			lastFetchRef.current = Date.now();
			setWeather(data);
			setError("");
		} catch {
			if (!mountedRef.current) return;
			setError("Weather unavailable");
		} finally {
			if (mountedRef.current) {
				setLoading(false);
				setRefreshing(false);
			}
		}
	}, []);

	useEffect(() => {
		mountedRef.current = true;
		loadWeather({ silent: true });

		const intervalId = window.setInterval(() => loadWeather({ silent: true }), REFRESH_MS);

		// Refresh kapag binalikan ang tab at luma na ang data
		const onVisible = () => {
			if (document.visibilityState === "visible" && Date.now() - lastFetchRef.current > STALE_MS) {
				loadWeather({ silent: true });
			}
		};
		document.addEventListener("visibilitychange", onVisible);
		window.addEventListener("focus", onVisible);

		return () => {
			mountedRef.current = false;
			window.clearInterval(intervalId);
			document.removeEventListener("visibilitychange", onVisible);
			window.removeEventListener("focus", onVisible);
		};
	}, [loadWeather]);

	const label = weather
		? `${weather.temperature}°C ${weather.description}`
		: loading
			? "Loading weather..."
			: error || "Weather unavailable";

	const fallbackIsDay = new Date().getHours() >= 6 && new Date().getHours() < 18;
	const themeInput = weather
		? { weatherCode: weather.weatherCode, isDay: weather.isDay, isRaining: weather.isRaining }
		: { weatherCode: 0, isDay: fallbackIsDay };

	return {
		weather,
		loading,
		refreshing,
		error,
		label,
		icon: weather?.icon ?? "wb_sunny",
		theme: getWeatherTheme(themeInput),
		scene: getWeatherScene(themeInput),
		refresh: () => loadWeather(),
	};
}
