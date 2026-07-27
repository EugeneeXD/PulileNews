import { supabase, isSupabaseConfigured } from "./config.js";
import { notifyUsersOfCommunityEvent, notifyAdminsOfEventRegistration } from "./notifications.js";
import { subscribeToTable } from "./realtime.js";

function ensureReady() {
	if (!isSupabaseConfigured || !supabase) {
		throw new Error("Supabase is not configured.");
	}
}

function wrapError(error) {
	const msg = error?.message || "";
	if (/community_events/i.test(msg) && /does not exist|schema cache/i.test(msg)) {
		return new Error("Walang table na community_events. I-run ang supabase/community-events.sql sa SQL Editor.");
	}
	return error;
}

/** Upcoming / recently posted community events (newest first). */
export async function listCommunityEvents({ limit = 50 } = {}) {
	ensureReady();
	const { data, error } = await supabase
		.from("community_events")
		.select("*")
		.order("created_at", { ascending: false })
		.limit(limit);
	if (error) throw wrapError(error);
	return data ?? [];
}

/** Create a leadership / community event (admin). */
export async function createCommunityEvent(payload) {
	ensureReady();
	const { data, error } = await supabase
		.from("community_events")
		.insert([
			{
				title: payload.title,
				category: payload.category || "Leadership",
				description: payload.description || null,
				event_date: payload.eventDate,
				event_time: payload.eventTime || null,
				location: payload.location || null,
				latitude: payload.latitude ?? null,
				longitude: payload.longitude ?? null,
				image_url: payload.imageUrl || null,
				cta_label: payload.ctaLabel || "Register Now",
				is_primary: payload.isPrimary !== false,
			},
		])
		.select()
		.single();
	if (error) throw wrapError(error);

	// I-notify ang lahat ng registered users
	try {
		const { count } = await notifyUsersOfCommunityEvent(data);
		data._notifiedCount = count;
	} catch (notifyError) {
		console.warn("notifyUsersOfCommunityEvent:", notifyError?.message);
	}

	return data;
}

/** Delete a community event (admin). */
export async function deleteCommunityEvent(id) {
	ensureReady();
	const { error } = await supabase.from("community_events").delete().eq("id", id);
	if (error) throw wrapError(error);
	return true;
}

function wrapRegError(error) {
	const msg = error?.message || "";
	if (/community_event_registrations/i.test(msg) && /does not exist|schema cache/i.test(msg)) {
		return new Error(
			"Walang table na community_event_registrations. I-run ang supabase/community-event-registrations.sql.",
		);
	}
	if (/duplicate|unique/i.test(msg)) {
		return new Error("Naka-register ka na sa event na ito.");
	}
	return wrapError(error);
}

/** Mag-register ang user sa isang community event. */
export async function registerForCommunityEvent(
	eventId,
	{ userId, userName, userPhoto, userEmail, eventTitle } = {},
) {
	ensureReady();
	if (!userId) throw new Error("Mag-login muna para mag-register.");
	if (!eventId) throw new Error("Walang event id.");

	const { data, error } = await supabase
		.from("community_event_registrations")
		.insert([
			{
				event_id: eventId,
				user_id: userId,
				user_name: userName || "User",
				user_photo: userPhoto || null,
				user_email: userEmail || null,
			},
		])
		.select()
		.single();
	if (error) throw wrapRegError(error);

	// I-notify ang admin(s) tungkol sa bagong registrant
	try {
		await notifyAdminsOfEventRegistration({
			eventId,
			eventTitle: eventTitle || null,
			userName: userName || "User",
		});
	} catch (notifyError) {
		console.warn("notifyAdminsOfEventRegistration:", notifyError?.message);
	}

	return data;
}

/** I-cancel ang registration ng user. */
export async function unregisterFromCommunityEvent(eventId, userId) {
	ensureReady();
	const { error } = await supabase
		.from("community_event_registrations")
		.delete()
		.eq("event_id", eventId)
		.eq("user_id", userId);
	if (error) throw wrapRegError(error);
	return true;
}

/** Listahan ng naka-register sa isang event (admin). */
export async function listEventRegistrations(eventId) {
	ensureReady();
	const { data, error } = await supabase
		.from("community_event_registrations")
		.select("*")
		.eq("event_id", eventId)
		.order("created_at", { ascending: true });
	if (error) throw wrapRegError(error);
	return data ?? [];
}

/** Bilang ng registrants per event id. */
export async function countRegistrationsByEvent(eventIds) {
	ensureReady();
	if (!eventIds?.length) return new Map();
	const { data, error } = await supabase
		.from("community_event_registrations")
		.select("event_id")
		.in("event_id", eventIds);
	if (error) throw wrapRegError(error);
	const map = new Map();
	for (const row of data || []) {
		map.set(row.event_id, (map.get(row.event_id) || 0) + 1);
	}
	return map;
}

/** Naka-register ba ang user sa mga events? Returns Set of event_ids. */
export async function listUserRegisteredEventIds(userId, eventIds) {
	ensureReady();
	if (!userId || !eventIds?.length) return new Set();
	const { data, error } = await supabase
		.from("community_event_registrations")
		.select("event_id")
		.eq("user_id", userId)
		.in("event_id", eventIds);
	if (error) throw wrapRegError(error);
	return new Set((data || []).map((row) => row.event_id));
}

/** Live updates for community events. */
export function subscribeToCommunityEvents(handlers) {
	return subscribeToTable("community_events", handlers);
}
