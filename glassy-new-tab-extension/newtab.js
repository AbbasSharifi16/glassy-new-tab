const $ = (s) => document.querySelector(s);
const html = document.documentElement;

/* ---------- Appearance ---------- */
const media = matchMedia("(prefers-color-scheme: dark)");
function setScheme(pref) {
  localStorage.setItem("lg-scheme", pref);
  chrome.storage?.local.set({ scheme: pref }); // the right-click menu follows this too
  const dark = pref === "dark" || (pref === "auto" && media.matches);
  html.dataset.scheme = dark ? "dark" : "light";
  html.dataset.pref = pref;
  const buttons = [...document.querySelectorAll("#seg button")];
  buttons.forEach((b, i) => {
    const on = b.dataset.v === pref;
    b.setAttribute("aria-checked", on);
    if (on) $("#seg").style.setProperty("--i", i);
  });
}
$("#seg").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (b) setScheme(b.dataset.v);
});
media.addEventListener("change", () => setScheme(html.dataset.pref || "auto"));
setScheme(html.dataset.pref || "auto");

/* ---------- Clock ---------- */
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" });
function tick() {
  const now = new Date();
  $("#time").textContent = timeFmt.format(now).replace(/\s?[AP]M$/i, "");
  $("#date").textContent = dateFmt.format(now);
  setTimeout(tick, 1000 - now.getMilliseconds() + 5);
}
tick();

/* ---------- Search ---------- */
function asUrl(text) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^(edge|about):/i.test(text)) return text;
  if (!/\s/.test(text) && /^(localhost(:\d+)?|[\w-]+(\.[\w-]+)+)(:\d+)?(\/.*)?$/i.test(text)) return "https://" + text;
  return null;
}
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("#q").value.trim();
  if (!text) return;
  const url = asUrl(text);
  if (url) chrome.tabs.update({ url });
  else chrome.search.query({ text, disposition: "CURRENT_TAB" });
});
addEventListener("keydown", (e) => {
  if (e.key === "/" && document.activeElement !== $("#q")) { e.preventDefault(); $("#q").focus(); }
});

/* ---------- Dock ---------- */
const dock = $("#dock");
// Magnification: icons near the pointer swell, like a Mac Dock.
dock.addEventListener("pointermove", (e) => {
  dock.classList.remove("calm");
  dock.querySelectorAll(".icon").forEach((el) => {
    const r = el.getBoundingClientRect();
    const d = Math.abs(e.clientX - (r.left + r.width / 2));
    const t = Math.max(0, 1 - d / 150);
    el.style.setProperty("--s", (1 + 0.5 * t * t * (3 - 2 * t)).toFixed(3));
  });
});
dock.addEventListener("pointerleave", () => {
  dock.classList.add("calm");
  dock.querySelectorAll(".icon").forEach((el) => el.style.setProperty("--s", 1));
});

/* ---------- Glass ---------- */
LiquidLens.apply($("#search"), { blur: 2.5, saturate: 1.8 });
LiquidLens.apply(dock, { blur: 3, saturate: 1.8, band: 30 });
LiquidLens.apply($("#seg"), { blur: 2, saturate: 1.8, band: 16 });
document.querySelectorAll(".widget").forEach((w) => LiquidLens.apply(w, { blur: 14, saturate: 1.8, band: 22 }));
document.querySelectorAll("[data-interactive]").forEach(LiquidLens.track);
