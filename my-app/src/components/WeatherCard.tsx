import { motion } from "framer-motion";

// ─── Types ────────────────────────────────────────────────────────────────────

export interface LaundryScoreInput {
  humidity: number;
  windSpeed: number;
  condition: string;
  temperature: number;
  precipitation: number;
}

export interface LaundryScoreResult {
  score: number;
  label: string;
  tips: string[];
  quickDry: boolean;
}

export interface ForecastDay {
  date: string;
  condition: string;
  tempMin: number;
  tempMax: number;
  humidity: number;
  windSpeed: number;
  precipitation: number;
  score: number;
}

interface ScoreColors {
  ring: string;
  bg: string;
  text: string;
}

interface WeatherCardProps {
  icon: string;
  label: string;
  value: string;
  sub?: string;
  rotate?: number;
  delay?: number;
}

interface LaundryScoreCardProps {
  score?: number;
  label?: string;
  tips?: string[];
  quickDry?: boolean;
  loading: boolean;
  // mobile weather summary
  city?: string;
  country?: string;
  condition?: string;
  temperature?: number;
  feelsLike?: number;
  humidity?: number;
  windSpeed?: number;
  precipitation?: number;
}

interface ForecastCardProps {
  days: ForecastDay[];
  loading: boolean;
}

// ─── Laundry Score Utility ────────────────────────────────────────────────────

export function calcLaundryScore({
  humidity,
  windSpeed,
  condition,
  temperature,
  precipitation,
}: LaundryScoreInput): LaundryScoreResult {
  const rainyConditions = [
    "Rain",
    "Drizzle",
    "Thunderstorm",
    "Snow",
    "Squall",
    "Tornado",
  ];
  const isRainy = rainyConditions.some((c) =>
    condition?.toLowerCase().includes(c.toLowerCase())
  );

  if (isRainy || precipitation > 70) {
    return {
      score: 0,
      label: "Don't hang today!",
      tips: [
        "🌧️ Rain in the forecast — keep laundry inside.",
        "🏠 Use an indoor drying rack or tumble dryer.",
        "📅 Check tomorrow's forecast for a better window.",
      ],
      quickDry: false,
    };
  }

  let score = 10;
  const tips: string[] = [];
  const quickDry = windSpeed > 15;

  if (humidity > 75) {
    score -= 5;
    tips.push("💧 High humidity — clothes will take much longer to dry.");
  } else if (humidity > 60) {
    score -= 2;
    tips.push("💦 Moderate humidity — drying time is slightly extended.");
  } else {
    tips.push("✅ Low humidity — great drying conditions!");
  }

  if (quickDry) {
    score = Math.min(10, score + 1);
    tips.push("💨 Breezy conditions — activate Quick Dry mode!");
  } else if (windSpeed < 5) {
    score -= 1;
    tips.push("🍃 Very calm — air circulation is minimal.");
  }

  if (temperature >= 22) {
    score = Math.min(10, score + 1);
    tips.push("☀️ Warm temps will help clothes dry faster.");
  } else if (temperature < 10) {
    score -= 1;
    tips.push("🥶 Cold air slows evaporation — allow extra time.");
  }

  if (precipitation > 40) {
    score -= 2;
    tips.push("🌦️ Rain chance is significant — hang at your own risk!");
  } else if (precipitation > 20) {
    score -= 1;
    tips.push("🌤️ Small rain chance — keep an eye on the sky.");
  }

  score = Math.max(0, Math.min(10, Math.round(score)));
  const label =
    score >= 8
      ? "Perfect day to hang!"
      : score >= 6
      ? "Good drying conditions"
      : score >= 4
      ? "Possible, but not ideal"
      : score >= 2
      ? "Better to wait"
      : "Don't hang today!";

  return { score, label, tips, quickDry };
}

// ─── Score Colour Helper ──────────────────────────────────────────────────────

export function scoreColor(score: number): ScoreColors {
  if (score >= 8) return { ring: "#6BAE75", bg: "#F0F7F1", text: "#3B7A47" };
  if (score >= 6) return { ring: "#A8C070", bg: "#F5F8EE", text: "#5A7A2E" };
  if (score >= 4) return { ring: "#E2B85A", bg: "#FDF6E3", text: "#8A6A10" };
  if (score >= 2) return { ring: "#E2855A", bg: "#FDF0E8", text: "#8A3A10" };
  return { ring: "#C0556A", bg: "#FDEAED", text: "#7A1E2E" };
}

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

