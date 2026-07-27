import React, { useMemo } from "react";

const RAIN_DROPS = Array.from({ length: 28 }, (_, index) => ({
	id: index,
	left: `${(index * 17 + 4) % 96 + 2}%`,
	duration: `${0.55 + (index % 5) * 0.12}s`,
	delay: `${(index * 0.13) % 1.4}s`,
	height: 10 + (index % 4) * 4,
	opacity: 0.35 + (index % 3) * 0.15,
}));

const STARS = Array.from({ length: 18 }, (_, index) => ({
	id: index,
	left: `${(index * 23 + 7) % 92 + 3}%`,
	top: `${(index * 19 + 5) % 55 + 4}%`,
	size: index % 3 === 0 ? 3 : 2,
	delay: `${(index * 0.31) % 2.5}s`,
	duration: `${1.8 + (index % 4) * 0.4}s`,
}));

const CLOUDS = [
	{ id: 0, top: "12%", width: 72, height: 28, left: "-8%", duration: "22s", delay: "0s" },
	{ id: 1, top: "28%", width: 56, height: 22, left: "55%", duration: "28s", delay: "-8s" },
	{ id: 2, top: "8%", width: 48, height: 20, left: "30%", duration: "34s", delay: "-14s" },
];

const ANIMATION_STYLES = `
.wb-anim-root {
	position: absolute;
	inset: 0;
	overflow: hidden;
	pointer-events: none;
}

.wb-rain-drop {
	position: absolute;
	top: -18px;
	width: 1.5px;
	border-radius: 999px;
	background: linear-gradient(to bottom, transparent, rgba(174, 214, 255, 0.15), rgba(174, 214, 255, 0.75));
	animation-name: wb-rain-fall;
	animation-timing-function: linear;
	animation-iteration-count: infinite;
}

@keyframes wb-rain-fall {
	0% { transform: translateY(-10px) translateX(0); opacity: 0; }
	12% { opacity: 1; }
	100% { transform: translateY(240px) translateX(-10px); opacity: 0.2; }
}

.wb-sun-glow {
	position: absolute;
	top: -28px;
	right: 18px;
	width: 96px;
	height: 96px;
	border-radius: 50%;
	background: radial-gradient(circle, rgba(255, 236, 140, 0.95) 0%, rgba(255, 190, 70, 0.55) 38%, transparent 72%);
	animation: wb-sun-pulse 5s ease-in-out infinite;
}

.wb-sun-rays {
	position: absolute;
	top: -36px;
	right: 10px;
	width: 112px;
	height: 112px;
	border-radius: 50%;
	background: conic-gradient(
		from 0deg,
		transparent 0deg,
		rgba(255, 240, 160, 0.35) 8deg,
		transparent 16deg,
		transparent 30deg,
		rgba(255, 240, 160, 0.28) 38deg,
		transparent 46deg,
		transparent 60deg,
		rgba(255, 240, 160, 0.32) 68deg,
		transparent 76deg,
		transparent 90deg,
		rgba(255, 240, 160, 0.25) 98deg,
		transparent 106deg,
		transparent 120deg,
		rgba(255, 240, 160, 0.3) 128deg,
		transparent 136deg,
		transparent 150deg,
		rgba(255, 240, 160, 0.28) 158deg,
		transparent 166deg,
		transparent 180deg,
		rgba(255, 240, 160, 0.32) 188deg,
		transparent 196deg,
		transparent 210deg,
		rgba(255, 240, 160, 0.25) 218deg,
		transparent 226deg,
		transparent 240deg,
		rgba(255, 240, 160, 0.3) 248deg,
		transparent 256deg,
		transparent 270deg,
		rgba(255, 240, 160, 0.28) 278deg,
		transparent 286deg,
		transparent 300deg,
		rgba(255, 240, 160, 0.32) 308deg,
		transparent 316deg,
		transparent 330deg,
		rgba(255, 240, 160, 0.25) 338deg,
		transparent 346deg,
		transparent 360deg
	);
	animation: wb-sun-spin 24s linear infinite;
}

@keyframes wb-sun-pulse {
	0%, 100% { transform: scale(1); opacity: 0.88; }
	50% { transform: scale(1.08); opacity: 1; }
}

@keyframes wb-sun-spin {
	from { transform: rotate(0deg); }
	to { transform: rotate(360deg); }
}

.wb-moon {
	position: absolute;
	top: 18px;
	right: 28px;
	width: 40px;
	height: 40px;
	border-radius: 50%;
	background: radial-gradient(circle at 35% 35%, #FFF9E8 0%, #E6DFC8 55%, #C9C2AD 100%);
	box-shadow: 0 0 24px rgba(255, 249, 232, 0.45), 0 0 48px rgba(255, 249, 232, 0.15);
	animation: wb-moon-glow 6s ease-in-out infinite;
}

@keyframes wb-moon-glow {
	0%, 100% { box-shadow: 0 0 24px rgba(255, 249, 232, 0.45), 0 0 48px rgba(255, 249, 232, 0.15); }
	50% { box-shadow: 0 0 32px rgba(255, 249, 232, 0.6), 0 0 64px rgba(255, 249, 232, 0.22); }
}

.wb-star {
	position: absolute;
	border-radius: 50%;
	background: #FFFFFF;
	animation-name: wb-star-twinkle;
	animation-timing-function: ease-in-out;
	animation-iteration-count: infinite;
}

@keyframes wb-star-twinkle {
	0%, 100% { opacity: 0.25; transform: scale(0.85); }
	50% { opacity: 1; transform: scale(1.15); }
}

.wb-cloud {
	position: absolute;
	border-radius: 999px;
	background: rgba(255, 255, 255, 0.14);
	filter: blur(0.5px);
	animation-name: wb-cloud-drift;
	animation-timing-function: linear;
	animation-iteration-count: infinite;
}

.wb-cloud::before,
.wb-cloud::after {
	content: "";
	position: absolute;
	border-radius: 50%;
	background: rgba(255, 255, 255, 0.14);
}

.wb-cloud::before {
	width: 55%;
	height: 120%;
	left: 12%;
	top: -45%;
}

.wb-cloud::after {
	width: 42%;
	height: 95%;
	right: 10%;
	top: -30%;
}

@keyframes wb-cloud-drift {
	0% { transform: translateX(0); }
	100% { transform: translateX(120px); }
}

@media (prefers-reduced-motion: reduce) {
	.wb-rain-drop,
	.wb-sun-glow,
	.wb-sun-rays,
	.wb-moon,
	.wb-star,
	.wb-cloud {
		animation: none !important;
	}
}
`;

