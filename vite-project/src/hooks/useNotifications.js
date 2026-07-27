import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { isSupabaseConfigured } from "../supabase/config.js";
import {
	listNotifications,
	getUnreadCount,
	markAllNotificationsRead,
	markNotificationRead,
	subscribeToNotifications,
	registerAppUser,
} from "../supabase/notifications.js";

export default function useNotifications() {
	const { user, isAdmin } = useAuth();
	const userId = user?.uid;

	const [notifications, setNotifications] = useState([]);
	const [unreadCount, setUnreadCount] = useState(0);
	const [loading, setLoading] = useState(false);

	const refresh = useCallback(async () => {
		if (!isSupabaseConfigured || !userId) {
			setNotifications([]);
			setUnreadCount(0);
			return;
		}
		setLoading(true);
		try {
			// Siguraduhing naka-register ang user; i-flag ang admin para sa registration notifs
			await registerAppUser(userId, { isAdmin: !!isAdmin });
			const [list, count] = await Promise.all([
				listNotifications(userId),
				getUnreadCount(userId),
			]);
			setNotifications(list);
			setUnreadCount(count);
		} catch {
			// keep previous state on failure
		} finally {
			setLoading(false);
		}
	}, [userId, isAdmin]);

	useEffect(() => {
		refresh();
	}, [refresh]);

	// Realtime: bagong notification → agad lumabas sa bell (walang refresh)
	useEffect(() => {
		if (!isSupabaseConfigured || !userId) return undefined;
		const unsubscribe = subscribeToNotifications(userId, (row) => {
			if (!row?.id) return;
			setNotifications((prev) => {
				if (prev.some((n) => n.id === row.id)) return prev;
				return [row, ...prev];
			});
			if (!row.read) setUnreadCount((prev) => prev + 1);
		});

		// Fallback: kapag bumalik sa tab, i-refresh ang bell (kung delayed ang realtime)
		const onVis = () => {
			if (typeof document !== "undefined" && document.visibilityState === "visible") {
				refresh();
			}
		};
		if (typeof document !== "undefined") {
			document.addEventListener("visibilitychange", onVis);
		}

		return () => {
			unsubscribe?.();
			if (typeof document !== "undefined") {
				document.removeEventListener("visibilitychange", onVis);
			}
		};
	}, [userId, refresh]);

	const markAllRead = useCallback(async () => {
		if (!userId) return;
		setUnreadCount(0);
		setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
		try {
			await markAllNotificationsRead(userId);
		} catch {
			refresh();
		}
	}, [userId, refresh]);

	const markOneRead = useCallback(
		async (id) => {
			if (!id) return;
			setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
			setUnreadCount((prev) => Math.max(0, prev - 1));
			try {
				await markNotificationRead(id);
			} catch {
				refresh();
			}
		},
		[refresh],
	);

	return { notifications, unreadCount, loading, refresh, markAllRead, markOneRead };
}
