const SDK_URL = "https://connect.facebook.net/en_US/sdk.js";
const FB_API_VERSION = "v21.0";

let initPromise = null;

export function getFacebookAppId() {
	return import.meta.env.VITE_FACEBOOK_APP_ID?.trim() || "";
}

/** Load Meta JS SDK (browser only). */
export function loadFacebookSdk() {
	if (typeof window === "undefined") {
		return Promise.reject(new Error("Facebook login is only available in the browser."));
	}

	const appId = getFacebookAppId();
	if (!appId) {
		return Promise.reject(
			new Error(
				"Idagdag ang VITE_FACEBOOK_APP_ID sa .env (same App ID sa Firebase → Authentication → Facebook).",
			),
		);
	}

	if (initPromise) return initPromise;

	initPromise = new Promise((resolve, reject) => {
		const finishInit = () => {
			try {
				window.FB.init({
					appId,
					cookie: true,
					xfbml: false,
					version: FB_API_VERSION,
				});
				resolve(window.FB);
			} catch (err) {
				reject(err);
			}
		};

		if (window.FB) {
			finishInit();
			return;
		}

		window.fbAsyncInit = finishInit;

		const existing = document.querySelector(`script[src="${SDK_URL}"]`);
		if (existing) {
			existing.addEventListener("load", () => {
				if (window.FB) finishInit();
			});
			return;
		}

		const script = document.createElement("script");
		script.src = SDK_URL;
		script.async = true;
		script.defer = true;
		script.crossOrigin = "anonymous";
		script.onerror = () => reject(new Error("Hindi ma-load ang Facebook SDK."));
		document.body.appendChild(script);
	});

	return initPromise;
}

/**
 * Facebook login with public_profile only (avoids Firebase OAuth always requesting email scope).
 * Returns an access token for Firebase signInWithCredential.
 */
export function facebookLoginPublicProfile() {
	return loadFacebookSdk().then(
		(FB) =>
			new Promise((resolve, reject) => {
				FB.login(
					(response) => {
						const token = response.authResponse?.accessToken;
						if (token) {
							resolve(token);
							return;
						}
						const err = new Error("Na-cancel ang Facebook login.");
						err.code = "auth/popup-closed-by-user";
						reject(err);
					},
					{ scope: "public_profile" },
				);
			}),
	);
}

/** Name + profile photo from Graph API (Firebase often omits photoURL with SDK login). */
export async function fetchFacebookProfile(accessToken) {
	const FB = await loadFacebookSdk();

	const fromGraph = () =>
		new Promise((resolve, reject) => {
			FB.api(
				"/me",
				{
					fields: "id,name,picture.width(480).height(480)",
					access_token: accessToken,
				},
				(response) => {
					if (!response || response.error) {
						reject(new Error(response?.error?.message || "Hindi makuha ang Facebook profile."));
						return;
					}
					const isSilhouette = Boolean(response.picture?.data?.is_silhouette);
					const photoURL =
						!isSilhouette && response.picture?.data?.url
							? response.picture.data.url
							: response.id
								? `https://graph.facebook.com/${response.id}/picture?width=480&height=480`
								: null;
					resolve({
						id: response.id,
						name: response.name || null,
						photoURL,
						isSilhouette,
					});
				},
			);
		});

	try {
		return await fromGraph();
	} catch {
		const fields = encodeURIComponent("id,name,picture.type(large)");
		const url = `https://graph.facebook.com/${FB_API_VERSION}/me?fields=${fields}&access_token=${encodeURIComponent(accessToken)}`;
		const res = await fetch(url);
		const data = await res.json().catch(() => ({}));
		if (!res.ok || data.error) {
			throw new Error(data.error?.message || "Hindi makuha ang Facebook profile.");
		}
		const photoURL =
			data.picture?.data?.url ||
			(data.id ? `https://graph.facebook.com/${data.id}/picture?width=480&height=480` : null);
		return {
			id: data.id,
			name: data.name || null,
			photoURL,
		};
	}
}

export function facebookPictureUrl(facebookUserId, size = 480) {
	if (!facebookUserId) return null;
	return `https://graph.facebook.com/${facebookUserId}/picture?width=${size}&height=${size}`;
}
