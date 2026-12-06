import { createClient } from "@supabase/supabase-js";

// Server-side only. The service role key must never reach the browser.
// cache: "no-store" stops Next.js from reusing an old copy of a database
// read (supabase-js reads are plain GET requests, which Next may cache).
export const db = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, cache: "no-store" }) },
  }
);
