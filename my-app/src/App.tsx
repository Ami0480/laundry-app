import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  WeatherCard,
  LaundryScoreCard,
  ForecastCard,
  calcLaundryScore,
} from "./components/WeatherCard";
import type { LaundryScoreResult, ForecastDay } from "./components/WeatherCard";
import { Autocomplete } from "./components/Autocomplete";
import { saveHistory, fetchHistory } from "./lib/supabaseClient";
import type { HistoryEntry } from "./lib/supabaseClient";

// ─── Types ────────────────────────────────────────────────────────────────────

interface WeatherData {
  city: string;
  country: string;
  condition: string;
  description: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  icon: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const OWM_KEY = import.meta.env.VITE_OPENWEATHER_KEY ?? "";
const OWM_BASE = "https://api.openweathermap.org/data/2.5";

function conditionEmoji(condition = ""): string {
  const c = condition.toLowerCase();
  if (c.includes("thunder")) return "⛈️";
  if (c.includes("rain") || c.includes("drizzle")) return "🌧️";
  if (c.includes("snow")) return "❄️";
  if (c.includes("mist") || c.includes("fog")) return "🌫️";
  if (c.includes("cloud")) return "☁️";
  if (c.includes("clear")) return "☀️";
  return "🌤️";
}

function windBeaufort(kmh: number): string {
  if (kmh < 1) return "Calm";
  if (kmh < 6) return "Light air";
  if (kmh < 12) return "Light breeze";
  if (kmh < 20) return "Gentle breeze";
  if (kmh < 29) return "Moderate";
  if (kmh < 39) return "Fresh breeze";
  return "Strong";
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseForecastDays(list: any[]): ForecastDay[] {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const byDay: Record<string, any[]> = {};
  for (const slot of list) {
    const date = new Date(slot.dt * 1000);
    const key = date.toLocaleDateString("en-AU", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    if (!byDay[key]) byDay[key] = [];
    byDay[key].push(slot);
  }
  return Object.entries(byDay)
    .slice(0, 5)
    .map(([date, slots]) => {
      const temps = slots.map((s) => s.main.temp);
      const humidity = Math.round(
        slots.reduce((a: number, s: any) => a + s.main.humidity, 0) /
          slots.length
      );
      const wind = Math.round(
        (slots.reduce((a: number, s: any) => a + s.wind.speed, 0) /
          slots.length) *
          3.6
      );
      const precip = Math.round(
        Math.max(...slots.map((s: any) => (s.pop ?? 0) * 100))
      );
      const condition = slots[Math.floor(slots.length / 2)].weather[0].main;
      const tempAvg = Math.round(
        temps.reduce((a: number, b: number) => a + b, 0) / temps.length
      );
      const { score } = calcLaundryScore({
        humidity,
        windSpeed: wind,
        condition,
        temperature: tempAvg,
        precipitation: precip,
      });
      return {
        date,
        condition,
        tempMin: Math.round(Math.min(...temps)),
        tempMax: Math.round(Math.max(...temps)),
        humidity,
        windSpeed: wind,
        precipitation: precip,
        score,
      };
    });
}

function Skeleton({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded bg-[#EDE8DF] ${className ?? ""}`} />
  );
}

const pageVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: "easeOut" as const },
  },
  exit: { opacity: 0, y: -10, transition: { duration: 0.25 } },
};

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [city, setCity] = useState("");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [score, setScore] = useState<LaundryScoreResult | null>(null);
  const [forecast, setForecast] = useState<ForecastDay[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hasFetched, setHasFetched] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [tipsOpen, setTipsOpen] = useState(false);
  const [legendOpen, setLegendOpen] = useState(false);
  const [homeCity, setHomeCity] = useState<string>(
    () => localStorage.getItem("homeCity") ?? ""
  );

  useEffect(() => {
    fetchHistory(8).then(setHistory);
  }, []);

  const saveHomeCity = useCallback((cityName: string) => {
    localStorage.setItem("homeCity", cityName);
    setHomeCity(cityName);
  }, []);

