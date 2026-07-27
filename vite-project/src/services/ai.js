/**
 * Groq AI (libre) — urgency scoring + fake/troll + duplicate detection.
 * Docs: https://console.groq.com/docs
 */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const MODEL = "llama-3.1-8b-instant";
/** Vision model — tingnan kung related ba ang picture sa concern text */
const VISION_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";

const API_KEY = import.meta.env.VITE_GROQ_API_KEY;

export const isAiConfigured = Boolean(API_KEY);

/** Approximate distance in meters (Haversine). */
export function distanceMeters(a, b) {
	if (a?.latitude == null || a?.longitude == null || b?.latitude == null || b?.longitude == null) {
		return Infinity;
	}
	const R = 6371000;
	const toRad = (d) => (d * Math.PI) / 180;
	const dLat = toRad(b.latitude - a.latitude);
	const dLng = toRad(b.longitude - a.longitude);
	const lat1 = toRad(a.latitude);
	const lat2 = toRad(b.latitude);
	const h =
		Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(h));
}

const STOP_WORDS = new Set([
	"ang",
	"mga",
	"sa",
	"ng",
	"na",
	"ay",
	"at",
	"o",
	"po",
	"yung",
	"ung",
	"may",
	"meron",
	"ito",
	"yan",
	"the",
	"a",
	"an",
	"of",
	"in",
	"on",
	"to",
	"for",
	"and",
	"is",
	"are",
	"near",
	"malapit",
	"lugar",
	"area",
	"pulilan",
	"bulacan",
]);

