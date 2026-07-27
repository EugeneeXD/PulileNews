import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

/**
 * True only when real Supabase credentials are configured in .env.
 * The app still runs without them (feed just shows an empty/config state).
 */
export const isSupabaseConfigured = Boolean(
	supabaseUrl &&
		supabaseAnonKey &&
		!supabaseUrl.includes("your_supabase_url_here") &&
		!supabaseAnonKey.includes("your_supabase_anon_key_here"),
);

export const supabase = isSupabaseConfigured
	? createClient(supabaseUrl, supabaseAnonKey)
	: null;

/** Storage bucket that holds uploaded concern photos. */
export const CONCERN_BUCKET = "concern-images";
