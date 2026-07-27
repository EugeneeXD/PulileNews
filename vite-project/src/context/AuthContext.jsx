import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../firebase/config.js";
import { getUserProfile } from "../firebase/users.js";
import { registerAuthRefreshHandler } from "../firebase/authSync.js";
import { syncFacebookAvatarForCurrentUser } from "../firebase/auth.js";
import {
	getDisplayName,
	getFirstName,
	getPhotoURL,
	getTimeGreeting,
} from "../utils/userDisplay.js";
import { registerAppUser, getUserBlockStatus } from "../supabase/appUsers.js";

function isStableAvatarUrl(url) {
	if (!url?.trim()) return false;
	return (
		url.includes("firebasestorage.googleapis.com") ||
		url.includes("firebasestorage.app") ||
		url.includes("googleusercontent.com")
	);
}

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
	const [user, setUser] = useState(null);
	const [profile, setProfile] = useState(null);
	const [loading, setLoading] = useState(true);
	const [isBlocked, setIsBlocked] = useState(false);
	const [blockReason, setBlockReason] = useState(null);
	const [authRevision, setAuthRevision] = useState(0);
	const avatarSyncUidRef = useRef(null);

	const reloadAuthState = useCallback(async () => {
		const current = auth.currentUser;
		if (!current) {
			setUser(null);
			setProfile(null);
			setIsBlocked(false);
			setBlockReason(null);
			setAuthRevision((r) => r + 1);
			return;
		}
		try {
			await current.reload();
		} catch {
			// ignore reload errors
		}
		setUser(auth.currentUser);
		try {
			const doc = await getUserProfile(current.uid);
			setProfile(doc);
		} catch {
			setProfile(null);
		}
		setAuthRevision((r) => r + 1);
	}, []);

	useEffect(() => {
		registerAuthRefreshHandler(reloadAuthState);
	}, [reloadAuthState]);

	useEffect(() => {
		const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
			setUser(firebaseUser);

			if (firebaseUser) {
				let doc = null;
				try {
					doc = await getUserProfile(firebaseUser.uid);
					setProfile(doc);
				} catch {
					setProfile(null);
				}
				const ctx = { user: firebaseUser, profile: doc };
				// Para mareceive ang news / registration notifications (is_admin para sa admin bell)
				await registerAppUser(firebaseUser.uid, {
					isAdmin: doc?.role === "admin",
					displayName: getDisplayName(ctx),
					email: firebaseUser.email || null,
					photoURL: getPhotoURL(ctx),
				});
				try {
					const status = await getUserBlockStatus(firebaseUser.uid);
					setIsBlocked(Boolean(status.blocked) && doc?.role !== "admin");
					setBlockReason(status.reason || null);
				} catch {
					setIsBlocked(false);
					setBlockReason(null);
				}
			} else {
				setProfile(null);
				setIsBlocked(false);
				setBlockReason(null);
			}

			setLoading(false);
			setAuthRevision((r) => r + 1);
		});

		return unsubscribe;
	}, []);

	// Re-check block status when tab becomes visible (admin may have just blocked)
	useEffect(() => {
		if (!user?.uid || loading) return undefined;
		const check = async () => {
			try {
				const status = await getUserBlockStatus(user.uid);
				const role = profile?.role || "user";
				setIsBlocked(Boolean(status.blocked) && role !== "admin");
				setBlockReason(status.reason || null);
			} catch {
				// ignore
			}
		};
		const onVis = () => {
			if (typeof document !== "undefined" && document.visibilityState === "visible") check();
		};
		if (typeof document !== "undefined") {
			document.addEventListener("visibilitychange", onVis);
		}
		const id = setInterval(check, 30000);
		return () => {
			clearInterval(id);
			if (typeof document !== "undefined") {
				document.removeEventListener("visibilitychange", onVis);
			}
		};
	}, [user?.uid, loading, profile?.role]);

	// Sync Facebook profile photo to Firebase Storage when still missing or only a generic FB URL.
	useEffect(() => {
		if (!user || loading) return;
		const fb = user.providerData?.find((p) => p.providerId === "facebook.com");
		if (!fb) return;
		if (avatarSyncUidRef.current === user.uid) return;

		const currentPhoto = getPhotoURL({ user, profile });
		if (isStableAvatarUrl(currentPhoto)) {
			avatarSyncUidRef.current = user.uid;
			return;
		}

		let cancelled = false;
		(async () => {
			try {
				await syncFacebookAvatarForCurrentUser();
				if (!cancelled) await reloadAuthState();
			} catch {
				// ignore
			} finally {
				if (!cancelled) avatarSyncUidRef.current = user.uid;
			}
		})();

		return () => {
			cancelled = true;
		};
	}, [user, profile, loading, reloadAuthState]);

	const value = useMemo(() => {
		const ctx = { user, profile, loading };
		const role = profile?.role || "user";
		return {
			...ctx,
			role,
			isAdmin: role === "admin",
			isBlocked: role === "admin" ? false : isBlocked,
			blockReason: role === "admin" ? null : blockReason,
			firstName: getFirstName(ctx),
			displayName: getDisplayName(ctx),
			photoURL: getPhotoURL(ctx),
			greeting: getTimeGreeting(),
			greetingMessage: `${getTimeGreeting()}, ${getFirstName(ctx)}!`,
			refreshAuthSession: reloadAuthState,
		};
	}, [user, profile, loading, isBlocked, blockReason, authRevision, reloadAuthState]);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
	const context = useContext(AuthContext);
	if (!context) {
		throw new Error("useAuth must be used within AuthProvider");
	}
	return context;
}
