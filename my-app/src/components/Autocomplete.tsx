import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface GeoResult {
  name: string;
  country: string;
  state?: string;
  lat: number;
  lon: number;
}

interface AutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect: (city: string) => void;
  onSearch: () => void;
  loading: boolean;
  apiKey: string;
  dimmed?: boolean;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function Autocomplete({
  value,
  onChange,
  onSelect,
  onSearch,
  loading: _loading,
  apiKey,
  dimmed,
}: AutocompleteProps) {
  const [suggestions, setSuggestions] = useState<GeoResult[]>([]);
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const [fetching, setFetching] = useState(false);
  const [focused, setFocused] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debouncedValue = useDebounce(value, 300);

  // Fetch suggestions
  useEffect(() => {
    if (debouncedValue.trim().length < 2 || !apiKey) {
      setSuggestions([]);
      setOpen(false);
      return;
    }
    let cancelled = false;
    setFetching(true);
    fetch(
      `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
        debouncedValue
      )}&limit=5&appid=${apiKey}`
    )
      .then((r) => r.json())
      .then((data: GeoResult[]) => {
        if (cancelled) return;
        const seen = new Set<string>();
        const unique = (Array.isArray(data) ? data : []).filter((g) => {
          const key = `${g.name}-${g.country}-${g.state ?? ""}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        setSuggestions(unique);
        setOpen(unique.length > 0);
        setHighlighted(-1);
      })
      .catch(() => {
        if (!cancelled) {
          setSuggestions([]);
          setOpen(false);
        }
      })
      .finally(() => {
        if (!cancelled) setFetching(false);
      });
    return () => {
      cancelled = true;
    };
  }, [debouncedValue, apiKey]);

  // Close on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        wrapperRef.current &&
        !wrapperRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleSelect = useCallback(
    (geo: GeoResult) => {
      onChange(geo.name);
      setSuggestions([]);
      setOpen(false);
      onSelect(geo.name);
    },
    [onChange, onSelect]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!open) {
      if (e.key === "Enter") onSearch();
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlighted((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlighted((h) => Math.max(h - 1, -1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (highlighted >= 0) handleSelect(suggestions[highlighted]);
      else {
        setOpen(false);
        onSearch();
      }
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  };

  return (
    /* 
      Key: position:relative here + no overflow:hidden anywhere above = 
      the absolute dropdown escapes the card and sits right under the input.
      The card's transform:rotate doesn't affect absolute children.
    */
    <div ref={wrapperRef} style={{ position: "relative" }}>
      {/* Input */}
      <div style={{ position: "relative" }}>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onFocus={() => { setFocused(true); suggestions.length > 0 && setOpen(true); }}
          onBlur={() => setFocused(false)}
          placeholder="e.g. London, Tokyo…"
          autoComplete="off"
          className="w-full bg-[#FDFCF8] border border-[#DDD8CE] rounded-sm px-3 py-2 pr-8 text-sm placeholder-[#C4B9A8] focus:outline-none focus:border-[#6BAE75] transition-colors"
          style={{ color: dimmed && !focused ? "#C4B9A8" : "#3D3529" }}
        />
        {fetching && (
          <div
            style={{
              position: "absolute",
              right: 10,
              top: "50%",
              transform: "translateY(-50%)",
            }}
          >
            <div className="w-3.5 h-3.5 border-2 border-[#6BAE75] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Dropdown — absolute, directly under input, z-index above everything */}
      <AnimatePresence>
        {open && suggestions.length > 0 && (
          <motion.ul
            style={{
              position: "absolute",
              top: "100%",
              left: 0,
              right: 0,
              marginTop: 4,
              zIndex: 9999,
              background: "white",
              border: "1px solid #DDD8CE",
              borderRadius: 2,
              boxShadow: "0 8px 24px rgba(0,0,0,0.15)",
              listStyle: "none",
              padding: 0,
              margin: "4px 0 0 0",
              overflow: "hidden",
            }}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {suggestions.map((geo, i) => (
              <li
                key={`${geo.lat}-${geo.lon}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(geo);
                }}
                onMouseEnter={() => setHighlighted(i)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "10px 14px",
                  cursor: "pointer",
                  background: i === highlighted ? "#F0F7F1" : "white",
                  borderBottom:
                    i < suggestions.length - 1 ? "1px solid #F0EDE6" : "none",
                  transition: "background 0.1s",
                }}
              >
                <span style={{ fontSize: "1rem", flexShrink: 0 }}>📍</span>
                <div style={{ display: "flex", flexDirection: "column" }}>
                  <span
                    style={{
                      fontSize: "0.875rem",
                      fontWeight: 600,
                      color: "#3D3529",
                      fontFamily: "'Lato', sans-serif",
                    }}
                  >
                    {geo.name}
                  </span>
                  {(geo.state || geo.country) && (
                    <span
                      style={{
                        fontSize: "0.75rem",
                        color: "#A49880",
                        fontFamily: "'Courier Prime', monospace",
                      }}
                    >
                      {[geo.state, geo.country].filter(Boolean).join(", ")}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