const cardVariants = {
  hidden: { opacity: 0, y: 32 },
  visible: (custom: { rotate: number; delay: number }) => ({
    opacity: 1,
    y: 0,
    rotate: custom.rotate,
    transition: {
      type: "spring" as const,
      stiffness: 80,
      damping: 14,
      delay: custom.delay,
    },
  }),
};

// ─── WeatherCard ──────────────────────────────────────────────────────────────

export function WeatherCard({
  icon,
  label,
  value,
  sub,
  rotate = 1,
  delay = 0,
}: WeatherCardProps) {
  return (
    <motion.div
      className="relative bg-white rounded-sm"
      style={{
        padding: "1.25rem 1.25rem 2rem",
        border: "1px solid #E8E3D8",
        boxShadow: "3px 4px 12px rgba(0,0,0,0.10)",
      }}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      custom={{ rotate, delay }}
      whileHover={{ rotate: 0, scale: 1.03, transition: { duration: 0.2 } }}
    >
      <div
        className="absolute -top-3 left-1/2 w-10 h-5 rounded-sm opacity-60"
        style={{
          background: "rgba(210,195,160,0.85)",
          transform: `translateX(-50%) rotate(${rotate * 0.5}deg)`,
        }}
      />
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-3xl">{icon}</span>
        <p
          className="text-xs font-semibold tracking-widest uppercase text-[#A49880] mt-1"
          style={{ fontFamily: "'Courier Prime', monospace" }}
        >
          {label}
        </p>
        <p
          className="text-2xl font-bold text-[#3D3529] leading-tight"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          {value}
        </p>
        {sub && <p className="text-xs text-[#A49880] mt-0.5">{sub}</p>}
      </div>
    </motion.div>
  );
}

// ─── LaundryScoreCard ─────────────────────────────────────────────────────────

export function LaundryScoreCard({
  score,
  label,
  tips,
  quickDry,
  loading,
  city,
  country,
  condition,
  temperature,
  feelsLike,
  humidity,
  windSpeed,
  precipitation,
}: LaundryScoreCardProps) {
  const colors = scoreColor(score ?? 0);
  return (
    <motion.div
      className="relative bg-white rounded-sm"
      style={{
        padding: "1.5rem 1.5rem 2.5rem",
        border: "1px solid #E8E3D8",
        boxShadow: "4px 6px 18px rgba(0,0,0,0.12)",
      }}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      custom={{ rotate: -1, delay: 0.1 }}
    >
      <div
        className="absolute -top-3 left-1/2 w-14 h-5 rounded-sm opacity-60"
        style={{
          background: "rgba(210,195,160,0.85)",
          transform: "translateX(-50%) rotate(-0.5deg)",
        }}
      />
      <div className="flex flex-col items-center gap-3 text-center">
        {/* Mobile-only city + weather summary */}
        {city && !loading && (
          <div className="md:hidden w-full mb-1">
            <p
              className="text-lg font-black text-[#3D3529] leading-tight"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {conditionEmoji(condition)} {city}{country ? `, ${country}` : ""}
            </p>
            <p
              className="text-2xl font-black text-[#3D3529] mt-1"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {temperature}°C
              <span className="text-sm font-normal text-[#A49880] ml-1">
                feels like {feelsLike}°C
              </span>
            </p>
            <div className="flex justify-center gap-4 mt-2">
              <span className="text-xs text-[#6B6050]" style={{ fontFamily: "'Courier Prime', monospace" }}>
                💧 {humidity}%
              </span>
              <span className="text-xs text-[#6B6050]" style={{ fontFamily: "'Courier Prime', monospace" }}>
                💨 {windSpeed} km/h
              </span>
              <span className="text-xs text-[#6B6050]" style={{ fontFamily: "'Courier Prime', monospace" }}>
                🌦️ {precipitation}%
              </span>
            </div>
            <div className="w-full h-px bg-[#E8E3D8] mt-3" />
          </div>
        )}
        <p
          className="text-xs font-semibold tracking-widest uppercase text-[#A49880]"
          style={{ fontFamily: "'Courier Prime', monospace" }}
        >
          Today's Dry-Score
        </p>
        {loading ? (
          <div className="w-24 h-24 rounded-full border-4 border-[#E8E3D8] animate-pulse bg-[#F5F2EB]" />
        ) : (
          <motion.div
            className="relative flex items-center justify-center w-28 h-28 rounded-full"
            style={{
              background: colors.bg,
              border: `4px solid ${colors.ring}`,
            }}
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 120, delay: 0.3 }}
          >
            <span
              className="text-4xl font-black"
              style={{
                color: colors.text,
                fontFamily: "'Playfair Display', serif",
              }}
            >
              {score}
            </span>
            <span
              className="absolute bottom-3 text-xs font-bold"
              style={{ color: colors.text }}
            >
              /10
            </span>
          </motion.div>
        )}
        <p
          className="text-base font-bold text-[#3D3529]"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          {loading ? "Calculating…" : label}
        </p>
        {quickDry && !loading && (
          <motion.span
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold"
            style={{
              background: "#E8F4EA",
              color: "#3B7A47",
              border: "1px solid #6BAE75",
              fontFamily: "'Courier Prime', monospace",
            }}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.5 }}
          >
            💨 Quick Dry Mode
          </motion.span>
        )}
        {!loading && tips && tips.length > 0 && (
          <ul className="mt-2 space-y-1.5 text-left w-full">
            {tips.map((tip, i) => (
              <motion.li
                key={i}
                className="text-xs text-[#6B6050] leading-snug"
                style={{ fontFamily: "'Courier Prime', monospace" }}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.4 + i * 0.1 }}
              >
                {tip}
              </motion.li>
            ))}
          </ul>
        )}
      </div>
    </motion.div>
  );
}