  // Auto-load home city on first mount
  useEffect(() => {
    const saved = localStorage.getItem("homeCity");
    if (saved) handleSearch(saved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = useCallback(
    async (searchCity?: string) => {
      const target = (searchCity ?? city).trim();
      if (!target) return;
      if (!OWM_KEY) {
        setError("Add VITE_OPENWEATHER_KEY to your .env file.");
        return;
      }

      setLoading(true);
      setError("");
      setWeather(null);
      setScore(null);
      setForecast([]);

      try {
        const res = await fetch(
          `${OWM_BASE}/weather?q=${encodeURIComponent(
            target
          )}&units=metric&appid=${OWM_KEY}`
        );
        if (!res.ok) {
          const err = await res.json();
          throw new Error(
            (err as { message?: string }).message ?? "City not found"
          );
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const data: any = await res.json();
        const { lat, lon } = data.coord;

        const fcRes = await fetch(
          `${OWM_BASE}/forecast?lat=${lat}&lon=${lon}&units=metric&appid=${OWM_KEY}`
        );
        let forecastDays: ForecastDay[] = [];
        let precipChance = 0;
        if (fcRes.ok) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const fcData: any = await fcRes.json();
          precipChance = Math.round((fcData.list?.[0]?.pop ?? 0) * 100);
          forecastDays = parseForecastDays(fcData.list ?? []);
        }

        const windKmh = Math.round((data.wind?.speed ?? 0) * 3.6);
        const humidity = data.main?.humidity ?? 0;
        const temp = Math.round(data.main?.temp ?? 0);
        const condition = data.weather?.[0]?.main ?? "Clear";

        const weatherObj: WeatherData = {
          city: data.name,
          country: data.sys?.country ?? "",
          condition,
          description: data.weather?.[0]?.description ?? "",
          temperature: temp,
          feelsLike: Math.round(data.main?.feels_like ?? temp),
          humidity,
          windSpeed: windKmh,
          precipitation: precipChance,
          icon: data.weather?.[0]?.icon ?? "",
        };

        const laundry = calcLaundryScore({
          humidity,
          windSpeed: windKmh,
          condition,
          temperature: temp,
          precipitation: precipChance,
        });

        setWeather(weatherObj);
        setScore(laundry);
        setForecast(forecastDays);
        setHasFetched(true);

        await saveHistory({
          city: weatherObj.city,
          temperature: temp,
          humidity,
          wind_speed: windKmh,
          precipitation: precipChance,
          condition,
          laundry_score: laundry.score,
          user_id: null,
        });
        fetchHistory(8).then(setHistory);
      } catch (e) {
        setError((e as Error).message || "Something went wrong.");
      } finally {
        setLoading(false);
      }
    },
    [city]
  );

  return (
    <div
      className="min-h-screen"
      style={{
        background: "#FDFCF8",
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='400' height='400'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='400' height='400' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E")`,
        fontFamily: "'Lato', sans-serif",
      }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;900&family=Courier+Prime:wght@400;700&family=Lato:wght@300;400;700&display=swap');`}</style>

      {/* Home Button */}
      {homeCity && (
        <button
          onClick={() => handleSearch(homeCity)}
          disabled={loading}
          className="fixed top-4 left-4 z-50 flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-bold tracking-wider transition-all active:scale-95"
          style={{
            background: "#FDFCF8",
            border: "1px solid #E8E3D8",
            boxShadow: "2px 3px 8px rgba(0,0,0,0.09)",
            color: "#A49880",
            fontFamily: "'Courier Prime', monospace",
            letterSpacing: "0.1em",
          }}
        >
          ⌂ {homeCity}
        </button>
      )}

      {/* Header */}
      <header className="w-full px-6 py-8 text-center">
        <motion.div
          initial={{ opacity: 0, y: -16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <p
            className="text-xs tracking-[0.3em] uppercase text-[#A49880] mb-1"
            style={{ fontFamily: "'Courier Prime', monospace" }}
          >
            ✦ your laundry companion ✦
          </p>
          <h1
            className="text-5xl md:text-6xl font-black text-[#3D3529] leading-none"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Laundry
            <br />
            <span style={{ color: "#6BAE75" }}>Weather</span>
          </h1>
          <p
            className="mt-3 text-sm text-[#9C8E78] max-w-xs mx-auto leading-relaxed"
            style={{ fontWeight: 300 }}
          >
            Find out if today is a good day <br />
            to hang your clothes outside.
          </p>
        </motion.div>
      </header>

      <main className="max-w-6xl mx-auto px-4 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 items-start">
          {/* COL 1: Search + History */}
          <motion.aside
            className="flex flex-col gap-5"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            {/* Search card */}
            <div
              className="relative bg-white rounded-sm p-5"
              style={{
                border: "1px solid #E8E3D8",
                boxShadow: "3px 4px 12px rgba(0,0,0,0.09)",
                transform: "rotate(-1deg)",
                zIndex: 10,
                overflow: "visible",
              }}
            >
              <div
                className="absolute -top-3 left-1/2 w-12 h-5 rounded-sm opacity-60"
                style={{
                  background: "rgba(210,195,160,0.85)",
                  transform: "translateX(-50%)",
                }}
              />
              <p
                className="text-xs font-bold tracking-widest uppercase text-[#A49880] mb-3"
                style={{ fontFamily: "'Courier Prime', monospace" }}
              >
                Search a city
              </p>

              {/* ── Autocomplete ── */}
              <Autocomplete
                value={city}
                onChange={setCity}
                onSelect={setCity}
                onSearch={() => handleSearch()}
                loading={loading}
                apiKey={OWM_KEY}
                dimmed={hasFetched}
              />

              <button
                onClick={() => handleSearch()}
                disabled={loading}
                className="mt-3 w-full py-2 rounded-sm text-sm font-bold tracking-wider text-white transition-all active:scale-95"
                style={{
                  background: loading ? "#B5CEB8" : "#6BAE75",
                  fontFamily: "'Courier Prime', monospace",
                  letterSpacing: "0.1em",
                }}
              >
                {loading ? "Fetching…" : "✦ Check Weather"}
              </button>

              {weather && (
                <button
                  onClick={() => saveHomeCity(weather.city)}
                  className="mt-2 w-full py-1.5 rounded-sm text-xs font-bold tracking-wider transition-all active:scale-95"
                  style={{
                    background: homeCity === weather.city ? "#F0F7F1" : "#FDFCF8",
                    border: `1px solid ${homeCity === weather.city ? "#6BAE75" : "#E8E3D8"}`,
                    color: homeCity === weather.city ? "#3B7A47" : "#A49880",
                    fontFamily: "'Courier Prime', monospace",
                    letterSpacing: "0.1em",
                  }}
                >
                  {homeCity === weather.city ? "⌂ Home city set!" : "⌂ Set as Home"}
                </button>
              )}

              {error && (
                <p
                  className="mt-2 text-xs text-red-500"
                  style={{ fontFamily: "'Courier Prime', monospace" }}
                >
                  ⚠ {error}
                </p>
              )}
            </div>

            {/* Laundry Score */}
            <LaundryScoreCard
              score={score?.score}
              label={score?.label}
              tips={score?.tips}
              quickDry={score?.quickDry}
              loading={loading}
              city={weather?.city}
              country={weather?.country}
              condition={weather?.condition}
              temperature={weather?.temperature}
              feelsLike={weather?.feelsLike}
              humidity={weather?.humidity}
              windSpeed={weather?.windSpeed}
              precipitation={weather?.precipitation}
            />

            {/* Score Legend */}
            <div
              className="relative bg-white rounded-sm p-4"
              style={{
                border: "1px solid #E8E3D8",
                boxShadow: "2px 3px 10px rgba(0,0,0,0.07)",
                transform: "rotate(1deg)",
              }}
            >
              <div
                className="absolute -top-3 right-6 w-10 h-5 rounded-sm opacity-50"
                style={{
                  background: "rgba(210,195,160,0.85)",
                  transform: "rotate(2deg)",
                }}
              />
              <button
                className="flex items-center justify-between w-full md:cursor-default"
                onClick={() => setLegendOpen((o) => !o)}
                style={{ fontFamily: "'Courier Prime', monospace" }}
              >
                <p className="text-xs font-bold tracking-widest uppercase text-[#A49880]">
                  Score legend
                </p>
                <span className="text-[#A49880] text-xs md:hidden">
                  {legendOpen ? "▲" : "▼"}
                </span>
              </button>
              <div className={`${legendOpen ? "block" : "hidden"} md:block mt-3`}>
                {[
                  { range: "8–10", label: "Perfect day to hang!", dot: "#6BAE75" },
                  { range: "6–7", label: "Good conditions", dot: "#A8C070" },
                  { range: "4–5", label: "Possible, not ideal", dot: "#E2B85A" },
                  { range: "2–3", label: "Better to wait", dot: "#E2855A" },
                  { range: "0–1", label: "Don't hang today!", dot: "#C0556A" },
                ].map(({ range, label, dot }) => (
                  <div key={range} className="flex items-center gap-2 mb-1.5">
                    <div
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ background: dot }}
                    />
                    <span className="text-xs text-[#3D3529]">
                      <strong>{range}</strong> — {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* History card */}
            {history.length > 0 && (
              <div
                className="relative bg-white rounded-sm p-4"
                style={{
                  border: "1px solid #E8E3D8",
                  boxShadow: "2px 3px 10px rgba(0,0,0,0.07)",
                  transform: "rotate(0.5deg)",
                  zIndex: 1,
                }}
              >
                <div
                  className="absolute -top-3 left-6 w-10 h-5 rounded-sm opacity-50"
                  style={{
                    background: "rgba(210,195,160,0.85)",
                    transform: "rotate(-1deg)",
                  }}
                />
                <button
                  className="flex items-center justify-between w-full md:cursor-default"
                  onClick={() => setHistoryOpen((o) => !o)}
                  style={{ fontFamily: "'Courier Prime', monospace" }}
                >
                  <p className="text-xs font-bold tracking-widest uppercase text-[#A49880]">
                    Recent lookups
                  </p>
                  <span className="text-[#A49880] text-xs md:hidden">
                    {historyOpen ? "▲" : "▼"}
                  </span>
                </button>
                <div
                  className={`${
                    historyOpen ? "block" : "hidden"
                  } md:block mt-3`}
                >
                  <ul className="space-y-2">
                    {history.map((h, i) => (
                      <li
                        key={h.id ?? i}
                        className="flex items-center justify-between gap-2 cursor-pointer group"
                        onClick={() => {
                          setCity(h.city);
                          handleSearch(h.city);
                        }}
                      >
                        <span className="text-sm text-[#5C5244] group-hover:text-[#6BAE75] transition-colors truncate">
                          {h.city}
                        </span>
                        <span
                          className="text-xs font-bold shrink-0 px-2 py-0.5 rounded-full"
                          style={{
                            background:
                              h.laundry_score >= 7
                                ? "#F0F7F1"
                                : h.laundry_score >= 4
                                ? "#FDF6E3"
                                : "#FDEAED",
                            color:
                              h.laundry_score >= 7
                                ? "#3B7A47"
                                : h.laundry_score >= 4
                                ? "#8A6A10"
                                : "#7A1E2E",
                            fontFamily: "'Courier Prime', monospace",
                          }}
                        >
                          {h.laundry_score}/10
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </motion.aside>

          {/* COL 2: Current Weather */}
          <section className="flex flex-col gap-5">
            <AnimatePresence mode="wait">
              {!hasFetched && !loading ? (
                <motion.div
                  key="empty"
                  variants={pageVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="hidden md:block relative bg-white rounded-sm p-8 text-center"
                  style={{
                    border: "1px solid #E8E3D8",
                    boxShadow: "3px 4px 14px rgba(0,0,0,0.08)",
                    transform: "rotate(0.5deg)",
                  }}
                >
                  <div
                    className="absolute -top-3 left-1/2 w-12 h-5 rounded-sm opacity-60"
                    style={{
                      background: "rgba(210,195,160,0.85)",
                      transform: "translateX(-50%)",
                    }}
                  />
                  <p className="text-5xl mb-4">🧺</p>
                  <p
                    className="text-[#A49880] text-sm leading-relaxed"
                    style={{ fontFamily: "'Courier Prime', monospace" }}
                  >
                    Search a city above to see
                    <br />
                    your laundry forecast!
                  </p>
                </motion.div>
              ) : loading ? (
                <motion.div
                  key="skeleton"
                  variants={pageVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="hidden md:flex flex-col gap-4"
                >
                  <Skeleton className="h-40 w-full" />
                  <div className="grid grid-cols-2 gap-3">
                    {[0, 1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-24" />
                    ))}
                  </div>
                </motion.div>
              ) : weather ? (
                <motion.div
                  key={weather.city}
                  variants={pageVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="flex flex-col gap-4"
                >
                  <div
                    className="hidden md:block relative bg-white rounded-sm p-5 text-center"
                    style={{
                      border: "1px solid #E8E3D8",
                      boxShadow: "3px 4px 14px rgba(0,0,0,0.09)",
                      transform: "rotate(-0.5deg)",
                    }}
                  >
                    <div
                      className="absolute -top-3 left-1/2 w-14 h-5 rounded-sm opacity-60"
                      style={{
                        background: "rgba(210,195,160,0.85)",
                        transform: "translateX(-50%)",
                      }}
                    />
                    <p className="text-4xl mb-1">
                      {conditionEmoji(weather.condition)}
                    </p>
                    <h2
                      className="text-2xl font-black text-[#3D3529]"
                      style={{ fontFamily: "'Playfair Display', serif" }}
                    >
                      {weather.city}, {weather.country}
                    </h2>
                    <p
                      className="text-xs capitalize text-[#A49880] mt-0.5"
                      style={{ fontFamily: "'Courier Prime', monospace" }}
                    >
                      {weather.description}
                    </p>
                  </div>
                  <div className="hidden md:grid grid-cols-2 gap-3">
                    <WeatherCard
                      icon="🌡️"
                      label="Temperature"
                      value={`${weather.temperature}°C`}
                      sub={`Feels like ${weather.feelsLike}°C`}
                      rotate={1}
                      delay={0.1}
                    />
                    <WeatherCard
                      icon="💧"
                      label="Humidity"
                      value={`${weather.humidity}%`}
                      sub={
                        weather.humidity > 75
                          ? "High — slow drying"
                          : weather.humidity > 60
                          ? "Moderate"
                          : "Low — great!"
                      }
                      rotate={-1.5}
                      delay={0.15}
                    />
                    <WeatherCard
                      icon="💨"
                      label="Wind"
                      value={`${weather.windSpeed} km/h`}
                      sub={windBeaufort(weather.windSpeed)}
                      rotate={1.5}
                      delay={0.2}
                    />
                    <WeatherCard
                      icon="🌦️"
                      label="Rain Chance"
                      value={`${weather.precipitation}%`}
                      sub={
                        weather.precipitation > 50
                          ? "Stay inside!"
                          : weather.precipitation > 25
                          ? "Keep watch"
                          : "Looking clear"
                      }
                      rotate={-1}
                      delay={0.25}
                    />
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </section>

          {/* COL 3: Tips */}
          <motion.aside
            className="flex flex-col gap-5"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5, delay: 0.2 }}
          >
            <div
              className="relative bg-[#F5F0E8] rounded-sm p-4"
              style={{
                border: "1px solid #E0D9CC",
                boxShadow: "2px 3px 8px rgba(0,0,0,0.06)",
                transform: "rotate(-0.5deg)",
              }}
            >
              <div
                className="absolute -top-3 left-8 w-10 h-5 rounded-sm opacity-50"
                style={{
                  background: "rgba(210,195,160,0.85)",
                  transform: "rotate(-1deg)",
                }}
              />
              <button
                className="flex items-center justify-between w-full md:cursor-default"
                onClick={() => setTipsOpen((o) => !o)}
                style={{ fontFamily: "'Courier Prime', monospace" }}
              >
                <p className="text-xs font-bold tracking-widest uppercase text-[#A49880]">
                  General tips
                </p>
                <span className="text-[#A49880] text-xs md:hidden">
                  {tipsOpen ? "▲" : "▼"}
                </span>
              </button>
              <div className={`${tipsOpen ? "block" : "hidden"} md:block mt-2`}>
                {[
                  "🕗 Hang laundry in the morning for maximum drying time.",
                  "🌬️ Hang items perpendicular to the wind for faster drying.",
                  "👕 Shake garments before hanging to reduce wrinkles.",
                  "☁️ Overcast ≠ bad — if humidity is low, clothes still dry.",
                ].map((tip, i) => (
                  <p
                    key={i}
                    className="text-xs text-[#6B6050] leading-snug mb-1.5"
                    style={{ fontFamily: "'Courier Prime', monospace" }}
                  >
                    {tip}
                  </p>
                ))}
              </div>
            </div>
          </motion.aside>
        </div>

        {/* 5-Day Forecast */}
        <AnimatePresence>
          {(hasFetched || loading) && (
            <div className="mt-8">
              <ForecastCard days={forecast} loading={loading} />
            </div>
          )}
        </AnimatePresence>
      </main>

      <footer className="text-center pb-8">
        <p
          className="text-xs text-[#C4B9A8]"
          style={{ fontFamily: "'Courier Prime', monospace" }}
        >
          ✦ Laundry Weather — powered by Ami✦
        </p>
      </footer>
    </div>
  );
}