function normalizeIssueText(concern) {
	return `${concern?.title || ""} ${concern?.description || ""}`
		.toLowerCase()
		.replace(/[^a-z0-9à-ÿñ\s]/gi, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function issueTokens(concern) {
	return normalizeIssueText(concern)
		.split(" ")
		.filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

/** Jaccard-ish overlap ng issue words (title + description), hindi location. */
function issueSimilarity(a, b) {
	const ta = new Set(issueTokens(a));
	const tb = new Set(issueTokens(b));
	if (!ta.size || !tb.size) return 0;
	let inter = 0;
	for (const t of ta) if (tb.has(t)) inter += 1;
	const union = ta.size + tb.size - inter;
	return union ? inter / union : 0;
}

/**
 * Kunin ang possible peer reports para sa duplicate check.
 * Batay sa PAREHONG CONCERN/ISSUE (title+description), HINDI sa lugar.
 */
export function findSimilarIssuePeers(concern, allConcerns, { limit = 8, minScore = 0.18 } = {}) {
	if (!concern?.id || !allConcerns?.length) return [];

	const scored = [];
	for (const other of allConcerns) {
		if (!other?.id || other.id === concern.id) continue;
		if (other.status === "resolved") continue;

		let sim = issueSimilarity(concern, other);
		if (other.category_id && other.category_id === concern.category_id) sim += 0.08;
		else if (other.category_label && other.category_label === concern.category_label) sim += 0.05;

		// Same place alone must NOT qualify — only boost slightly if issue already similar
		if (sim >= minScore) {
			const meters = distanceMeters(concern, other);
			const sameLoc =
				(concern.location_name || "").trim().toLowerCase() &&
				(concern.location_name || "").trim().toLowerCase() ===
					(other.location_name || "").trim().toLowerCase();
			if (sameLoc || (Number.isFinite(meters) && meters <= 250)) sim += 0.04;
		}

		if (sim < minScore) continue;
		scored.push({ other, sim, meters: distanceMeters(concern, other) });
	}

	return scored
		.sort((a, b) => b.sim - a.sim)
		.slice(0, limit)
		.map(({ other, sim, meters }) => ({
			id: other.id,
			title: other.title,
			description: other.description,
			category: other.category_label,
			location: other.location_name,
			author: other.author_name,
			similarity: Math.round(sim * 100),
			meters: Number.isFinite(meters) ? Math.round(meters) : null,
		}));
}

/** @deprecated use findSimilarIssuePeers — kept as alias */
export function findNearbyPeers(concern, allConcerns, opts) {
	return findSimilarIssuePeers(concern, allConcerns, opts);
}

const SYSTEM_PROMPT = `You are an AI triage assistant for the municipal government of Pulilan, Bulacan, Philippines.
Citizens report local concerns (road damage, flooding, garbage, broken streetlights, safety hazards, etc.).
Score how URGENT the concern is. Be STRICT and consistent. Do NOT inflate scores for ordinary complaints.

PRIMARY RULE (follow this order):
1) MAPANGANIB / DANGER TO LIFE OR SAFETY → HIGH score (80–99)
2) MAKAKAAPEKTO SA KALUSUGAN / PUBLIC HEALTH → MEDIUM-HIGH score (55–79)
3) SIMPLE / MINOR inconvenience, cosmetic, or routine → LOW score (10–40)

Detailed scoring bands:
- 90–99: Immediate danger to life or severe safety risk NOW
  Examples: live/exposed wires, fire/smoke hazard, collapsing structure, deep flood with people at risk,
  open manhole on busy road, violent incident / emergency in progress.
- 80–89: Clear physical danger or high accident risk
  Examples: large deep potholes causing crashes, impassable damaged bridge/road, unstable poles near path,
  sharp debris on motorcycle lane, blocked emergency access.
- 65–79: Strong public-health impact (not instant life threat, but people can get sick / disease risk)
  Examples: overflowing garbage with strong foul smell near homes/market, clogged drainage causing dirty flood water,
  sewage leak, stagnant water breeding mosquitoes, contaminated water supply, rotting waste dumped openly.
- 55–64: Mild-to-moderate health or hygiene impact
  Examples: delayed garbage collection (few days), scattered trash, minor clogged canal, unclean public comfort room.
- 35–54: Service disruption / moderate inconvenience (little or no health/danger risk)
  Examples: broken streetlight, faded signs, dusty road, small shallow pothole, noisy construction (non-emergency).
- 10–34: Simple / low priority
  Examples: suggestion, cosmetic damage, minor complaint, aesthetic issue, one-time mild inconvenience.
- 0–9: Almost no municipal urgency, or empty/unclear report.

Decision tips:
- Prefer LOWER score when the report is only inconvenience with no danger and no health risk.
- Prefer HIGHER score only when danger OR health impact is explicit or clearly implied.
- Ordinary pothole with no crash/danger language → usually 35–50, NOT 80+.
- "Emergency" category alone is not enough — read the actual content.
- Children/elderly nearby raises score within the correct band, but does not jump a simple issue to 90.

HARD RULES FOR WASTE / GARBAGE / SANITATION (VERY IMPORTANT):
- Uncollected garbage, overflowing bins, foul smell, flies, scattered trash, open dumping, dirty comfort room,
  clogged drainage with dirty water, delayed collection → score in HEALTH band (55–75) MAX for typical cases.
  Common cases: 58–70. Mild cases (1–3 days delay, small pile): 45–58.
- NEVER give 80+ (Danger) to ordinary waste/sanitation reports.
- Waste/sanitation may reach 80+ ONLY if there is CLEAR immediate life danger, e.g.:
  chemical/toxic waste spill, medical sharps openly accessible to children, gas leak from dump fire with people nearby,
  or confirmed disease outbreak tied to the dump. Smell + flies alone is NOT danger.
- Do not treat "delikado sa kalusugan" wording as life-threatening danger — that is still HEALTH, not Danger.

IMPORTANT — detect FAKE / TROLL / SPAM / NON-CONCERN posts. Mark "suspicious": true if ANY of these:
- marketplace / for-sale ads (e.g. "Nouvo for sale", "for sale", "nagbebenta", "tinda", "DM me", vehicle/phone selling)
- joke, prank, trolling, meme language, or sarcasm
- gibberish, keyboard smashing, or test posts ("asdfgh", "test lang", "xxx", "hahaha")
- impossible, absurd, or clearly fake claims
- spam, ads, political campaigning, or content unrelated to a municipal concern
- insults/profanity with NO real concern being reported
- title/description that is only emojis, single nonsense word, or vague fluff with no real issue
  (e.g. title "Nouvo for sale" + description "sawa na" is SPAM, not an emergency)
- category is "Emergency" but the text is clearly NOT an emergency (selling items, jokes, ads)

CRITICAL: Choosing category "Emergency" does NOT make a spam/sale post urgent.
If it's for-sale / troll / unrelated, ALWAYS set suspicious=true and score 0–10.
NEVER give 80–99 Danger to marketplace posts, jokes, or unrelated photos.

When suspicious is true, give a LOW score (0–10) and explain briefly in Taglish why it looks troll/spam/fake.
Legitimate reports written casually, with typos, or informal Taglish are NOT suspicious.

IMPORTANT — DUPLICATE / SIMILAR REPORT detection (ISSUE-BASED, NOT LOCATION-BASED):
You may receive OTHER open reports that look textually similar.
Mark "duplicate": true ONLY if they describe the SAME concern/problem/issue
(e.g. same pothole/road damage story, same overflowing garbage complaint), even if wording or reporter differs.
Same location ALONE is NOT a duplicate. Different problems in the same place (pothole vs streetlight,
garbage vs flooding) are NOT duplicates.
Slightly different titles that clearly mean the same issue SHOULD be marked duplicate.
When duplicate is true, explain in duplicate_reason that magkakapareho ang CONCERN/ISSUE (hindi dahil sa lugar lang).

Respond ONLY with a JSON object:
{"score": <integer 0-99>, "reason": "<one short sentence in Taglish explaining WHY this score band (danger / health / simple)>", "suspicious": <true|false>, "suspicious_reason": "<kung suspicious, maikling Taglish na paliwanag; kung hindi, null>", "duplicate": <true|false>, "duplicate_reason": "<kung duplicate, maikling Taglish na paliwanag; kung hindi, null>"}`;

/**
 * Local rules (bago/pagkatapos ng AI) — catch obvious spam/troll kahit magkamali ang LLM.
 * Halimbawa: "Nouvo for sale", marketplace ads, test posts.
 */
export function detectObviousSpamOrTroll(concern) {
	const title = String(concern?.title || "").toLowerCase().trim();
	const desc = String(concern?.description || "").toLowerCase().trim();
	const text = `${title} ${desc}`.trim();
	const category = String(concern?.category_label || concern?.category_id || "").toLowerCase();

	if (!text) {
		return { suspicious: true, reason: "Walang laman ang report — posibleng test/troll." };
	}

	const saleRe =
		/\b(for\s*sale|forsale|nagbebenta|bebenta|tinda|selling|sell(ing)?|buy\s*now|pre-?loved|second\s*hand|2nd\s*hand|rush\s*sale|dm\s*me|inbox\s*me|pm\s*me|meet[- ]?up\s*sa)\b/i;
	const vehicleSaleRe =
		/\b(nouvo|mio|click|nmax|aerox|vespa|vios|wigo|mirage|motor|motorcycle|scooter)\b.*\b(sale|tinda|bebenta)\b|\b(sale|tinda|bebenta)\b.*\b(nouvo|mio|click|nmax|motor|motorcycle|scooter)\b/i;
	const jokeRe =
		/\b(haha+|hehe+|lol+|lmao|jk\b|joke only|troll|test\s*lang|testing\s*lang|asdfg|qwerty|xxx+|sawa\s*na)\b/i;
	const gibberishRe = /^(.)\1{4,}$|^[a-z]{1,3}$|^[^a-z0-9à-ÿñ\s]{2,}$/i;

	if (saleRe.test(text) || vehicleSaleRe.test(text)) {
		return {
			suspicious: true,
			reason: "Mukhang for-sale / classified ad, hindi municipal concern.",
		};
	}

	if (gibberishRe.test(title) || gibberishRe.test(desc)) {
		return { suspicious: true, reason: "Gibberish o walang saysay na text — posibleng troll/test." };
	}

	// Vague fluff + joke-y short desc, especially under Emergency
	const isEmergencyCat = /emergency|delikado/.test(category);
	const hasRealEmergencyWords =
		/\b(sunog|fire|aksidente|accident|baha|flood|nasugatan|rescue|tulong|emergency|delikado|live\s*wire|collapse|nasusunog)\b/i.test(
			text,
		);

	if (isEmergencyCat && !hasRealEmergencyWords) {
		if (jokeRe.test(text) || desc.length <= 12 || /for\s*sale|tinda|bebenta/i.test(title)) {
			return {
				suspicious: true,
				reason: "Naka-Emergency pero hindi emergency ang laman — posibleng troll/spam.",
			};
		}
	}

	if (jokeRe.test(title) && desc.length < 20) {
		return { suspicious: true, reason: "Mukhang joke/troll post, hindi seryosong concern." };
	}

	return { suspicious: false, reason: null };
}

/**
 * Detect harsh / insulting / troll comments (local rules, instant).
 * severity: "none" | "warn" | "block"
 */
export function detectHarshOrTrollComment(text) {
	const t = String(text || "").toLowerCase().trim();
	if (!t) {
		return { flagged: false, severity: "none", reason: null, allowPost: true };
	}

	const severeRe =
		/\b(patayin|papatayin\s*kita|i\s*will\s*kill|bombahan|barilin\s*kita|rape\s*you|threat(en)?\s*you|sasaksakin)\b/i;
	const harshRe =
		/\b(putangina|puta\b|tangina|gago|gaga|tanga|bobo|ulol|inutil|punyeta|pakyu|pake\s*mo|fuck+|shit+|asshole|idiot|stupid|lintik|hayop\s*ka|walang\s*kwenta|animal\s*ka|bwisit|tangina\s*mo|leche|gagong|kingina|motherfuck)\b/i;
	const trollRe =
		/\b(troll\b|haha{2,}|hehe{2,}|lmao+|rofl|fake\s*news|bobo\s*admin|emee+|amp\b|wtf+|lolol|joke\s*lang\s*lol|sawa\s*na)\b/i;
	const spamRe =
		/\b(for\s*sale|nagbebenta|dm\s*me|inbox\s*me|follow\s*me|subscribe|bit\.ly|tinyurl|http[s]?:\/\/)\b/i;
	const gibberishRe = /^(.)\1{5,}$|^[^a-z0-9à-ÿñ\s]{4,}$/i;

	if (severeRe.test(t)) {
		return {
			flagged: true,
			severity: "block",
			reason: "May threat o delikadong content ang comment. Hindi ito pwedeng i-post.",
			allowPost: false,
		};
	}

	if (harshRe.test(t)) {
		return {
			flagged: true,
			severity: "warn",
			reason: "Mukhang may harsh o insulting words ang comment mo. Magpakatino — baka ma-block ang account mo.",
			allowPost: true,
		};
	}

	if (spamRe.test(t)) {
		return {
			flagged: true,
			severity: "warn",
			reason: "Mukhang spam / promo ang comment. Maglagay ng makabuluhang feedback.",
			allowPost: true,
		};
	}

	if (gibberishRe.test(t) || (trollRe.test(t) && t.length < 40)) {
		return {
			flagged: true,
			severity: "warn",
			reason: "Mukhang troll o walang saysay ang comment. Mag-comment nang maayos.",
			allowPost: true,
		};
	}

	if (trollRe.test(t)) {
		return {
			flagged: true,
			severity: "warn",
			reason: "Mukhang troll / joke ang tono ng comment. Siguraduhing respectful ito.",
			allowPost: true,
		};
	}

	return { flagged: false, severity: "none", reason: null, allowPost: true };
}

/**
 * I-check ang comment: local rules muna, tapos Groq AI kung available.
 * Returns { flagged, severity, reason, allowPost }.
 */
export async function analyzeCommentToxicity(text) {
	const heuristic = detectHarshOrTrollComment(text);
	if (heuristic.severity === "block") return heuristic;

	const trimmed = String(text || "").trim();
	if (!isAiConfigured || trimmed.length < 6) return heuristic;

	try {
		const res = await fetch(GROQ_URL, {
			method: "POST",
			headers: {
				Authorization: `Bearer ${API_KEY}`,
				"Content-Type": "application/json",
			},
			body: JSON.stringify({
				model: MODEL,
				temperature: 0.1,
				max_tokens: 160,
				response_format: { type: "json_object" },
				messages: [
					{
						role: "system",
						content: `You moderate comments on a municipal news app (Pulilan, Philippines).
Flag harsh insults, hate, threats, trolling, spam, or sexual harassment.
Respond ONLY with JSON:
{"flagged": true|false, "severity": "none"|"warn"|"block", "reason": "short Taglish warning for the user"}
Use severity "block" only for threats, clear hate targeting people, or extreme harassment.
Use "warn" for insults, mockery, trolling, spam.
Use "none" for normal feedback even if critical of government (civil criticism is OK).`,
					},
					{ role: "user", content: `Comment:\n"""${trimmed.slice(0, 500)}"""` },
				],
			}),
		});

		if (!res.ok) return heuristic;

		const data = await res.json();
		const raw = data?.choices?.[0]?.message?.content;
		let parsed;
		try {
			parsed = JSON.parse(raw);
		} catch {
			return heuristic;
		}

		const severity =
			parsed.severity === "block" || parsed.severity === "warn" || parsed.severity === "none"
				? parsed.severity
				: parsed.flagged
					? "warn"
					: "none";
		const flagged = severity !== "none" || Boolean(parsed.flagged);

		// Local harsh rules win if AI is softer
		if (heuristic.flagged && heuristic.severity === "warn" && severity === "none") {
			return heuristic;
		}

		if (!flagged) return { flagged: false, severity: "none", reason: null, allowPost: true };

		return {
			flagged: true,
			severity: severity === "block" ? "block" : "warn",
			reason: String(
				parsed.reason ||
					(severity === "block"
						? "Hindi pwedeng i-post ang comment na ito."
						: "Mukhang harsh o troll ang comment. Mag-isip muna bago mag-post."),
			).slice(0, 280),
			allowPost: severity !== "block",
		};
	} catch (err) {
		console.warn("analyzeCommentToxicity:", err?.message || err);
		return heuristic;
	}
}

/** I-analyze ang isang concern. Returns { score, reason, suspicious, ... }. */
export async function analyzeConcernUrgency(concern, { peers = [] } = {}) {
	// Agad i-flag ang obvious spam (hal. "Nouvo for sale") — huwag umasa sa LLM lang
	const heuristic = detectObviousSpamOrTroll(concern);

	// Short-circuit: for-sale / troll heuristics — optional vision for photo mismatch reason
	if (heuristic.suspicious) {
		let imageMismatch = false;
		let imageReason = null;
		if (concern.image_url && isAiConfigured) {
			try {
				const img = await analyzeImageRelevance(concern);
				imageMismatch = Boolean(img.imageMismatch);
				imageReason = img.imageReason;
			} catch (err) {
				console.warn("analyzeImageRelevance:", err?.message || err);
				imageMismatch = true;
				imageReason = "May picture pero ang post ay mukhang hindi valid municipal concern.";
			}
		} else if (concern.image_url) {
			imageMismatch = true;
			imageReason = "May picture pero ang post ay mukhang hindi valid municipal concern.";
		}

		const suspiciousReason = [heuristic.reason, imageReason].filter(Boolean).join(" · ").slice(0, 400);
		return {
			score: 5,
			reason: heuristic.reason,
			suspicious: true,
			suspiciousReason,
			duplicate: false,
			duplicateReason: null,
			imageMismatch,
			imageReason,
		};
	}

	if (!isAiConfigured) {
		throw new Error("Walang VITE_GROQ_API_KEY sa .env. Kunin ito sa console.groq.com.");
	}

	const parts = [
		`Title: ${concern.title || "(none)"}`,
		`Category: ${concern.category_label || "Others"}`,
		`Description: ${concern.description || "(none)"}`,
		`Location: ${concern.location_name || "(unknown)"}`,
		`Coordinates: ${concern.latitude != null ? `${concern.latitude}, ${concern.longitude}` : "(none)"}`,
		`Reported: ${concern.created_at || "(unknown)"}`,
		`Reporter: ${concern.author_name || "(unknown)"}`,
	];

	if (peers.length) {
		parts.push("");
		parts.push(
			`OTHER OPEN REPORTS WITH SIMILAR ISSUE TEXT (${peers.length}) — mark duplicate ONLY if same concern/problem, NOT just because location matches:`,
		);
		peers.forEach((p, i) => {
			parts.push(
				`${i + 1}. "${p.title}" by ${p.author || "Anonymous"} | cat=${p.category || "?"} | issueSimilarity≈${
					p.similarity ?? "?"
				}% — ${p.description || "(no description)"}`,
			);
		});
	} else {
		parts.push("");
		parts.push("OTHER SIMILAR-ISSUE REPORTS: none provided. Set duplicate to false.");
	}

	const res = await fetch(GROQ_URL, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: MODEL,
			temperature: 0.1,
			max_tokens: 280,
			response_format: { type: "json_object" },
			messages: [
				{ role: "system", content: SYSTEM_PROMPT },
				{ role: "user", content: parts.join("\n") },
			],
		}),
	});

	if (res.status === 429) {
		throw new Error("Naabot ang Groq rate limit. Sandaling maghintay at subukan ulit.");
	}
	if (res.status === 401) {
		throw new Error("Invalid ang Groq API key. I-check ang VITE_GROQ_API_KEY sa .env.");
	}
	if (!res.ok) {
		throw new Error(`Groq API error (${res.status}). Subukan ulit.`);
	}

	const data = await res.json();
	const raw = data?.choices?.[0]?.message?.content;
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		throw new Error("Hindi mabasa ang sagot ng AI. Subukan ulit.");
	}

	let score = Math.max(0, Math.min(99, Math.round(Number(parsed.score) || 0)));
	let reason = String(parsed.reason || "").slice(0, 300);
	let suspicious = Boolean(parsed.suspicious);
	let suspiciousReason = suspicious
		? String(parsed.suspicious_reason || "Mukhang hindi totoong report / troll.").slice(0, 300)
		: null;
	const duplicate = Boolean(parsed.duplicate);
	const duplicateReason = duplicate
		? String(parsed.duplicate_reason || "May magkakaparehong concern/issue (hindi dahil sa lugar lang).").slice(
				0,
				300,
			)
		: null;

	// Local spam/troll rules (override AI if needed)
	if (heuristic.suspicious) {
		suspicious = true;
		suspiciousReason = [heuristic.reason, suspiciousReason].filter(Boolean).join(" · ").slice(0, 400);
		score = Math.min(score, 8);
		reason = heuristic.reason || reason;
	}

	// Vision: tingnan kung related ba ang picture sa concern
	let imageMismatch = false;
	let imageReason = null;
	if (concern.image_url) {
		try {
			const img = await analyzeImageRelevance(concern);
			imageMismatch = Boolean(img.imageMismatch);
			imageReason = img.imageReason;
			if (imageMismatch) {
				suspicious = true;
				suspiciousReason = [
					suspiciousReason,
					imageReason || "Ang picture ay mukhang hindi related sa concern.",
				]
					.filter(Boolean)
					.join(" · ")
					.slice(0, 400);
				score = Math.min(score, 8);
			}
		} catch (err) {
			console.warn("analyzeImageRelevance:", err?.message || err);
			// Kung for-sale/spam na at may photo, i-flag pa rin kahit pumalya ang vision
			if (heuristic.suspicious) {
				imageMismatch = true;
				imageReason = "May picture pero ang post ay mukhang hindi valid municipal concern.";
				suspicious = true;
				suspiciousReason = [suspiciousReason, imageReason].filter(Boolean).join(" · ").slice(0, 400);
				score = Math.min(score, 8);
			}
		}
	}

	// Final hard clamp for flagged posts — NEVER show as Danger
	if (suspicious) {
		score = Math.min(score, 8);
		if (!suspiciousReason) {
			suspiciousReason = "Na-flag bilang troll, spam, o unrelated photo.";
		}
	}

	// Clamp: ordinary waste/sanitation should not be labeled Danger (80+)
	// unless the text clearly indicates toxic/medical/fire/outbreak-level hazard.
	if (!suspicious) {
		const clamped = clampWasteSanitationScore(concern, score, reason);
		score = clamped.score;
		reason = clamped.reason;
	}

	return {
		score,
		reason,
		suspicious,
		suspiciousReason,
		duplicate,
		duplicateReason,
		imageMismatch,
		imageReason,
	};
}

