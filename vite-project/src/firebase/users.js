import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "./config.js";

export async function getUserProfile(uid) {
	const snap = await getDoc(doc(db, "users", uid));
	return snap.exists() ? snap.data() : null;
}

export async function saveUserProfile(uid, { firstName, lastName, email }) {
	await setDoc(doc(db, "users", uid), {
		firstName: firstName.trim(),
		lastName: lastName.trim(),
		fullName: `${firstName.trim()} ${lastName.trim()}`.trim(),
		email: email.trim().toLowerCase(),
		role: "user",
		createdAt: serverTimestamp(),
	});
}

export async function ensureUserProfile(uid, { displayName, email, photoURL, provider, facebookId }) {
	const ref = doc(db, "users", uid);
	const existing = await getDoc(ref);
	const existingData = existing.exists() ? existing.data() : {};

	const nameSource = displayName?.trim() || existingData.fullName || "";
	const parts = nameSource.split(/\s+/).filter(Boolean);
	const firstName = existingData.firstName || parts[0] || "";
	const lastName = existingData.lastName || parts.slice(1).join(" ") || "";

	const nextPhoto = photoURL || existingData.photoURL || "";

	await setDoc(
		ref,
		{
			firstName,
			lastName,
			fullName: nameSource || `${firstName} ${lastName}`.trim() || email || "",
			email: (email || existingData.email || "").toLowerCase(),
			photoURL: nextPhoto,
			provider: provider || existingData.provider || "",
			role: existingData.role || "user",
			...(facebookId ? { facebookId } : {}),
			...(existing.exists() ? { updatedAt: serverTimestamp() } : { createdAt: serverTimestamp() }),
		},
		{ merge: true },
	);
}
