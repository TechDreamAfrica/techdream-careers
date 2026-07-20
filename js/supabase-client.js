/**
 * Tech Dream Africa Careers — Supabase configuration
 * ---------------------------------------------------
 * 1. Create a project at https://supabase.com
 * 2. Run supabase/schema.sql in the SQL editor (Settings > SQL Editor)
 * 3. Copy your Project URL and anon/public API key from
 *    Project Settings > API, and paste them below.
 *
 * The anon key is safe to expose in client-side code — it only grants
 * the access defined by the Row Level Security policies in schema.sql
 * (public read of OPEN positions, public insert of applications, and
 * nothing else). Never put your service_role key in this file.
 */
const SUPABASE_CONFIG = {
  url: "https://wdakzfhlehjhwderhrnw.supabase.co",
  anonKey: "sb_publishable_03HZh1Ge8mUK1ElDQ96aRg_bDysDXjc",
};

// Loaded via the Supabase CDN script tag in each HTML page (see below).
const supabaseClient = window.supabase.createClient(
  SUPABASE_CONFIG.url,
  SUPABASE_CONFIG.anonKey
);
