import { useEffect, useState } from "react";
import { getTimeGreeting } from "../utils/userDisplay.js";

export default function useTimeGreeting() {
	const [greeting, setGreeting] = useState(() => getTimeGreeting());

	useEffect(() => {
		const update = () => setGreeting(getTimeGreeting());
		const intervalId = window.setInterval(update, 60_000);
		return () => window.clearInterval(intervalId);
	}, []);

	return greeting;
}
