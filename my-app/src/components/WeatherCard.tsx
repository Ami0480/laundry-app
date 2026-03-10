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

function scoreColor(score: number): ScoreColors {
  if (score >= 8) return { ring: "#6BAE75", bg: "#F0F7F1", text: "#3B7A47" };
  if (score >= 6) return { ring: "#A8C070", bg: "#F5F8EE", text: "#5A7A2E" };
  if (score >= 4) return { ring: "#E2B85A", bg: "#FDF6E3", text: "#8A6A10" };
  if (score >= 2) return { ring: "#E2855A", bg: "#FDF0E8", text: "#8A3A10" };
  return { ring: "#C0556A", bg: "#FDEAED", text: "#7A1E2E" };
}

// ─── Animation Variants ───────────────────────────────────────────────────────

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
      className="relative bg-white rounded-sm shadow-md"
      style={{
        padding: "1.25rem 1.25rem 2rem",
        border: "1px solid #E8E3D8",
        boxShadow: "3px 4px 12px rgba(0,0,0,0.10), 0 1px 3px rgba(0,0,0,0.06)",
      }}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      custom={{ rotate, delay }}
      whileHover={{ rotate: 0, scale: 1.03, transition: { duration: 0.2 } }}
    >
      {/* Tape strip */}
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
}: LaundryScoreCardProps) {
  const colors = scoreColor(score ?? 0);

  return (
    <motion.div
      className="relative bg-white rounded-sm"
      style={{
        padding: "1.5rem 1.5rem 2.5rem",
        border: "1px solid #E8E3D8",
        boxShadow: "4px 6px 18px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.06)",
      }}
      variants={cardVariants}
      initial="hidden"
      animate="visible"
      custom={{ rotate: -1, delay: 0.1 }}
    >
      {/* Tape */}
      <div
        className="absolute -top-3 left-1/2 w-14 h-5 rounded-sm opacity-60"
        style={{
          background: "rgba(210,195,160,0.85)",
          transform: "translateX(-50%) rotate(-0.5deg)",
        }}
      />

      <div className="flex flex-col items-center gap-3 text-center">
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