/**
 * Vision check: related ba ang attached photo sa title/description/category?
 * Gumagamit ng Groq Llama 4 Scout (multimodal).
 */
async function analyzeImageRelevance(concern) {
	if (!concern?.image_url) {
		return { imageMismatch: false, imageReason: null };
	}

	const prompt = `You are checking a citizen concern report photo for Pulilan LGU (Philippines).

Concern category: ${concern.category_label || "Others"}
Title: ${concern.title || "(none)"}
Description: ${concern.description || "(none)"}

Look at the attached image. Decide if the photo is RELEVANT evidence for this concern.

Mark related=false (unrelated / mismatch) when the image shows things like:
- selfies, random people, memes, screenshots of chat/games, food, pets, celebrities
- vehicles/items posted as FOR SALE / marketplace listing (motorcycle, phone, appliances) when the
  "concern" is not about an accident/damage to public infrastructure
- stock photos or clearly unrelated scenery
- a completely different problem than described (e.g. title is pothole but photo is a party / bike for sale)
- blank/black/white image, or obviously joke content

Mark related=true when the photo reasonably shows the reported MUNICIPAL issue
(road damage, garbage, flood, broken light, etc.) even if low quality or partial.
If the post text is a for-sale ad, related MUST be false.

Respond ONLY with JSON:
{"related": <true|false>, "reason": "<one short Taglish sentence>"}`;

	const res = await fetch(GROQ_URL, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: VISION_MODEL,
			temperature: 0.1,
			max_tokens: 180,
			response_format: { type: "json_object" },
			messages: [
				{
					role: "user",
					content: [
						{ type: "text", text: prompt },
						{
							type: "image_url",
							image_url: { url: concern.image_url },
						},
					],
				},
			],
		}),
	});

	if (res.status === 429) {
		throw new Error("Naabot ang Groq rate limit. Sandaling maghintay at subukan ulit.");
	}
	if (!res.ok) {
		const errText = await res.text().catch(() => "");
		throw new Error(`Vision API error (${res.status}): ${errText.slice(0, 120)}`);
	}

	const data = await res.json();
	const raw = data?.choices?.[0]?.message?.content;
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return { imageMismatch: false, imageReason: null };
	}

	const related = parsed.related !== false && parsed.related !== "false";
	if (related) return { imageMismatch: false, imageReason: null };

	return {
		imageMismatch: true,
		imageReason: String(parsed.reason || "Ang picture ay hindi tumutugma sa concern.").slice(0, 300),
	};
}

