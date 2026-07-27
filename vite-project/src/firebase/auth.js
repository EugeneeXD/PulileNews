import {
	createUserWithEmailAndPassword,
	signInWithEmailAndPassword,
	signOut,
	updateProfile,
	setPersistence,
	browserLocalPersistence,
	browserSessionPersistence,
	GoogleAuthProvider,
	FacebookAuthProvider,
	signInWithPopup,
	signInWithRedirect,
	signInWithCredential,
	getRedirectResult,
} from "firebase/auth";
import { auth } from "./config.js";
import { saveUserProfile, ensureUserProfile } from "./users.js";
import { clearRememberMePreference } from "../utils/rememberMe.js";
import {
	facebookLoginPublicProfile,
	fetchFacebookProfile,
	facebookPictureUrl,
	getFacebookAppId,
} from "../utils/facebookSdk.js";
import { refreshAuthSession } from "./authSync.js";
import { cacheUserAvatar } from "./avatarStorage.js";

const googleProvider = new GoogleAuthProvider();

const facebookProvider = new FacebookAuthProvider();
// Do not call addScope("email") here unless email is enabled under Meta:
// Use cases → Authentication and account creation → Permissions → email.
// public_profile is included by default; extra scopes can trigger "Invalid Scopes: email".

async function resolveAvatarUrl(uid, remoteUrl, accessToken) {
	if (!remoteUrl) return null;
	try {
		const cached = await cacheUserAvatar(uid, remoteUrl, accessToken);
		if (cached) return cached;
	} catch {
		// Storage rules or network — fall back to remote URL.
	}
	return remoteUrl;
}

async function saveSocialUser(user, providerName, { displayName, photoURL, facebookId, accessToken } = {}) {
	const name = displayName ?? user.displayName;
	const fbProvider = user.providerData?.find((p) => p.providerId === "facebook.com");
	let photo =
		photoURL ||
		user.photoURL ||
		fbProvider?.photoURL ||
		(facebookId ? facebookPictureUrl(facebookId) : null);

	if (photo && accessToken && providerName === "facebook") {
		photo = (await resolveAvatarUrl(user.uid, photo, accessToken)) || photo;
	}

	const profilePatch = {};
	if (name && name !== user.displayName) profilePatch.displayName = name;
	if (photo && photo !== user.photoURL) profilePatch.photoURL = photo;
	if (Object.keys(profilePatch).length > 0) {
		await updateProfile(user, profilePatch);
	}

	await ensureUserProfile(user.uid, {
		displayName: name,
		email: user.email,
		photoURL: photo,
		provider: providerName,
		facebookId,
	});

	await refreshAuthSession();
	return auth.currentUser ?? user;
}

async function signInWithSocialPopup(provider, providerName) {
	const result = await signInWithPopup(auth, provider);
	return saveSocialUser(result.user, providerName);
}

export async function configureAuthPersistence(rememberMe) {
	await setPersistence(auth, rememberMe ? browserLocalPersistence : browserSessionPersistence);
}

export function getAuthErrorMessage(error) {
	const code = error?.code ?? "";
	const raw = error?.message || "";
	if (/invalid scopes/i.test(raw) || /invalid-credential-or-provider-id/i.test(code)) {
		if (/invalid scopes|error_code=100/i.test(raw)) {
			return "Hindi naka-enable ang email sa Meta app, o gumamit ng VITE_FACEBOOK_APP_ID para sa SDK login. Meta: Use cases → Authentication → idagdag ang email permission. O idagdag ang Facebook App ID sa .env bilang VITE_FACEBOOK_APP_ID.";
		}
	}
	const messages = {
		"auth/invalid-credential-or-provider-id":
			"Hindi natanggap ang Facebook login. I-check ang Meta App ID sa .env (VITE_FACEBOOK_APP_ID) at Firebase Facebook settings.",
		"auth/email-already-in-use": "May account na sa email na ito.",
		"auth/invalid-email": "Invalid ang email address.",
		"auth/weak-password": "Password ay masyadong mahina. Gumamit ng mas malakas na password.",
		"auth/operation-not-allowed": "Hindi pa naka-enable ang sign-in method sa Firebase Console.",
		"auth/network-request-failed": "Walang internet connection. Subukan ulit.",
		"auth/invalid-credential": "Mali ang email o password.",
		"auth/user-not-found": "Walang account sa email na ito.",
		"auth/wrong-password": "Mali ang password.",
		"auth/too-many-requests": "Masyadong maraming attempts. Subukan ulit mamaya.",
		"auth/popup-closed-by-user": "Sinara ang sign-in window.",
		"auth/popup-blocked": "Na-block ang popup. Payagan ang popups para sa site na ito.",
		"auth/cancelled-popup-request": "Na-cancel ang sign-in.",
		"auth/account-exists-with-different-credential":
			"May account na sa email na ito gamit ang ibang sign-in method.",
		"auth/unauthorized-domain":
			"Hindi authorized ang domain na ito. I-check ang Firebase Authorized domains at Meta App Domains.",
	};
	return messages[code] || error?.message || "May naganap na error. Subukan ulit.";
}

