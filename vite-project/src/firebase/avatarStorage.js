import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { storage } from "./config.js";

function withAccessToken(url, accessToken) {
	if (!accessToken || url.includes("access_token=")) return url;
	const sep = url.includes("?") ? "&" : "?";
	return `${url}${sep}access_token=${encodeURIComponent(accessToken)}`;
}

/**
 * Download Facebook (or other) profile image and store in Firebase Storage for stable display.
 */
export async function cacheUserAvatar(uid, remoteUrl, accessToken) {
	if (!uid || !remoteUrl) return null;

	const fetchUrl = withAccessToken(remoteUrl, accessToken);
	const res = await fetch(fetchUrl);
	if (!res.ok) return null;

	const blob = await res.blob();
	if (!blob.size) return null;

	const storageRef = ref(storage, `avatars/${uid}/profile.jpg`);
	await uploadBytes(storageRef, blob, {
		contentType: blob.type || "image/jpeg",
		cacheControl: "public,max-age=604800",
	});
	return getDownloadURL(storageRef);
}
