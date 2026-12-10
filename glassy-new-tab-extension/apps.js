// Home-screen app grid: iPhone-style icons under the search box.
// Icons come straight from each site (apple-touch-icon, web-app manifest, favicon), are
// rendered to an iOS-style tile once, and cached in chrome.storage.local.
(() => {
  const $ = (s, r = document) => r.querySelector(s);

  const SEED = [
    ["Google", "https://www.google.com/"],
    ["YouTube", "https://www.youtube.com/"],
    ["Gmail", "https://mail.google.com/"],
    ["Outlook", "https://outlook.live.com/"],
    ["Drive", "https://drive.google.com/"],
    ["Maps", "https://maps.google.com/"],
    ["Translate", "https://translate.google.com/"],
    ["Wikipedia", "https://www.wikipedia.org/"],
    ["GitHub", "https://github.com/"],
    ["LinkedIn", "https://www.linkedin.com/"],
    ["Reddit", "https://www.reddit.com/"],
    ["Amazon", "https://www.amazon.com/"],
  ];

  const uid = () => Math.random().toString(36).slice(2, 10);
  const store = {
    get: () => new Promise((r) => chrome.storage.local.get("apps", (o) => r(o.apps))),
    set: (apps) => chrome.storage.local.set({ apps }),
  };

  /* ---------- Icon discovery ---------- */

  const TILE = 180;

  function normalizeUrl(text) {
    text = text.trim();
    if (!text) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) text = "https://" + text;
    try { return new URL(text).href; } catch { return null; }
  }

  function nameFromHost(url) {
    const h = new URL(url).hostname.replace(/^(www|my|login|account|accounts|signin)\./, "");
    const core = h.split(".").slice(-2, -1)[0] || h;
    return core.charAt(0).toUpperCase() + core.slice(1);
  }

  const sizeOf = (s) => Math.max(0, ...String(s || "").split(/\s+/).map((v) => parseInt(v, 10) || 0));

  async function fetchText(url) {
    const r = await fetch(url, { credentials: "omit", redirect: "follow", signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(r.status);
    return { text: await r.text(), url: r.url || url };
  }

  // Read the page for the icons it advertises, best first, plus a good display name.
  async function discover(url) {
    const origin = new URL(url).origin;
    const out = { name: "", candidates: [] };
    try {
      const { text, url: finalUrl } = await fetchText(url);
      const doc = new DOMParser().parseFromString(text, "text/html");
      const abs = (h) => { try { return new URL(h, finalUrl).href; } catch { return null; } };
      const meta = (sel) => doc.querySelector(sel)?.getAttribute("content")?.trim();
      out.name = meta('meta[name="apple-mobile-web-app-title"]') || meta('meta[name="application-name"]') || meta('meta[property="og:site_name"]') || "";
      const links = [...doc.querySelectorAll("link[rel][href]")];
      const touch = links.filter((l) => /apple-touch-icon/i.test(l.rel)).map((l) => ({ href: abs(l.getAttribute("href")), size: sizeOf(l.getAttribute("sizes")) || 180, rank: 3 }));
      const icons = links.filter((l) => /(^|\s)icon(\s|$)/i.test(l.rel)).map((l) => ({ href: abs(l.getAttribute("href")), size: /\.svg(\?|$)/i.test(l.getAttribute("href")) ? 512 : sizeOf(l.getAttribute("sizes")) || 32, rank: 1 }));
      let manifest = [];
      const mLink = links.find((l) => /manifest/i.test(l.rel));
      if (mLink) {
        try {
          const mUrl = abs(mLink.getAttribute("href"));
          const { text: mt } = await fetchText(mUrl);
          const m = JSON.parse(mt);
          if (!out.name) out.name = m.short_name || "";
          manifest = (m.icons || []).filter((i) => !/monochrome/.test(i.purpose || "")).map((i) => ({ href: new URL(i.src, mUrl).href, size: sizeOf(i.sizes), rank: 2 }));
        } catch {}
      }
      out.candidates = [...touch, ...manifest, ...icons]
        .filter((c) => c.href)
        .sort((a, b) => (Math.min(b.size, 256) - Math.min(a.size, 256)) || (b.rank - a.rank));
    } catch {}
    out.candidates.push(
      { href: origin + "/apple-touch-icon.png", size: 180, rank: 0 },
      { href: origin + "/favicon.ico", size: 32, rank: 0 },
    );
    return out;
  }

  async function loadImage(href) {
    const r = await fetch(href, { credentials: "omit", signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(r.status);
    const blob = await r.blob();
    if (!/^image\//.test(blob.type) && !/\.(ico|png|svg|jpe?g|webp)(\?|$)/i.test(href)) throw new Error("not image");
    const src = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      return img;
    } finally {
      setTimeout(() => URL.revokeObjectURL(src), 1000);
    }
  }

  // Draw an icon into an iOS tile. Big opaque icons go edge to edge; small or transparent
  // ones sit on a soft tile so every icon has the same shape.
  function tile(img) {
    const c = document.createElement("canvas");
    c.width = c.height = TILE;
    const ctx = c.getContext("2d");
    const w = img.naturalWidth || img.width || 64, h = img.naturalHeight || img.height || 64;

    const probe = document.createElement("canvas");
    probe.width = probe.height = 32;
    const pctx = probe.getContext("2d", { willReadFrequently: true });
    pctx.drawImage(img, 0, 0, 32, 32);
    const px = pctx.getImageData(0, 0, 32, 32).data;
    const at = (x, y) => px[(y * 32 + x) * 4 + 3];
    const opaqueCorners = [at(2, 2), at(29, 2), at(2, 29), at(29, 29)].every((a) => a > 240);

    if (Math.min(w, h) >= 96 && opaqueCorners) {
      ctx.drawImage(img, 0, 0, TILE, TILE);
    } else {
      // Tint the tile with the icon's own colour, very lightly.
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
      n = n || 1;
      const mix = (v) => Math.round(255 - (255 - v / n) * 0.10);
      const grad = ctx.createLinearGradient(0, 0, 0, TILE);
      grad.addColorStop(0, "#fff");
      grad.addColorStop(1, `rgb(${mix(r)},${mix(g)},${mix(b)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, TILE, TILE);
      const s = TILE * (opaqueCorners ? 0.62 : 0.6);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, (TILE - s) / 2, (TILE - s) / 2, s, s);
    }
    return c.toDataURL("image/png");
  }

  // Coloured letter tile, used until (or instead of) a real icon.
  function letterTile(name, url) {
    let hsh = 0;
    for (const ch of new URL(url).hostname) hsh = (hsh * 31 + ch.charCodeAt(0)) >>> 0;
    const hue = hsh % 360;
    const c = document.createElement("canvas");
    c.width = c.height = TILE;
    const ctx = c.getContext("2d");
    const g = ctx.createLinearGradient(0, 0, TILE, TILE);
    g.addColorStop(0, `hsl(${hue} 80% 62%)`);
    g.addColorStop(1, `hsl(${(hue + 40) % 360} 75% 48%)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TILE, TILE);
    ctx.fillStyle = "#fff";
    ctx.font = `600 ${TILE * 0.46}px -apple-system, "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText((name || "?").trim().charAt(0).toUpperCase(), TILE / 2, TILE / 2 + TILE * 0.03);
    return c.toDataURL("image/png");
  }

  // Settings, Downloads and Favorites/Bookmarks open the browser's own pages (Edge or Chrome).
  const IS_EDGE = /\bEdg\//.test(navigator.userAgent);
  const PAGES = IS_EDGE
    ? { settings: "edge://settings", downloads: "edge://downloads", favorites: "edge://favorites" }
    : { settings: "chrome://settings", downloads: "chrome://downloads", favorites: "chrome://bookmarks" };
  const realUrl = (url) => url.replace(/^browser:\/\/(\w+)/, (m, k) => PAGES[k] || m);

  // Built-in browser pages get drawn icons in the iOS system-app style (filled art, rich
  // gradients, soft top light). Drawn fresh on each load, so they always match this code.
  const SYSTEM = {
    "browser://settings": { name: "Settings", draw: drawSettings },
    "browser://downloads": { name: "Downloads", draw: drawDownloads },
    "browser://favorites": { name: IS_EDGE ? "Favorites" : "Bookmarks", draw: drawFavorites },
  };

  function bg(ctx, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, TILE);
    stops.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TILE, TILE);
  }
  function sheen(ctx) {
    const g = ctx.createLinearGradient(0, 0, 0, TILE);
    g.addColorStop(0, "rgb(255 255 255 / .28)");
    g.addColorStop(0.5, "rgb(255 255 255 / 0)");
    g.addColorStop(1, "rgb(0 0 0 / .10)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TILE, TILE);
  }
  function gearPath(ctx, cx, cy, rOut, rIn, teeth, hole) {
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a = i * step - Math.PI / 2;
      const pts = [[a - step * 0.30, rIn], [a - step * 0.17, rOut], [a + step * 0.17, rOut], [a + step * 0.30, rIn]];
      pts.forEach(([ang, r], j) => {
        const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r;
        if (i === 0 && j === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.arc(cx, cy, rIn, a + step * 0.30, a + step * 0.70);
    }
    ctx.closePath();
    if (hole) { ctx.moveTo(cx + hole, cy); ctx.arc(cx, cy, hole, 0, Math.PI * 2, true); }
  }

  function drawSettings(ctx) {
    const c = TILE / 2;
    bg(ctx, [[0, "#e4e6ea"], [1, "#8a9099"]]);
    // outer gear
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / .35)"; ctx.shadowBlur = 8; ctx.shadowOffsetY = 3;
    gearPath(ctx, c, c, TILE * 0.40, TILE * 0.335, 36, TILE * 0.255);
    const g1 = ctx.createLinearGradient(0, TILE * 0.1, 0, TILE * 0.9);
    g1.addColorStop(0, "#5b616a"); g1.addColorStop(1, "#2b2f35");
    ctx.fillStyle = g1; ctx.fill("evenodd");
    ctx.restore();
    // inner ring
    ctx.beginPath(); ctx.arc(c, c, TILE * 0.255, 0, Math.PI * 2);
    const g2 = ctx.createRadialGradient(c, c * 0.8, TILE * 0.05, c, c, TILE * 0.26);
    g2.addColorStop(0, "#f2f3f5"); g2.addColorStop(1, "#a9aeb6");
    ctx.fillStyle = g2; ctx.fill();
    // inner gear
    ctx.save();
    ctx.shadowColor = "rgb(0 0 0 / .3)"; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
    gearPath(ctx, c, c, TILE * 0.215, TILE * 0.17, 12, TILE * 0.07);
    const g3 = ctx.createLinearGradient(0, TILE * 0.3, 0, TILE * 0.7);
    g3.addColorStop(0, "#6b717a"); g3.addColorStop(1, "#33373d");
    ctx.fillStyle = g3; ctx.fill("evenodd");
    ctx.restore();
    // spokes
    ctx.strokeStyle = "#4a4f57"; ctx.lineWidth = TILE * 0.022; ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      const a = i * (Math.PI * 2 / 3) - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * TILE * 0.075, c + Math.sin(a) * TILE * 0.075);
      ctx.lineTo(c + Math.cos(a) * TILE * 0.16, c + Math.sin(a) * TILE * 0.16);
      ctx.stroke();
    }
    sheen(ctx);
  }

  function drawDownloads(ctx) {
    const c = TILE / 2;
    bg(ctx, [[0, "#62c4ff"], [1, "#0b62e8"]]);
    ctx.save();
    ctx.shadowColor = "rgb(0 30 90 / .35)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    // white disc
    ctx.beginPath(); ctx.arc(c, c, TILE * 0.32, 0, Math.PI * 2);
    const g = ctx.createLinearGradient(0, TILE * 0.18, 0, TILE * 0.82);
    g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#dbe9ff");
    ctx.fillStyle = g; ctx.fill();
    ctx.restore();
    // bold arrow
    const w = TILE * 0.075, top = TILE * 0.30, tip = TILE * 0.64, head = TILE * 0.15;
    ctx.beginPath();
    ctx.moveTo(c - w / 2, top); ctx.lineTo(c + w / 2, top);
    ctx.lineTo(c + w / 2, tip - head * 0.55);
    ctx.lineTo(c + head, tip - head * 0.55);
    ctx.lineTo(c, tip + TILE * 0.02);
    ctx.lineTo(c - head, tip - head * 0.55);
    ctx.lineTo(c - w / 2, tip - head * 0.55);
    ctx.closePath();
    const ga = ctx.createLinearGradient(0, top, 0, tip);
    ga.addColorStop(0, "#2b8cff"); ga.addColorStop(1, "#0a5fe0");
    ctx.fillStyle = ga; ctx.fill();
    // tray line
    ctx.strokeStyle = "#0a5fe0"; ctx.lineWidth = TILE * 0.05; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(c - TILE * 0.14, TILE * 0.715); ctx.lineTo(c + TILE * 0.14, TILE * 0.715); ctx.stroke();
    sheen(ctx);
  }

  function drawFavorites(ctx) {
    const c = TILE / 2;
    bg(ctx, [[0, "#ffe066"], [1, "#ff9500"]]);
    ctx.save();
    ctx.shadowColor = "rgb(150 70 0 / .4)"; ctx.shadowBlur = 10; ctx.shadowOffsetY = 4;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? TILE * 0.15 : TILE * 0.34;
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const x = c + Math.cos(a) * r, y = c + TILE * 0.02 + Math.sin(a) * r;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    ctx.lineJoin = "round"; ctx.lineWidth = TILE * 0.05; ctx.strokeStyle = "#fff";
    const g = ctx.createLinearGradient(0, TILE * 0.15, 0, TILE * 0.85);
    g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#fff1cc");
    ctx.fillStyle = g; ctx.stroke(); ctx.fill();
    ctx.restore();
    sheen(ctx);
  }

  async function systemTile(url) {
    const c = document.createElement("canvas");
    c.width = c.height = TILE;
    const k = SYSTEM[url];
    if (k.image) {
      // A picture you supplied wins over the drawn icon.
      try {
        const img = new Image();
        img.src = chrome.runtime.getURL(k.image);
        await img.decode();
        const ctx = c.getContext("2d");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, TILE, TILE);
        return c.toDataURL("image/png");
      } catch {}
    }
    k.draw(c.getContext("2d"));
    return c.toDataURL("image/png");
  }

  async function findIcon(url) {
    if (SYSTEM[url]) return { icon: await systemTile(url), name: SYSTEM[url].name };
    const info = await discover(url);
    let best = null;
    for (const cand of info.candidates.slice(0, 8)) {
      try {
        const img = await loadImage(cand.href);
        const size = Math.min(img.naturalWidth, img.naturalHeight);
        if (size < 16) continue;
        if (!best || size > best.size) best = { img, size };
        if (size >= 96) break;
      } catch {}
    }
    if (!best || best.size < 32) {
      const fav = await edgeFavicon(url);
      if (fav) best = { img: fav, size: 64 };
    }
    return { icon: best ? tile(best.img) : null, name: info.name };
  }

  // Edge keeps favicons for sites in your history. Use them when the site itself won't
  // hand one over (sign-in walls, heavy redirects), but skip Edge's generic globe.
  const favSrc = (url) => {
    const u = new URL(chrome.runtime.getURL("/_favicon/"));
    u.searchParams.set("pageUrl", url);
    u.searchParams.set("size", "64");
    return u.href;
  };
  const sig = (img) => {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.drawImage(img, 0, 0, 16, 16);
    return Array.from(x.getImageData(0, 0, 16, 16).data, (v) => v >> 4).join("");
  };
  let globe = null;
  async function edgeFavicon(url) {
    try {
      const load = async (u) => { const i = new Image(); i.src = favSrc(u); await i.decode(); return i; };
      if (globe === null) globe = sig(await load("https://no-such-site.invalid/"));
      const img = await load(url);
      return sig(img) === globe ? null : img;
    } catch { return null; }
  }

  /* ---------- Glassy white tiles ---------- */
  // Icons that sit on a white tile get their white turned see-through ("colour to alpha"),
  // so a frosted white glass layer behind them shows instead: still white, but glassy.
  const glassCache = new Map();
  function glassify(src) {
    if (glassCache.has(src)) return glassCache.get(src);
    const job = (async () => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = c.height = TILE;
      const ctx = c.getContext("2d", { willReadFrequently: true });
      ctx.drawImage(img, 0, 0, TILE, TILE);
      const im = ctx.getImageData(0, 0, TILE, TILE);
      const d = im.data;
      const px = (x, y) => (y * TILE + x) * 4;
      const whiteAt = (x, y) => { const i = px(x, y); return d[i] > 232 && d[i + 1] > 232 && d[i + 2] > 232 && d[i + 3] > 240; };
      const m = 6, e = TILE - 1 - m;
      if (![whiteAt(m, m), whiteAt(e, m), whiteAt(m, e), whiteAt(e, e)].every(Boolean)) return null;
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const a = Math.max(255 - r, 255 - g, 255 - b) / 255; // distance from white
        if (a <= 0.02) { d[i + 3] = 0; continue; }
        d[i] = Math.round(255 - (255 - r) / a);
        d[i + 1] = Math.round(255 - (255 - g) / a);
        d[i + 2] = Math.round(255 - (255 - b) / a);
        d[i + 3] = Math.round(d[i + 3] * Math.min(1, a * 1.15));
      }
      ctx.putImageData(im, 0, 0);
      return c.toDataURL("image/png");
    })().catch(() => null);
    glassCache.set(src, job);
    return job;
  }

  /* ---------- Springboard ---------- */

  let apps = [];
  let editing = false;
  let page = 0;
  const board = $("#board");
  const pagesEl = $("#pages");
  const dots = $("#dots");

  const save = () => store.set(apps);

  const dockEl = $("#dock");
  const MAX_DOCK = 12;

  // Fill the right-hand area with as many icon cells as fit, like an iPad home screen.
  function layout() {
    const r = board.getBoundingClientRect();
    const cw = r.width >= 900 ? 124 : 112, ch = 122;
    const cols = Math.max(3, Math.min(7, Math.floor(r.width / cw)));
    const rows = Math.max(2, Math.min(6, Math.floor((innerHeight - r.top - 170) / ch)));
    return { cols, rows, per: cols * rows, cw, ch };
  }

  function iconEl(app, index) {
    const a = document.createElement("a");
    a.className = "icon";
    a.href = /^browser:/.test(app.url) ? "#" : app.url;
    a.dataset.index = index;
    a.draggable = false;
    a.title = app.url;
    a.innerHTML = `<span class="art"><img alt=""><button class="del" type="button" aria-label="Remove ${app.name}">−</button></span><span class="label"></span>`;
    $("img", a).src = app.icon || letterTile(app.name, app.url);
    if (app.icon) glassify(app.icon).then((clear) => {
      if (!clear) return;
      $("img", a).src = clear;
      $(".art", a).classList.add("glassy");
    });
    $(".label", a).textContent = app.name;
    a.style.setProperty("--d", `${(index % 7) * -0.09}s`);
    a.addEventListener("click", (e) => {
      if (!editing && /^browser:/.test(app.url)) { e.preventDefault(); chrome.tabs.update({ url: realUrl(app.url) }); return; }
      if (!editing) return;
      e.preventDefault();
      if (index < 0) return; // a recent site, not a saved app
      if (e.target.closest(".del")) remove(app.id);
      else openSheet(app);
    });
    a.addEventListener("contextmenu", (e) => { e.preventDefault(); setEditing(true); });
    // Drag to reorder while editing.
    a.addEventListener("dragstart", (e) => { e.dataTransfer.setData("text/x-app", app.id); a.classList.add("dragging"); });
    a.addEventListener("dragend", () => a.classList.remove("dragging"));
    a.addEventListener("dragover", (e) => { if (editing) { e.preventDefault(); e.stopPropagation(); a.classList.add("over"); } });
    a.addEventListener("dragleave", () => a.classList.remove("over"));
    a.addEventListener("drop", (e) => {
      e.preventDefault();
      e.stopPropagation();
      a.classList.remove("over");
      moveApp(e.dataTransfer.getData("text/x-app"), app.id, !!app.dock);
    });
    return a;
  }

  function addEl() {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "icon add";
    b.innerHTML = `<span class="art"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></span><span class="label">Add</span>`;
    b.addEventListener("click", () => openSheet(null));
    return b;
  }

  // Move an app before another one (or to the end), into the grid or the Dock.
  function moveApp(fromId, beforeId, toDock) {
    const from = apps.findIndex((x) => x.id === fromId);
    if (from < 0 || fromId === beforeId) return;
    if (toDock && !apps[from].dock && apps.filter((x) => x.dock).length >= MAX_DOCK) return;
    const [moved] = apps.splice(from, 1);
    moved.dock = toDock;
    const to = beforeId ? apps.findIndex((x) => x.id === beforeId) : -1;
    if (to < 0) apps.push(moved); else apps.splice(to, 0, moved);
    save();
    render();
  }

  dockEl.addEventListener("dragover", (e) => { if (editing) e.preventDefault(); });
  dockEl.addEventListener("drop", (e) => { e.preventDefault(); moveApp(e.dataTransfer.getData("text/x-app"), null, true); });
  board.addEventListener("dragover", (e) => { if (editing) e.preventDefault(); });
  board.addEventListener("drop", (e) => { e.preventDefault(); moveApp(e.dataTransfer.getData("text/x-app"), null, false); });

  // Dock: apps kept in the Dock, then a divider and sites you visit often that aren't saved yet.
  let recents = [];
  function renderDock() {
    const pinned = apps.filter((a) => a.dock);
    const els = pinned.map((a) => iconEl(a, apps.indexOf(a)));
    const saved = new Set(apps.map((a) => { try { return new URL(a.url).hostname; } catch { return ""; } }));
    const extra = recents.filter((r) => !saved.has(new URL(r.url).hostname)).slice(0, 5);
    if (els.length && extra.length) {
      const sep = document.createElement("span");
      sep.className = "sep";
      els.push(sep);
    }
    extra.forEach((r) => {
      const el = iconEl(r, -1);
      el.classList.add("recent");
      el.querySelector(".del").remove();
      els.push(el);
    });
    els.forEach((el) => { if (el.tagName === "A") el.draggable = editing && !el.classList.contains("recent"); });
    dockEl.replaceChildren(...els);
    dockEl.hidden = !els.length && !editing;
  }

  const recentCache = {};
  if (chrome.topSites) chrome.topSites.get(async (list) => {
    const icons = (await new Promise((r) => chrome.storage.local.get("recentIcons", (o) => r(o.recentIcons || {}))));
    recents = (list || []).filter((t) => /^https?:/.test(t.url)).slice(0, 8).map((t) => {
      const host = new URL(t.url).hostname;
      return { id: "r-" + host, name: (t.title || host).split(/[|\-–—:]/)[0].trim().slice(0, 18) || host, url: t.url, icon: icons[host] || null, host };
    });
    renderDock();
    for (const r of recents) {
      if (r.icon || recentCache[r.host]) continue;
      recentCache[r.host] = true;
      const { icon } = await findIcon(r.url).catch(() => ({}));
      if (icon) { r.icon = icon; icons[r.host] = icon; chrome.storage.local.set({ recentIcons: icons }); renderDock(); }
    }
  });

  function render() {
    const { cols, rows, per, cw, ch } = layout();
    board.style.setProperty("--cols", cols);
    board.style.setProperty("--rows", rows);
    board.style.setProperty("--cw", cw + "px");
    board.style.setProperty("--ch", ch + "px");
    document.body.classList.toggle("editing", editing);
    const items = apps.filter((a) => !a.dock).map((a) => iconEl(a, apps.indexOf(a)));
    items.push(addEl());
    const count = Math.max(1, Math.ceil(items.length / per));
    pagesEl.replaceChildren();
    for (let p = 0; p < count; p++) {
      const pg = document.createElement("div");
      pg.className = "page";
      items.slice(p * per, p * per + per).forEach((el) => pg.appendChild(el));
      pagesEl.appendChild(pg);
    }
    items.forEach((el) => { if (el.tagName === "A") el.draggable = editing; });
    dots.replaceChildren();
    if (count > 1) {
      for (let p = 0; p < count; p++) {
        const d = document.createElement("button");
        d.type = "button";
        d.setAttribute("aria-label", `Page ${p + 1}`);
        d.addEventListener("click", () => goTo(p));
        dots.appendChild(d);
      }
    }
    dots.hidden = count < 2;
    goTo(Math.min(page, count - 1), true);
    renderDock();
  }

  function goTo(p, instant) {
    const count = pagesEl.children.length;
    page = Math.max(0, Math.min(count - 1, p));
    pagesEl.scrollTo({ left: page * pagesEl.clientWidth, behavior: instant ? "instant" : "smooth" });
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === page));
  }

  pagesEl.addEventListener("scroll", () => {
    const p = Math.round(pagesEl.scrollLeft / Math.max(1, pagesEl.clientWidth));
    if (p !== page) { page = p; [...dots.children].forEach((d, i) => d.classList.toggle("on", i === page)); }
  }, { passive: true });

  // Mouse wheel flips pages, one notch at a time.
  let wheelLock = 0;
  board.addEventListener("wheel", (e) => {
    if (pagesEl.children.length < 2) return;
    e.preventDefault();
    const now = Date.now();
    if (now < wheelLock) return;
    const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (Math.abs(d) < 8) return;
    wheelLock = now + 450;
    goTo(page + (d > 0 ? 1 : -1));
  }, { passive: false });

  function setEditing(on) {
    editing = on;
    $("#done").hidden = !on;
    render();
  }
  $("#done").addEventListener("click", () => setEditing(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && editing && sheet.hidden) setEditing(false); });
  document.addEventListener("pointerdown", (e) => {
    if (editing && !e.target.closest(".icon, #done, .sheet, .scrim, .dock")) setEditing(false);
  });

  function remove(id) {
    apps = apps.filter((a) => a.id !== id);
    save();
    render();
  }

  /* ---------- Icon fetch queue ---------- */

  const queue = [];
  let running = 0;
  function want(app) {
    // Retry sites that had no icon twice a day (they may have been slow or offline).
    if (app.icon || queue.includes(app) || (app.tried && Date.now() - app.tried < 12 * 36e5)) return;
    queue.push(app);
    pump();
  }
  function pump() {
    while (running < 4 && queue.length) {
      const app = queue.shift();
      running++;
      findIcon(app.url)
        .then(({ icon }) => { app.tried = Date.now(); if (icon) app.icon = icon; })
        .catch(() => { app.tried = Date.now(); })
        .finally(() => { running--; save(); refreshIcon(app); pump(); });
    }
  }
  function refreshIcon(app) {
    const i = apps.indexOf(app);
    const img = document.querySelector(`.icon[data-index="${i}"]:not(.recent) img`);
    if (img && app.icon) { img.src = app.icon; img.parentElement.classList.add("pop"); }
  }

  /* ---------- Add / edit sheet ---------- */

  const sheet = $("#sheet");
  const scrim = $("#scrim");
  const fUrl = $("#f-url"), fName = $("#f-name"), fPrev = $("#f-preview"), fStatus = $("#f-status");
  let current = null, pending = null, nameTouched = false, lookupTimer = 0, lookupSeq = 0;

  function openSheet(app) {
    current = app;
    pending = app ? { icon: app.icon } : null;
    nameTouched = !!app;
    $("#sheet-title").textContent = app ? "Edit Link" : "Add Link";
    $("#f-save").textContent = app ? "Save" : "Add";
    $("#f-remove").hidden = !app;
    fUrl.value = app ? app.url : "";
    fName.value = app ? app.name : "";
    $("#f-dock").checked = !!(app && app.dock);
    fPrev.src = app ? app.icon || letterTile(app.name, app.url) : "";
    fPrev.parentElement.classList.toggle("empty", !app);
    fStatus.textContent = "";
    scrim.hidden = sheet.hidden = false;
    requestAnimationFrame(() => { sheet.classList.add("in"); scrim.classList.add("in"); fUrl.focus(); fUrl.select(); });
  }
  function closeSheet() {
    sheet.classList.remove("in");
    scrim.classList.remove("in");
    setTimeout(() => { sheet.hidden = scrim.hidden = true; }, 220);
  }

  async function lookup(force) {
    const url = normalizeUrl(fUrl.value);
    if (!url) { fStatus.textContent = ""; return; }
    const seq = ++lookupSeq;
    fStatus.textContent = "Finding icon…";
    fPrev.parentElement.classList.add("loading");
    const res = await findIcon(url).catch(() => ({}));
    if (seq !== lookupSeq) return;
    fPrev.parentElement.classList.remove("loading", "empty");
    const name = nameTouched ? fName.value : (res.name && res.name.length <= 24 ? res.name : nameFromHost(url));
    if (!nameTouched) fName.value = name;
    pending = { url, icon: res.icon || null };
    fPrev.src = res.icon || letterTile(name || nameFromHost(url), url);
    fStatus.textContent = res.icon ? "Icon found" : "No icon found, using a letter tile";
    
  }

  fUrl.addEventListener("input", () => { clearTimeout(lookupTimer); lookupTimer = setTimeout(lookup, 650); });
  fName.addEventListener("input", () => { nameTouched = true; });
  $("#f-refresh").addEventListener("click", () => lookup(true));
  $("#f-cancel").addEventListener("click", closeSheet);
  scrim.addEventListener("click", closeSheet);
  sheet.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeSheet(); } });
  $("#f-remove").addEventListener("click", () => { if (current) remove(current.id); closeSheet(); });

  $("#sheet-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const url = normalizeUrl(fUrl.value);
    if (!url) { fStatus.textContent = "Enter a website address"; fUrl.focus(); return; }
    if (!pending || pending.url !== url) {
      if (!current || current.url !== url) await lookup();
    }
    const name = fName.value.trim() || nameFromHost(url);
    let dock = $("#f-dock").checked;
    if (dock && !(current && current.dock) && apps.filter((x) => x.dock).length >= MAX_DOCK) dock = false;
    const icon = pending && pending.url === url ? pending.icon : current?.icon || null;
    if (current) Object.assign(current, { url, name, icon, dock, tried: icon ? 0 : Date.now() });
    else apps.push({ id: uid(), name, url, icon, dock, tried: icon ? 0 : Date.now() });
    save();
    closeSheet();
    render();
    if (!current) goTo(pagesEl.children.length - 1);
  });

  /* ---------- Start ---------- */

  store.get().then(async (saved) => {
    apps = Array.isArray(saved) ? saved : SEED.map(([name, url]) => ({ id: uid(), name, url, icon: null }));
    for (const a of apps) if (SYSTEM[a.url]) a.icon = await systemTile(a.url);
    chrome.storage.local.get("dockSeeded", ({ dockSeeded }) => {
      if (dockSeeded) return;
      chrome.storage.local.set({ dockSeeded: true });
      if (apps.some((a) => a.dock)) return; // you've already set up your Dock
      const pick = ["Google", "YouTube", "Gmail", "Drive", "Maps", "Translate"];
      pick.forEach((n) => { const a = apps.find((x) => x.name === n); if (a) a.dock = true; });
      save();
      render();
    });
    chrome.storage.local.get("systemApps", async ({ systemApps }) => {
      if (systemApps) return;
      for (const url of Object.keys(SYSTEM)) {
        if (!apps.some((a) => a.url === url)) apps.push({ id: uid(), name: SYSTEM[url].name, url, icon: await systemTile(url) });
      }
      chrome.storage.local.set({ systemApps: true });
      save();
      render();
    });
    if (!Array.isArray(saved)) save();
    render();
    apps.forEach(want);
  });
  LiquidLens.apply(sheet, { blur: 10, band: 28, saturate: 1.9 });
  LiquidLens.apply(dots, { blur: 2, band: 10 });
  LiquidLens.apply($("#done"), { blur: 2, band: 14 });


  let rt = 0;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(render, 120); });
})();