export async function completeFacebookRedirectSignIn() {
	const result = await getRedirectResult(auth);
	if (!result?.user) return null;
	return saveSocialUser(result.user, "facebook");
}

export async function registerWithEmail(email, password, { firstName, lastName } = {}) {
	const credential = await createUserWithEmailAndPassword(auth, email, password);
	const displayName = [firstName, lastName].filter(Boolean).join(" ").trim();

	if (displayName) {
		await updateProfile(credential.user, { displayName });
	}

	await saveUserProfile(credential.user.uid, {
		firstName: firstName ?? "",
		lastName: lastName ?? "",
		email,
	});

	return credential.user;
}

export async function loginWithEmail(email, password) {
	const credential = await signInWithEmailAndPassword(auth, email, password);
	return credential.user;
}

export async function loginWithGoogle() {
	return signInWithSocialPopup(googleProvider, "google");
}

export async function loginWithFacebook() {
	// Firebase OAuth (popup/redirect) always requests email — fails if Meta app has no email permission.
	// SDK + signInWithCredential uses public_profile only.
	if (getFacebookAppId() && typeof window !== "undefined") {
		const accessToken = await facebookLoginPublicProfile();
		const credential = FacebookAuthProvider.credential(accessToken);
		const result = await signInWithCredential(auth, credential);

		let fbProfile = null;
		try {
			fbProfile = await fetchFacebookProfile(accessToken);
		} catch {
			// Fallback: providerData or graph picture URL by id below.
		}

		const fbProvider = result.user.providerData?.find((p) => p.providerId === "facebook.com");
		const facebookId = fbProfile?.id || fbProvider?.uid || null;
		const remotePhoto =
			(!fbProfile?.isSilhouette && fbProfile?.photoURL) ||
			result.user.photoURL ||
			fbProvider?.photoURL ||
			facebookPictureUrl(facebookId);

		return saveSocialUser(result.user, "facebook", {
			displayName: result.user.displayName || fbProfile?.name || fbProvider?.displayName,
			photoURL: remotePhoto,
			facebookId,
			accessToken,
		});
	}

	try {
		return await signInWithSocialPopup(facebookProvider, "facebook");
	} catch (err) {
		const code = err?.code ?? "";
		if (
			code === "auth/popup-blocked" ||
			code === "auth/operation-not-supported-in-this-environment"
		) {
			await signInWithRedirect(auth, facebookProvider);
			return null;
		}
		throw err;
	}
}

export async function syncFacebookAvatarForCurrentUser() {
	const user = auth.currentUser;
	if (!user) return null;

	const fb = user.providerData?.find((p) => p.providerId === "facebook.com");
	if (!fb?.uid) return null;

	let accessToken = null;
	let remote = facebookPictureUrl(fb.uid);

	if (getFacebookAppId() && typeof window !== "undefined") {
		try {
			const { loadFacebookSdk } = await import("../utils/facebookSdk.js");
			const FB = await loadFacebookSdk();
			accessToken = FB.getAuthResponse()?.accessToken || null;
			if (accessToken) {
				try {
					const profile = await fetchFacebookProfile(accessToken);
					if (profile?.photoURL && !profile.isSilhouette) {
						remote = profile.photoURL;
					}
				} catch {
					// use graph picture URL fallback
				}
			}
		} catch {
			// SDK unavailable
		}
	}

	const photo = (await resolveAvatarUrl(user.uid, remote, accessToken)) || remote;

	return saveSocialUser(user, "facebook", {
		displayName: user.displayName || fb.displayName,
		photoURL: photo,
		facebookId: fb.uid,
		accessToken,
	});
}

export async function logout() {
	await signOut(auth);
	clearRememberMePreference();
}
