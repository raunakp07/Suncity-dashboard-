import { useState, useEffect, useCallback } from "react";

const THEMES = {
  sunny:  { bg: "linear-gradient(135deg, #0f2027 0%, #1a3a4a 40%, #2c5364 100%)", accent: "#f6c90e", glow: "rgba(246,201,14,0.3)",  orb1: "#f6c90e55", orb2: "#ff8c0044" },
  cloudy: { bg: "linear-gradient(135deg, #1c1c2e 0%, #2d2d44 50%, #3a3a55 100%)", accent: "#a8b2d8", glow: "rgba(168,178,216,0.25)", orb1: "#a8b2d844", orb2: "#6c7aad33" },
  rainy:  { bg: "linear-gradient(135deg, #0d1b2a 0%, #1b2a3b 50%, #203040 100%)", accent: "#4fc3f7", glow: "rgba(79,195,247,0.3)",  orb1: "#4fc3f755", orb2: "#0288d133" },
  snowy:  { bg: "linear-gradient(135deg, #0a1628 0%, #1a2744 50%, #2a3a5e 100%)", accent: "#e0f7ff", glow: "rgba(224,247,255,0.3)", orb1: "#b3e5fc55", orb2: "#e1f5fe44" },
  stormy: { bg: "linear-gradient(135deg, #0a0a0f 0%, #1a0a2e 50%, #0d0d1a 100%)", accent: "#ce93d8", glow: "rgba(206,147,216,0.35)", orb1: "#7b1fa255", orb2: "#4a148c44" },
  fog:    { bg: "linear-gradient(135deg, #1a1a2e 0%, #2a2a3e 50%, #35354a 100%)", accent: "#b0bec5", glow: "rgba(176,190,197,0.25)", orb1: "#607d8b44", orb2: "#90a4ae33" },
};

const CONDITION_THEME = {
  clear: "sunny", sunny: "sunny", "partly cloudy": "cloudy", cloudy: "cloudy",
  overcast: "cloudy", fog: "fog", mist: "fog", haze: "fog",
  drizzle: "rainy", rain: "rainy", shower: "rainy",
  snow: "snowy", blizzard: "snowy", sleet: "snowy",
  thunder: "stormy", storm: "stormy", tornado: "stormy",
};

const CONDITION_ICON = {
  sunny: "☀️", clear: "☀️", "partly cloudy": "⛅", cloudy: "☁️",
  overcast: "☁️", fog: "🌫️", mist: "🌫️", haze: "🌫️",
  drizzle: "🌦️", rain: "🌧️", shower: "🌦️",
  snow: "❄️", blizzard: "❄️", sleet: "🌨️",
  thunder: "⛈️", storm: "⛈️", tornado: "🌪️",
};

function getTheme(condition = "") {
  const lower = condition.toLowerCase();
  for (const [key, theme] of Object.entries(CONDITION_THEME)) {
    if (lower.includes(key)) return theme;
  }
  return "cloudy";
}

function getIcon(condition = "") {
  const lower = condition.toLowerCase();
  for (const [key, icon] of Object.entries(CONDITION_ICON)) {
    if (lower.includes(key)) return icon;
  }
  return "🌡️";
}

const StatCard = ({ icon, label, value, unit, accent, glow }) => (
  <div
    style={{
      background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 16, padding: "16px 18px", backdropFilter: "blur(12px)",
      display: "flex", flexDirection: "column", gap: 5,
      transition: "transform 0.2s, box-shadow 0.2s", cursor: "default",
    }}
    onMouseEnter={e => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = `0 8px 32px ${glow}`; }}
    onMouseLeave={e => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "none"; }}
  >
    <div style={{ fontSize: 20 }}>{icon}</div>
    <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 10, letterSpacing: "0.12em", textTransform: "uppercase", fontFamily: "Syne, sans-serif" }}>{label}</div>
    <div style={{ color: "#fff", fontSize: 18, fontWeight: 700, fontFamily: "DM Serif Display, serif" }}>
      {value}<span style={{ fontSize: 12, color: accent, marginLeft: 3, fontFamily: "Syne, sans-serif", fontWeight: 400 }}>{unit}</span>
    </div>
  </div>
);

