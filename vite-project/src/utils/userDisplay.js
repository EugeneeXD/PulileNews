export function getTimeGreeting(date = new Date()) {
	const hour = date.getHours();
	if (hour >= 5 && hour < 12) return "Good morning";
	if (hour >= 12 && hour < 18) return "Good afternoon";
	return "Good evening";
}

export function getFirstName({ profile, user } = {}) {
	if (profile?.firstName?.trim()) return profile.firstName.trim();
	if (profile?.fullName?.trim()) return profile.fullName.trim().split(/\s+/)[0];
	if (user?.displayName?.trim()) return user.displayName.trim().split(/\s+/)[0];
	if (user?.email) return user.email.split("@")[0];
	return "User";
}

export function getDisplayName({ profile, user } = {}) {
	if (profile?.fullName?.trim()) return profile.fullName.trim();
	if (user?.displayName?.trim()) return user.displayName.trim();
	if (profile?.firstName?.trim()) {
		return [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
	}
	if (user?.email) return user.email;
	return "User";
}

export function getPhotoURL({ profile, user } = {}) {
	if (user?.photoURL) return user.photoURL;
	if (profile?.photoURL) return profile.photoURL;
	if (profile?.facebookId) {
		return `https://graph.facebook.com/${profile.facebookId}/picture?width=480&height=480`;
	}
	return null;
}

export function getInitials(name = "") {
	const parts = name.trim().split(/\s+/).filter(Boolean);
	if (parts.length === 0) return "U";
	if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
	return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
