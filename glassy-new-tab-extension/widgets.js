// Left-column widgets: Calendar and Weather.
(() => {
  const $ = (s) => document.querySelector(s);
  const local = {
    get: (k) => new Promise((r) => chrome.storage.local.get(k, (o) => r(o[k]))),
    set: (k, v) => chrome.storage.local.set({ [k]: v }),
  };

  /* ---------- Calendar ---------- */
  function calendar() {
    const now = new Date();
    $("#cal-wd").textContent = now.toLocaleDateString(undefined, { weekday: "long" }).toUpperCase();
    $("#cal-num").textContent = now.getDate();
    const grid = $("#cal-grid");
    grid.replaceChildren();
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const head = document.createElement("div");
    head.className = "cal-month";
    head.textContent = now.toLocaleDateString(undefined, { month: "long" }).toUpperCase();
    grid.appendChild(head);
    const wk = document.createElement("div");
    wk.className = "cal-cells";
    // Week starts Sunday, single-letter headers.
    for (let i = 0; i < 7; i++) {
      const d = new Date(2023, 0, 1 + i); // 1 Jan 2023 was a Sunday
      const s = document.createElement("span");
      s.className = "wd";
      s.textContent = d.toLocaleDateString(undefined, { weekday: "narrow" });
      wk.appendChild(s);
    }
    for (let i = 0; i < first.getDay(); i++) wk.appendChild(document.createElement("span"));
    for (let d = 1; d <= days; d++) {
      const s = document.createElement("span");
      s.textContent = d;
      if (d === now.getDate()) s.className = "today";
      wk.appendChild(s);
    }
    grid.appendChild(wk);
    // Redraw just after midnight.
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 5);
    setTimeout(calendar, next - now);
  }
  calendar();

  /* ---------- Weather (Open-Meteo, no key; the city is typed once, no location access) ---------- */
  const CODES = {
    0: ["Clear", "sun"], 1: ["Mostly Clear", "sun"], 2: ["Partly Cloudy", "partly"], 3: ["Cloudy", "cloud"],
    45: ["Fog", "fog"], 48: ["Fog", "fog"],
    51: ["Light Drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Heavy Drizzle", "rain"], 56: ["Freezing Drizzle", "rain"], 57: ["Freezing Drizzle", "rain"],
    61: ["Light Rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy Rain", "rain"], 66: ["Freezing Rain", "rain"], 67: ["Freezing Rain", "rain"],
    71: ["Light Snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy Snow", "snow"], 77: ["Snow Grains", "snow"],
    80: ["Showers", "rain"], 81: ["Showers", "rain"], 82: ["Heavy Showers", "rain"], 85: ["Snow Showers", "snow"], 86: ["Snow Showers", "snow"],
    95: ["Thunderstorms", "storm"], 96: ["Thunderstorms", "storm"], 99: ["Thunderstorms", "storm"],
  };
  const SUN = '<circle cx="12" cy="12" r="4.2" fill="#ffcc33" stroke="#ffcc33"/><path stroke="#ffcc33" d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>';
  const MOON = '<path fill="#e8e6ff" stroke="#e8e6ff" d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>';
  const CLOUD = (y = 0, fill = "#fff") => `<path transform="translate(0 ${y})" fill="${fill}" stroke="rgb(0 0 0 / .08)" d="M7.5 19h9.5a3.8 3.8 0 0 0 .6-7.55A5.6 5.6 0 0 0 6.9 12.3 3.4 3.4 0 0 0 7.5 19z"/>`;
  const ART = {
    sun: (day) => day ? SUN : MOON,
    partly: (day) => `<g transform="translate(-3 -3) scale(.8)">${day ? SUN : MOON}</g>${CLOUD(1)}`,
    cloud: () => CLOUD(-1, "#f2f4f8"),
    fog: () => `${CLOUD(-3, "#e6e9ef")}<path stroke="#cfd5df" d="M5 19.5h14M7 22h10"/>`,
    rain: () => `${CLOUD(-3, "#e9edf3")}<path stroke="#4fa8ff" d="M8.5 18.5l-1 2.5M12.5 18.5l-1 2.5M16.5 18.5l-1 2.5"/>`,
    snow: () => `${CLOUD(-3, "#f4f6fa")}<g fill="#bfe3ff" stroke="none"><circle cx="8" cy="20" r="1.1"/><circle cx="12" cy="21.5" r="1.1"/><circle cx="16" cy="20" r="1.1"/></g>`,
    storm: () => `${CLOUD(-3, "#d9dde6")}<path fill="#ffcc33" stroke="#ffcc33" d="M12.5 15.5l-2.5 4h2.2l-1 3.5 3.3-4.6h-2.2l1.2-2.9z"/>`,
  };

  let wx = { loc: null, unit: "fahrenheit", data: null, at: 0 };

  function drawWeather() {
    const box = $("#wx");
    if (!wx.loc) {
      $("#wx-art").innerHTML = "";
      $("#wx-city").textContent = "Add your city";
      $("#wx-sub").textContent = "Click Change to set where you are";
      $("#wx-now").textContent = "";
      $("#wx-hl").textContent = "";
      box.classList.add("empty");
      return;
    }
    box.classList.remove("empty");
    $("#wx-city").textContent = wx.loc.name;
    if (!wx.data) {
      $("#wx-sub").textContent = "Loading…";
      return;
    }
    const c = wx.data.current, d = wx.data.daily;
    const [label, kind] = CODES[c.weather_code] || ["—", "cloud"];
    const rain = d.precipitation_probability_max?.[0];
    $("#wx-art").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ART[kind](c.is_day)}</svg>`;
    $("#wx-sub").innerHTML = "";
    $("#wx-sub").append(label, document.createElement("br"), rain != null ? `Chance of rain: ${rain}%` : "");
    $("#wx-now").textContent = `${Math.round(c.temperature_2m)}°`;
    $("#wx-hl").textContent = `${Math.round(d.temperature_2m_max[0])}° / ${Math.round(d.temperature_2m_min[0])}°`;
  }

  async function loadWeather(force) {
    if (!wx.loc) return drawWeather();
    if (!force && wx.data && Date.now() - wx.at < 30 * 60e3) return drawWeather();
    drawWeather();
    try {
      const q = new URLSearchParams({
        latitude: wx.loc.lat, longitude: wx.loc.lon,
        current: "temperature_2m,weather_code,is_day",
        daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        temperature_unit: wx.unit, timezone: "auto", forecast_days: "1",
      });
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`, { signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(r.status);
      wx.data = await r.json();
      wx.at = Date.now();
      local.set("weather", wx);
    } catch {
      if (!wx.data) $("#wx-sub").textContent = "Weather unavailable right now";
    }
    drawWeather();
  }

  // City picker
  const form = $("#wx-form"), input = $("#wx-q"), results = $("#wx-results");
  let searchTimer = 0, searchSeq = 0;
  $("#wx-set").addEventListener("click", () => {
    form.hidden = !form.hidden;
    if (!form.hidden) { input.value = ""; results.replaceChildren(); input.focus(); }
  });
  input.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const name = input.value.trim();
      const seq = ++searchSeq;
      if (name.length < 2) { results.replaceChildren(); return; }
      try {
        const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name, count: "5", language: "en", format: "json" })}`);
        const j = await r.json();
        if (seq !== searchSeq) return;
        results.replaceChildren(...(j.results || []).map((p) => {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = [p.name, p.admin1, p.country_code].filter(Boolean).join(", ");
          b.addEventListener("click", () => {
            wx.loc = { name: p.name, lat: p.latitude, lon: p.longitude };
            wx.data = null;
            form.hidden = true;
            loadWeather(true);
          });
          return b;
        }));
        if (!j.results) results.textContent = "No match";
      } catch { results.textContent = "Search unavailable"; }
    }, 350);
  });
  form.addEventListener("submit", (e) => { e.preventDefault(); results.querySelector("button")?.click(); });
  input.addEventListener("keydown", (e) => { if (e.key === "Escape") form.hidden = true; });
  $("#wx-temp").addEventListener("click", () => {
    if (!wx.loc) return;
    wx.unit = wx.unit === "fahrenheit" ? "celsius" : "fahrenheit";
    loadWeather(true);
  });

  local.get("weather").then((saved) => {
    if (saved) wx = { ...wx, ...saved };
    loadWeather(false);
  });
  setInterval(() => loadWeather(false), 10 * 60e3);

})();
