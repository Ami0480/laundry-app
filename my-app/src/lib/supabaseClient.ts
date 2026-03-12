const STORAGE_KEY = "laundry_history";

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

function loadAll(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function saveAll(entries: HistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

export async function saveHistory(
  entry: Omit<HistoryEntry, "id" | "searched_at">
): Promise<HistoryEntry | null> {
  const entries = loadAll();
  const newEntry: HistoryEntry = {
    ...entry,
    id: Date.now(),
    searched_at: new Date().toISOString(),
  };
  entries.unshift(newEntry);
  saveAll(entries);
  return newEntry;
}

export async function fetchHistory(limit = 10): Promise<HistoryEntry[]> {
  return loadAll()
    .sort((a, b) =>
      (b.searched_at ?? "").localeCompare(a.searched_at ?? "")
    )
    .slice(0, limit);
}