// ─── ForecastCard ─────────────────────────────────────────────────────────────

export function ForecastCard({ days, loading }: ForecastCardProps) {
  return (
    <motion.div
      className="relative bg-white rounded-sm"
      style={{
        border: "1px solid #E8E3D8",
        boxShadow: "3px 4px 14px rgba(0,0,0,0.08)",
        transform: "rotate(-0.3deg)",
        padding: "1.5rem 1.5rem 2rem",
      }}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.35 }}
    >
      <div
        className="absolute -top-3 left-1/2 w-16 h-5 rounded-sm opacity-60"
        style={{
          background: "rgba(210,195,160,0.85)",
          transform: "translateX(-50%) rotate(0.3deg)",
        }}
      />
      <p
        className="text-xs font-bold tracking-widest uppercase text-[#A49880] mb-4"
        style={{ fontFamily: "'Courier Prime', monospace" }}
      >
        📅 5-Day Laundry Forecast
      </p>

      {loading ? (
        <div className="grid grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="animate-pulse rounded bg-[#EDE8DF] h-32" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {days.map((day, i) => {
            const colors = scoreColor(day.score);
            return (
              <motion.div
                key={day.date}
                className="flex flex-col items-center gap-1.5 p-3 rounded-sm text-center"
                style={{
                  background: colors.bg,
                  border: `1px solid ${colors.ring}`,
                }}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 * i }}
                whileHover={{ scale: 1.05, transition: { duration: 0.15 } }}
              >
                <p
                  className="text-xs font-bold text-[#3D3529]"
                  style={{ fontFamily: "'Courier Prime', monospace" }}
                >
                  {day.date}
                </p>
                <span className="text-2xl">
                  {conditionEmoji(day.condition)}
                </span>
                <p className="text-xs text-[#6B6050]">
                  {day.tempMax}° / {day.tempMin}°
                </p>
                <div
                  className="px-2 py-0.5 rounded-full mt-0.5"
                  style={{
                    background: "white",
                    border: `1px solid ${colors.ring}`,
                  }}
                >
                  <span
                    className="text-xs font-black"
                    style={{
                      color: colors.text,
                      fontFamily: "'Playfair Display', serif",
                    }}
                  >
                    {day.score}/10
                  </span>
                </div>
                <div className="w-full mt-1 space-y-0.5">
                  <p className="text-[10px] text-[#A49880]">
                    💧 {day.humidity}%
                  </p>
                  <p className="text-[10px] text-[#A49880]">
                    💨 {day.windSpeed}km/h
                  </p>
                  <p className="text-[10px] text-[#A49880]">
                    🌦 {day.precipitation}%
                  </p>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </motion.div>
  );
}