function isWasteSanitationConcern(concern) {
	const id = String(concern?.category_id || "").toLowerCase();
	const label = String(concern?.category_label || "").toLowerCase();
	return (
		id === "delete" ||
		label.includes("waste") ||
		label.includes("sanitation") ||
		label.includes("basura")
	);
}

function hasExtremeWasteHazard(concern) {
	const text = `${concern?.title || ""} ${concern?.description || ""}`.toLowerCase();
	return /toxic|chemical|medical waste|sharps|needle|syringe|gas leak|nagniningas|sunog.*basura|basura.*sunog|outbreak|cholera|biowaste|radioactive/.test(
		text,
	);
}

/** Ordinary basura → max Health band (72). Extreme hazards only can stay 80+. */
function clampWasteSanitationScore(concern, score, reason) {
	if (!isWasteSanitationConcern(concern)) return { score, reason };
	if (hasExtremeWasteHazard(concern)) return { score, reason };
	if (score < 80) return { score, reason };
	return {
		score: 70,
		reason: reason
			? `${reason} (Na-adjust: ordinaryong basura/sanitation = Health, hindi Danger.)`
			: "Health impact mula sa basura/sanitation — hindi immediate life danger.",
	};
}

/**
 * I-analyze ang maraming concerns nang sunud-sunod (para hindi ma-rate limit).
 * Binibigyan ang bawat isa ng similar-issue peers (hindi location) para sa duplicate check.
 */
