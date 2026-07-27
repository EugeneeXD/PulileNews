const REMEMBER_KEY = "pulilenews_remember_me";
const EMAIL_KEY = "pulilenews_saved_email";

export function loadRememberMePreference() {
	if (typeof window === "undefined") {
		return { rememberMe: false, email: "" };
	}

	const rememberMe = localStorage.getItem(REMEMBER_KEY) === "true";
	const email = rememberMe ? localStorage.getItem(EMAIL_KEY) || "" : "";

	return { rememberMe, email };
}

export function saveRememberMePreference(rememberMe, email = "") {
	if (typeof window === "undefined") return;

	localStorage.setItem(REMEMBER_KEY, rememberMe ? "true" : "false");

	if (rememberMe && email.trim()) {
		localStorage.setItem(EMAIL_KEY, email.trim());
	} else {
		localStorage.removeItem(EMAIL_KEY);
	}
}

export function clearRememberMePreference() {
	if (typeof window === "undefined") return;

	localStorage.removeItem(REMEMBER_KEY);
	localStorage.removeItem(EMAIL_KEY);
}