async function fetchWeatherViaAI(city) {
  const systemPrompt = `You are a weather data assistant. The user will give you a city name.
Search the web for the CURRENT real-time weather for that city and return ONLY a valid JSON object — no markdown, no explanation, no backticks.

Return this exact structure:
{
  "city": "City Name",
  "country": "Country Name",
  "region": "State/Region or empty string",
  "temperature_c": 28,
  "feels_like_c": 31,
  "condition": "Partly Cloudy",
  "humidity": 72,
  "wind_kmh": 14,
  "uv_index": 6,
  "local_time": "03:45 PM",
  "local_date": "Saturday, May 23"
}

All numbers must be numbers (not strings). If a value is unavailable, use null.
Return ONLY the JSON object. Nothing else.`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-20250514",
      max_tokens: 1000,
      system: systemPrompt,
      tools: [{ type: "web_search_20250305", name: "web_search" }],
      messages: [{ role: "user", content: `Get current weather for: ${city}` }],
    }),
  });

  if (!response.ok) throw new Error("API request failed");
  const data = await response.json();

  // Extract text from all content blocks
  const text = data.content
    .filter(b => b.type === "text")
    .map(b => b.text)
    .join("");

  if (!text) throw new Error("No response from AI");

  // Clean and parse JSON
  const cleaned = text.replace(/```json|```/g, "").trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error(`City "${city}" not found or data unavailable.`);

  return JSON.parse(jsonMatch[0]);
}

