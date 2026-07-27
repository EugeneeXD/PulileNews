/** PuliLeNews brand colors */
export const colors = {
	primary: "#004D99",
	primaryLight: "#1565C0",
	primaryMedium: "#003D7A",
	primaryBg: "#E3F2FD",
	primaryBgLight: "#BBDEFB",
	textDark: "#004D99",
	accent: "#1B438B",
};

export const gradients = {
	primary: [colors.primaryLight, colors.primary],
	primaryReverse: [colors.primary, colors.primaryLight],
	hero: [colors.primaryLight, colors.primaryMedium, colors.primary],
	card: [colors.primaryBgLight, colors.primaryBg],
};

export const shadows = {
	primary: "#004D991A",
	primarySoft: "#004D990D",
	primaryMedium: "#004D9912",
};

export const borders = {
	primary: "#004D992E",
	primaryStrong: "#004D9933",
	primarySubtle: "#004D990F",
};

/** White text for buttons, pills, and badges on primary/colored backgrounds */
export const textOnPrimary = {
	color: "#FFFFFF",
};