function RainScene() {
	return (
		<>
			{RAIN_DROPS.map((drop) => (
				<span
					key={drop.id}
					className="wb-rain-drop"
					style={{
						left: drop.left,
						height: drop.height,
						opacity: drop.opacity,
						animationDuration: drop.duration,
						animationDelay: drop.delay,
					}}
				/>
			))}
		</>
	);
}

function SunnyScene() {
	return (
		<>
			<div className="wb-sun-rays" />
			<div className="wb-sun-glow" />
		</>
	);
}

function NightScene() {
	return (
		<>
			<div className="wb-moon" />
			{STARS.map((star) => (
				<span
					key={star.id}
					className="wb-star"
					style={{
						left: star.left,
						top: star.top,
						width: star.size,
						height: star.size,
						animationDuration: star.duration,
						animationDelay: star.delay,
					}}
				/>
			))}
		</>
	);
}

function CloudyScene() {
	return (
		<>
			{CLOUDS.map((cloud) => (
				<div
					key={cloud.id}
					className="wb-cloud"
					style={{
						top: cloud.top,
						left: cloud.left,
						width: cloud.width,
						height: cloud.height,
						animationDuration: cloud.duration,
						animationDelay: cloud.delay,
					}}
				/>
			))}
		</>
	);
}

export default function WeatherBackgroundAnimation({ scene = "cloudy" }) {
	const content = useMemo(() => {
		switch (scene) {
			case "rain":
				return <RainScene />;
			case "sunny":
				return <SunnyScene />;
			case "night":
				return <NightScene />;
			default:
				return <CloudyScene />;
		}
	}, [scene]);

	return (
		<>
			<style>{ANIMATION_STYLES}</style>
			<div className="wb-anim-root" aria-hidden="true">
				{content}
			</div>
		</>
	);
}