export async function analyzeConcernsBatch(concerns, { onResult, onProgress, allConcerns } = {}) {
	let done = 0;
	const errors = [];
	const pool = allConcerns?.length ? allConcerns : concerns;

	for (const concern of concerns) {
		try {
			const peers = findSimilarIssuePeers(concern, pool);
			const result = await analyzeConcernUrgency(concern, { peers });
			await onResult?.(concern, result);
		} catch (err) {
			errors.push({ id: concern.id, message: err?.message });
			if (/rate limit|api key/i.test(err?.message || "")) break;
		}
		done += 1;
		onProgress?.(done, concerns.length);
		// Mas mahaba kung may photo (extra vision call)
		await new Promise((resolve) => setTimeout(resolve, concern.image_url ? 700 : 400));
	}
	return { errors };
}

const SUMMARY_SYSTEM = `You are an operations analyst for the municipal government of Pulilan, Bulacan, Philippines.
Summarize citizen concern reports for the admin team in clear Taglish (mix of Filipino and English).

Focus on:
- overall situation (how many reports, what's most common)
- hotspots / locations that keep coming up
- categories that need attention
- possible duplicate clusters (same issue reported by many people)
- urgent / high-risk items
- suspected fake/troll posts if marked
- 3–5 recommended next actions for the LGU

Be concise and actionable. Do NOT invent reports that are not in the list.
Respond ONLY with JSON:
{
  "headline": "<one short Taglish headline>",
  "overview": "<2-4 sentences overview>",
  "hotspots": ["<location or theme>", "..."],
  "priorities": ["<priority action>", "..."],
  "duplicates_note": "<short note about similar/duplicate reports, or null>",
  "full_summary": "<longer paragraph summary in Taglish, max ~180 words>"
}`;

