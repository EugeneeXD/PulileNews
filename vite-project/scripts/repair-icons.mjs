import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcDir = path.join(__dirname, "..", "src");

const MATERIAL_ICONS = new Set([
	"location_city", "notifications", "wb_sunny", "location_on", "event", "tune",
	"verified", "more_horiz", "thumb_up", "chat_bubble", "share", "bookmark",
	"campaign", "timer", "construction", "water", "bolt", "delete", "emergency",
	"shield", "volume_up", "help", "edit", "sentiment_neutral", "place", "image",
	"check_circle", "info", "arrow_back", "send", "mail", "lock", "visibility",
	"login", "lock_reset", "person_add", "home", "newspaper", "groups", "person",
]);

const TEXT_STYLES = {
	"PuliLeNews": 'color: "#1565C0", fontSize: 15, fontWeight: "bold"',
	"Pulilan, Bulacan": 'color: "#90A4AE", fontSize: 10',
	"Good morning, Juan! 👋": 'color: "#FFFFFF", fontSize: 18, marginBottom: 1, marginLeft: 16',
	"Stay informed,": 'color: "#FFFFFF", fontSize: 14, marginLeft: 16',
	"Stay safe.": 'color: "#FFFFFF", fontSize: 14, marginBottom: 13, marginLeft: 16',
	"32°C Sunny": 'color: "#FFFFFF", fontSize: 12',
	"Latest Updates": 'color: "#1A237E", fontSize: 16, fontWeight: "bold"',
	"Filter": 'color: "#1565C0", fontSize: 12',
	"Road & Infrastructure": 'color: "#1565C0", fontSize: 12',
	"selected category": 'color: "#90A4AE", fontSize: 11',
	"Review Your Report": 'color: "#1A237E", fontSize: 17, marginBottom: 13, marginLeft: 21',
	"Report Title": 'color: "#1A237E", fontSize: 13',
	"Create Account": 'color: "#1565C0", fontSize: 24, fontWeight: "bold", marginBottom: 8',
	"Welcome Back": 'color: "#1565C0", fontSize: 24, fontWeight: "bold", marginBottom: 8',
	"Sign in to continue to PuliLeNews.": 'color: "#546E7A", fontSize: 14, marginBottom: 24',
	"Join PuliLeNews and stay informed and safe.": 'color: "#546E7A", fontSize: 14, marginBottom: 24',
	"Submit a Report": 'color: "#1A237E", fontSize: 17',
	"Select Category": 'color: "#1A237E", fontSize: 17',
};

function getTextStyle(inner, color, size, extraStyle) {
	if (TEXT_STYLES[inner]) return TEXT_STYLES[inner];
	if (/^\d+$/.test(inner)) {
		const marginRight = extraStyle.match(/marginRight:\s*(\d+)/)?.[1];
		return `color: "${color}", fontSize: 12, fontWeight: "bold"${marginRight ? `, marginRight: ${marginRight}` : ""}`;
	}
	if (inner.length > 30) {
		return `color: "${color}", fontSize: 15, fontWeight: "bold", marginBottom: 13`;
	}
	const base = `color: "${color}", fontSize: ${size}`;
	return extraStyle ? `${base}, ${extraStyle}` : base;
}

function repairContent(content) {
	let next = content;

	next = next.replace(
		/<Icon\s+([\s\S]*?)>\s*\{"([^"]+)"\}\s*<\/Text>/g,
		(match, props, inner) => {
			const name = props.match(/name="([^"]+)"/)?.[1];
			const color = props.match(/color="([^"]+)"/)?.[1] || "#546E7A";
			const size = props.match(/size=\{(\d+)\}/)?.[1] || "14";
			const styleMatch = props.match(/style=\{\{([\s\S]*?)\}\}/);
			const extraStyle = styleMatch?.[1]?.trim().replace(/,\s*$/, "") || "";

			if (inner === name || (MATERIAL_ICONS.has(inner) && inner === name)) {
				const styleProp = extraStyle ? ` style={{ ${extraStyle} }}` : "";
				return `<Icon name="${name}" size={${size}} color="${color}"${styleProp} />`;
			}

			if (/^\d+$/.test(inner) && MATERIAL_ICONS.has(name)) {
				const countStyle = getTextStyle(inner, color, size, extraStyle);
				const iconStyle = extraStyle.includes("marginBottom")
					? ` style={{ ${extraStyle} }}`
					: ' style={{ marginRight: 6 }}';
				return `<Icon name="${name}" size={20} color="${color}"${iconStyle} /><Text style={{ ${countStyle} }}>{"${inner}"}</Text>`;
			}

			if (MATERIAL_ICONS.has(name) && !MATERIAL_ICONS.has(inner)) {
				return `<Text style={{ ${getTextStyle(inner, color, size, extraStyle)} }}>{"${inner}"}</Text>`;
			}

			const styleProp = extraStyle ? ` style={{ ${extraStyle} }}` : "";
			return `<Icon name="${name}" size={${size}} color="${color}"${styleProp} />`;
		},
	);

	next = next.replace(/<Text\s+style=\{\{\s*(marginRight:\s*\d+\s*)?\}\}\s*\/>/g, "");
	next = next.replace(/<Text\s+style=\{\{\s*\}\}\s*\/>/g, "");

	next = next.replace(
		/<Text\s+style=\{\{\s*\}\}>\s*\{"([^"]+)"\}\s*<\/Text>/g,
		(match, inner) => {
			if (inner === "Pulilan, Bulacan") {
				return `<Text style={{ color: "#90A4AE", fontSize: 10 }}>{"${inner}"}</Text>`;
			}
			return match;
		},
	);

	return next;
}

function transformFile(filePath) {
	const original = fs.readFileSync(filePath, "utf8");
	const repaired = repairContent(original);
	if (repaired !== original) {
		fs.writeFileSync(filePath, repaired, "utf8");
		console.log(`Repaired: ${path.relative(srcDir, filePath)}`);
	}
}

for (const file of [
	"Users/Home.jsx",
	"Users/Report.jsx",
	"Users/Review.jsx",
	"Users/Details.jsx",
	"Users/Login.jsx",
	"Users/Register.jsx",
]) {
	transformFile(path.join(srcDir, file));
}
