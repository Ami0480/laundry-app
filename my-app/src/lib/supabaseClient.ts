import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "⚠️ Supabase env vars not set. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file."
  );
}

export const supabase = createClient(
  supabaseUrl ?? "https://placeholder.supabase.co",
  supabaseAnonKey ?? "placeholder-key"
);

export interface HistoryEntry {
  id?: number;
  city: string;
  temperature: number;
  humidity: number;
  wind_speed: number;
  precipitation: number;
  condition: string;
  laundry_score: number;
  user_id: string | null;
  searched_at?: string;
}

export async function saveHistory(
  entry: Omit<HistoryEntry, "id" | "searched_at">
): Promise<HistoryEntry | null> {
  const { data, error } = await supabase
    .from("history")
    .insert([{ ...entry, searched_at: new Date().toISOString() }])
    .select();

  if (error) {
    console.error("Supabase insert error:", error.message);
    return null;
  }
  return data?.[0] ?? null;
}

export async function fetchHistory(limit = 10): Promise<HistoryEntry[]> {
  const { data, error } = await supabase
    .from("history")
    .select("*")
    .order("searched_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Supabase fetch error:", error.message);
    return [];
  }
  return data ?? [];
}
