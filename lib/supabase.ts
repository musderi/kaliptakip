import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseHazir = Boolean(url && anonKey);

let istemci: SupabaseClient | null = null;

/** Tarayıcı tarafı tekil Supabase istemcisi. Ortam değişkenleri yoksa `null`. */
export function getSupabase(): SupabaseClient | null {
  if (!supabaseHazir) return null;
  if (!istemci) {
    istemci = createClient(url, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      realtime: { params: { eventsPerSecond: 5 } },
    });
  }
  return istemci;
}
