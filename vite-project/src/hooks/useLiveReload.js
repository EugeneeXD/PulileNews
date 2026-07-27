import { useEffect, useRef } from "react";
import { isSupabaseConfigured } from "../supabase/config.js";

/**
 * Keep a user screen in sync without a full page refresh.
 * - Calls `onReload` when the tab becomes visible / window focused
 * - Optional light polling as fallback if Supabase Realtime isn't enabled yet
 * - `subscribe` should return an unsubscribe fn (realtime)
 *
 * @param {() => void|Promise<void>} onReload  quiet reload (no loading spinner)
 * @param {() => (() => void)|void} subscribe  setup realtime; return cleanup
 * @param {object} [options]
 * @param {number} [options.pollMs]  polling interval; 0 = off (default 25000)
 * @param {any[]} [options.deps]     re-bind when these change
 */
export default function useLiveReload(onReload, subscribe, { pollMs = 25000, deps = [] } = {}) {
	const reloadRef = useRef(onReload);
	reloadRef.current = onReload;

	useEffect(() => {
		if (!isSupabaseConfigured) return undefined;

		const quiet = () => {
			try {
				const result = reloadRef.current?.();
				if (result?.catch) result.catch(() => {});
			} catch {
				// ignore
			}
		};

		let unsub = () => {};
		try {
			unsub = subscribe?.(quiet) || (() => {});
		} catch (err) {
			console.warn("useLiveReload subscribe:", err?.message || err);
		}

		const onFocus = () => quiet();
		const onVis = () => {
			if (typeof document !== "undefined" && document.visibilityState === "visible") quiet();
		};

		if (typeof window !== "undefined") {
			window.addEventListener("focus", onFocus);
			document.addEventListener("visibilitychange", onVis);
		}

		const pollId = pollMs > 0 ? setInterval(quiet, pollMs) : null;

		return () => {
			try {
				unsub?.();
			} catch {
				// ignore
			}
			if (pollId) clearInterval(pollId);
			if (typeof window !== "undefined") {
				window.removeEventListener("focus", onFocus);
				document.removeEventListener("visibilitychange", onVis);
			}
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- deps provided by caller
	}, deps);
}
