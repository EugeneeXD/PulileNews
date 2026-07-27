import { supabase, isSupabaseConfigured } from "./config.js";

/**
 * Generic Supabase realtime subscription for a public table.
 * Important: ONE `.on('postgres_changes')` only, then `.subscribe()` —
 * chaining multiple `.on()` crashes newer @supabase/supabase-js.
 * Returns an unsubscribe function (never throws to the UI).
 */
export function subscribeToTable(table, { onInsert, onUpdate, onDelete, filter } = {}) {
	if (!isSupabaseConfigured || !supabase || !table) return () => {};

	try {
		const config = {
			event: "*",
			schema: "public",
			table,
		};
		if (filter) config.filter = filter;

		const channelName = `rt:${table}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;
		const channel = supabase.channel(channelName);

		channel.on("postgres_changes", config, (payload) => {
			try {
				if (payload.eventType === "INSERT") onInsert?.(payload.new);
				else if (payload.eventType === "UPDATE") onUpdate?.(payload.new, payload.old);
				else if (payload.eventType === "DELETE") onDelete?.(payload.old);
			} catch (err) {
				console.warn(`realtime ${table} handler:`, err?.message || err);
			}
		});

		channel.subscribe((status) => {
			if (status === "CHANNEL_ERROR") {
				console.warn(`realtime ${table}: channel error (check supabase/realtime-all.sql)`);
			}
		});

		return () => {
			try {
				supabase.removeChannel(channel);
			} catch {
				// ignore cleanup errors
			}
		};
	} catch (err) {
		console.warn(`subscribeToTable(${table}):`, err?.message || err);
		return () => {};
	}
}
