/** Lets firebase/auth.js refresh AuthContext after profile updates (avoids circular imports). */
let handler = null;

export function registerAuthRefreshHandler(fn) {
	handler = fn;
}

export async function refreshAuthSession() {
	if (handler) await handler();
}