/**
 * Isang Groq call: i-summarize ang lahat (o filtered list) ng concerns.
 * Returns structured summary object.
 */
export async function summarizeConcerns(concerns) {
	if (!isAiConfigured) {
		throw new Error("Walang VITE_GROQ_API_KEY sa .env. Kunin ito sa console.groq.com.");
	}
	if (!concerns?.length) {
		throw new Error("Walang concerns na i-summarize.");
	}

	// Cap para hindi sumabog ang prompt / rate limit
	const list = concerns.slice(0, 80);
	const lines = list.map((c, i) => {
		const bits = [
			`${i + 1}. [${c.status || "pending"}] ${c.title || "(no title)"}`,
			`cat=${c.category_label || "Others"}`,
			`loc=${c.location_name || "unknown"}`,
			`by=${c.author_name || "Anonymous"}`,
		];
		if (c.ai_score != null) bits.push(`score=${c.ai_score}`);
		if (c.ai_suspicious) bits.push("FLAGGED_FAKE");
		if (c.ai_duplicate) bits.push("DUPLICATE");
		const desc = (c.description || "").replace(/\s+/g, " ").trim().slice(0, 120);
		if (desc) bits.push(`desc=${desc}`);
		return bits.join(" | ");
	});

	const pending = concerns.filter((c) => c.status === "pending").length;
	const inReview = concerns.filter((c) => c.status === "in_review").length;
	const resolved = concerns.filter((c) => c.status === "resolved").length;
	const flagged = concerns.filter((c) => c.ai_suspicious).length;
	const dups = concerns.filter((c) => c.ai_duplicate).length;

	const userContent = [
		`Total concerns in this summary: ${concerns.length} (showing first ${list.length} in detail)`,
		`Counts: pending=${pending}, in_review=${inReview}, resolved=${resolved}, flagged_fake=${flagged}, marked_duplicate=${dups}`,
		"",
		"REPORTS:",
		...lines,
	].join("\n");

	const res = await fetch(GROQ_URL, {
		method: "POST",
		headers: {
			Authorization: `Bearer ${API_KEY}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			model: MODEL,
			temperature: 0.3,
			max_tokens: 900,
			response_format: { type: "json_object" },
			messages: [
				{ role: "system", content: SUMMARY_SYSTEM },
				{ role: "user", content: userContent },
			],
		}),
	});

	if (res.status === 429) {
		throw new Error("Naabot ang Groq rate limit. Sandaling maghintay at subukan ulit.");
	}
	if (res.status === 401) {
		throw new Error("Invalid ang Groq API key. I-check ang VITE_GROQ_API_KEY sa .env.");
	}
	if (!res.ok) {
		throw new Error(`Groq API error (${res.status}). Subukan ulit.`);
	}

	const data = await res.json();
	const raw = data?.choices?.[0]?.message?.content;
	let parsed;
	try {
		parsed = JSON.parse(raw);
	} catch {
		throw new Error("Hindi mabasa ang summary ng AI. Subukan ulit.");
	}

	const asList = (v) =>
		Array.isArray(v) ? v.map((x) => String(x).slice(0, 200)).filter(Boolean).slice(0, 8) : [];

	return {
		headline: String(parsed.headline || "Concerns summary").slice(0, 160),
		overview: String(parsed.overview || "").slice(0, 600),
		hotspots: asList(parsed.hotspots),
		priorities: asList(parsed.priorities),
		duplicatesNote: parsed.duplicates_note ? String(parsed.duplicates_note).slice(0, 400) : null,
		fullSummary: String(parsed.full_summary || parsed.overview || "").slice(0, 1200),
		concernCount: concerns.length,
		generatedAt: new Date().toISOString(),
	};
}