export default function WeatherDashboard() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const search = useCallback(async (city) => {
    if (!city.trim()) return;
    setLoading(true); setError(""); setData(null);
    try {
      const result = await fetchWeatherViaAI(city.trim());
      setData(result);
    } catch (e) {
      setError(e.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  const handleKey = (e) => { if (e.key === "Enter") search(query); };

  const themeName = data ? getTheme(data.condition) : "cloudy";
  const theme = THEMES[themeName];
  const weatherIcon = data ? getIcon(data.condition) : null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Syne:wght@400;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; }
        .search-input { outline: none; }
        .search-input::placeholder { color: rgba(255,255,255,0.3); }
        .orb { position: absolute; border-radius: 50%; filter: blur(90px); pointer-events: none; transition: background 1.5s ease; }
        @keyframes fadeUp { from { opacity:0; transform:translateY(28px); } to { opacity:1; transform:translateY(0); } }
        @keyframes pulse { 0%,100%{transform:scale(1);} 50%{transform:scale(1.1);} }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes shimmer { 0%{background-position:-400px 0} 100%{background-position:400px 0} }
        .weather-icon { animation: pulse 3s ease-in-out infinite; display:inline-block; }
        .card-anim { animation: fadeUp 0.5s ease forwards; opacity:0; }
        .loader { width:34px; height:34px; border:3px solid rgba(255,255,255,0.1); border-top-color:#fff; border-radius:50%; animation:spin 0.7s linear infinite; }
        .search-btn:hover { filter: brightness(0.85); transform: translateY(-1px); }
        .search-btn:active { transform: scale(0.97); }
      `}</style>

      <div style={{
        minHeight: "100vh", width: "100%",
        background: theme.bg, transition: "background 1.2s ease",
        fontFamily: "Syne, sans-serif", color: "#fff",
        padding: "40px 20px", position: "relative", overflow: "hidden",
        display: "flex", flexDirection: "column", alignItems: "center",
      }}>
        {/* Ambient orbs */}
        <div className="orb" style={{ width: 500, height: 500, background: theme.orb1, top: -180, right: -100, transition: "background 1.5s" }} />
        <div className="orb" style={{ width: 400, height: 400, background: theme.orb2, bottom: -100, left: -80, transition: "background 1.5s" }} />

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 36, position: "relative", zIndex: 2 }}>
          <div style={{ fontSize: 10, letterSpacing: "0.28em", textTransform: "uppercase", color: "rgba(255,255,255,0.35)", marginBottom: 8 }}>
            ◈ Live Weather Dashboard
          </div>
          <h1 style={{ fontFamily: "DM Serif Display, serif", fontSize: "clamp(2rem, 5vw, 2.8rem)", fontWeight: 400, letterSpacing: "-0.02em" }}>
            Sky<span style={{ color: theme.accent, transition: "color 1.2s" }}>Watch</span>
          </h1>
        </div>

        {/* Search bar */}
        <div style={{ display: "flex", gap: 10, width: "100%", maxWidth: 520, marginBottom: 36, position: "relative", zIndex: 2 }}>
          <div style={{ flex: 1, position: "relative" }}>
            <span style={{ position: "absolute", left: 15, top: "50%", transform: "translateY(-50%)", color: "rgba(255,255,255,0.3)", fontSize: 15 }}>🔍</span>
            <input
              className="search-input"
              type="text"
              placeholder="Enter city name… e.g. Prayagraj"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={handleKey}
              style={{
                width: "100%", padding: "14px 14px 14px 40px",
                background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: 14, color: "#fff", fontSize: 15, fontFamily: "Syne, sans-serif",
                transition: "border-color 0.2s, box-shadow 0.2s",
              }}
              onFocus={e => { e.target.style.borderColor = theme.accent; e.target.style.boxShadow = `0 0 0 3px ${theme.glow}`; }}
              onBlur={e => { e.target.style.borderColor = "rgba(255,255,255,0.12)"; e.target.style.boxShadow = "none"; }}
            />
          </div>
          <button
            className="search-btn"
            onClick={() => search(query)}
            disabled={loading}
            style={{
              padding: "14px 22px", background: theme.accent, border: "none",
              borderRadius: 14, color: "#000", fontFamily: "Syne, sans-serif",
              fontWeight: 700, fontSize: 14, cursor: loading ? "not-allowed" : "pointer",
              transition: "filter 0.2s, transform 0.15s", letterSpacing: "0.03em",
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? "…" : "Search"}
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14, zIndex: 2 }}>
            <div className="loader" />
            <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)", letterSpacing: "0.08em" }}>
              Fetching live weather data…
            </p>
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div style={{
            background: "rgba(255,80,80,0.1)", border: "1px solid rgba(255,80,80,0.25)",
            borderRadius: 12, padding: "14px 22px", color: "#ff8a8a", fontSize: 14,
            maxWidth: 440, textAlign: "center", backdropFilter: "blur(8px)", zIndex: 2,
          }}>
            ⚠️ {error}
          </div>
        )}

        {/* Empty state */}
        {!data && !loading && !error && (
          <div style={{ textAlign: "center", opacity: 0.25, marginTop: 24, zIndex: 2 }}>
            <div style={{ fontSize: 60, marginBottom: 10 }}>🌍</div>
            <p style={{ fontSize: 13, letterSpacing: "0.1em" }}>Search any city to begin</p>
          </div>
        )}

        {/* Weather Result */}
        {data && !loading && (
          <div style={{ width: "100%", maxWidth: 560, position: "relative", zIndex: 2 }}>

            {/* Hero card */}
            <div style={{
              background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 24, padding: "30px 30px 26px", backdropFilter: "blur(24px)",
              marginBottom: 14, animation: "fadeUp 0.5s ease forwards",
              boxShadow: `0 24px 64px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.09)`,
            }}>
              {/* City + Time */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 22 }}>
                <div>
                  <h2 style={{ fontFamily: "DM Serif Display, serif", fontSize: "clamp(1.5rem, 4vw, 2rem)", fontWeight: 400, lineHeight: 1.1 }}>
                    {data.city}
                  </h2>
                  <p style={{ color: "rgba(255,255,255,0.4)", fontSize: 12, marginTop: 4 }}>
                    {data.region ? `${data.region}, ` : ""}{data.country}
                  </p>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontFamily: "DM Serif Display, serif", fontSize: "1.35rem", color: theme.accent, letterSpacing: "0.01em", transition: "color 1.2s" }}>
                    {data.local_time}
                  </div>
                  <div style={{ color: "rgba(255,255,255,0.35)", fontSize: 11, marginTop: 3 }}>{data.local_date}</div>
                </div>
              </div>

              {/* Temp + Icon */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <div style={{ fontFamily: "DM Serif Display, serif", fontSize: "clamp(4.5rem, 13vw, 6.5rem)", lineHeight: 1, letterSpacing: "-0.04em" }}>
                    {data.temperature_c !== null ? Math.round(data.temperature_c) : "—"}
                    <span style={{ fontSize: "0.32em", color: theme.accent, verticalAlign: "top", marginTop: "0.25em", display: "inline-block", transition: "color 1.2s" }}>°C</span>
                  </div>
                  <div style={{ color: theme.accent, fontWeight: 700, fontSize: 15, marginTop: 6, transition: "color 1.2s" }}>
                    {data.condition}
                  </div>
                  <p style={{ color: "rgba(255,255,255,0.35)", fontSize: 12, marginTop: 3, letterSpacing: "0.04em" }}>
                    Feels like {data.feels_like_c !== null ? Math.round(data.feels_like_c) : "—"}°C
                  </p>
                </div>
                <div className="weather-icon" style={{ fontSize: "clamp(3.5rem, 11vw, 5.5rem)", lineHeight: 1, filter: "drop-shadow(0 0 20px rgba(255,255,255,0.15))" }}>
                  {weatherIcon}
                </div>
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: "rgba(255,255,255,0.07)", margin: "22px 0" }} />

              {/* Quick stats row */}
              <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
                {[
                  { icon: "💧", label: "Humidity",  val: data.humidity != null ? `${data.humidity}%` : "—" },
                  { icon: "🌬️", label: "Wind",       val: data.wind_kmh != null ? `${Math.round(data.wind_kmh)} km/h` : "—" },
                  { icon: "🔆", label: "UV Index",   val: data.uv_index != null ? data.uv_index : "—" },
                ].map(({ icon, label, val }) => (
                  <div key={label} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
                    <span style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", letterSpacing: "0.08em" }}>{icon} {label}</span>
                    <span style={{ fontFamily: "DM Serif Display, serif", fontSize: 17 }}>{val}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Stat grid */}
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
              {[
                { icon: "🌡️", label: "Temperature",  value: data.temperature_c != null ? Math.round(data.temperature_c) : "—", unit: "°C" },
                { icon: "🤔", label: "Feels Like",    value: data.feels_like_c != null ? Math.round(data.feels_like_c) : "—", unit: "°C" },
                { icon: "💧", label: "Humidity",      value: data.humidity ?? "—", unit: "%" },
                { icon: "💨", label: "Wind Speed",    value: data.wind_kmh != null ? Math.round(data.wind_kmh) : "—", unit: "km/h" },
                { icon: "🔆", label: "UV Index",      value: data.uv_index ?? "—", unit: "" },
                { icon: "🌤️", label: "Condition",     value: (data.condition || "").split(" ").slice(0,2).join(" "), unit: "" },
              ].map((s, i) => (
                <div key={s.label} className="card-anim" style={{ animationDelay: `${0.06 * i}s` }}>
                  <StatCard {...s} accent={theme.accent} glow={theme.glow} />
                </div>
              ))}
            </div>

            <p style={{ textAlign: "center", color: "rgba(255,255,255,0.18)", fontSize: 11, marginTop: 22, letterSpacing: "0.08em" }}>
              Powered by Claude AI + Web Search · Real-time data
            </p>
          </div>
        )}
      </div>
    </>
  );
}
