// Glass right-click menu.
// Replaces Edge's menu on web pages with a macOS-style glass menu.
// Shift + right-click (or a page that draws its own menu) gets the browser's normal menu.
(() => {
  if (window.__liquidGlassMenu) return;
  window.__liquidGlassMenu = true;

  const isExtPage = location.protocol === "chrome-extension:";
  let scheme = "auto";
  try {
    chrome.storage.local.get("scheme", (r) => { scheme = (r && r.scheme) || "auto"; });
    chrome.storage.onChanged.addListener((c) => { if (c.scheme) scheme = c.scheme.newValue || "auto"; });
  } catch {}
  const isDark = () => scheme === "dark" || (scheme === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);

  const send = (m) => new Promise((res) => {
    try { chrome.runtime.sendMessage(m, (r) => { void chrome.runtime.lastError; res(r); }); }
    catch { res(null); }
  });

  const P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    back: P('<path d="M15 5l-7 7 7 7"/>'),
    fwd: P('<path d="M9 5l7 7-7 7"/>'),
    reload: P('<path d="M20 12a8 8 0 1 1-2.34-5.66"/><path d="M20 4v5h-5"/>'),
    tab: P('<rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9h18M12 12v5M9.5 14.5h5"/>'),
    win: P('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 8.5h18"/>'),
    link: P('<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>'),
    img: P('<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M21 16l-5-5-9 9"/>'),
    save: P('<path d="M12 4v11M7.5 10.5L12 15l4.5-4.5"/><path d="M5 19h14"/>'),
    copy: P('<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/>'),
    cut: P('<circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8 16.5L18 4M16 16.5L6 4"/>'),
    paste: P('<rect x="5" y="5" width="14" height="16" rx="2.5"/><path d="M9 5V3.5h6V5"/><path d="M9 11h6M9 15h4"/>'),
    search: P('<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>'),
    print: P('<path d="M7 9V4h10v5"/><rect x="3" y="9" width="18" height="8" rx="2.5"/><path d="M7 14h10v6H7z"/>'),
    code: P('<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5"/>'),
    all: P('<rect x="4" y="4" width="16" height="16" rx="3" stroke-dasharray="3 2.4"/>'),
    undo: P('<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9.5a5 5 0 0 1 0 10H12"/>'),
    redo: P('<path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5H9.5a5 5 0 0 0 0 10H12"/>'),
  };

  const CSS = `
  :host { all: initial; }
  .menu {
    --ink: rgb(20 20 24); --ink-3: rgb(20 20 24 / .42);
    --glass: rgb(255 255 255 / .58); --edge: rgb(0 0 0 / .10); --sep: rgb(0 0 0 / .09);
    --rim: rgb(255 255 255 / .95); --rim-low: rgb(255 255 255 / .28);
    --spec-top: rgb(255 255 255 / .75); --spec-bot: rgb(255 255 255 / .25);
    --inner-shade: rgb(0 0 0 / .05); --inner-light: rgb(255 255 255 / .22);
    --accent: rgb(10 132 255);
    position: relative; box-sizing: border-box;
    min-width: 248px; max-width: 360px; padding: 6px;
    border-radius: 18px; background: var(--glass); color: var(--ink);
    font: 13px/1.25 -apple-system, "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
    -webkit-font-smoothing: antialiased; user-select: none; cursor: default;
    box-shadow:
      inset 0 0 0 .5px var(--edge),
      inset 0 1.5px 1px var(--spec-top),
      inset 0 -1px 1px var(--spec-bot),
      inset 2px 7px 24px var(--inner-shade),
      inset -2px -7px 24px var(--inner-light),
      0 14px 40px rgb(0 0 0 / .20),
      0 2px 6px rgb(0 0 0 / .08);
  }
  .menu.dark {
    --ink: rgb(245 245 247); --ink-3: rgb(245 245 247 / .40);
    --glass: rgb(36 36 42 / .58); --edge: rgb(255 255 255 / .12); --sep: rgb(255 255 255 / .10);
    --rim: rgb(255 255 255 / .55); --rim-low: rgb(255 255 255 / .10);
    --spec-top: rgb(255 255 255 / .22); --spec-bot: rgb(255 255 255 / .06);
    --inner-shade: rgb(0 0 0 / .18); --inner-light: rgb(255 255 255 / .05);
  }
  /* Lit rim: brightest top-left and bottom-right, as on a curved glass edge. */
  .menu::before {
    content: ""; position: absolute; inset: 0; border-radius: inherit; padding: 1px; pointer-events: none;
    background: conic-gradient(from 315deg, var(--rim), var(--rim-low) 50deg, transparent 100deg,
      var(--rim-low) 140deg, var(--rim) 180deg, var(--rim-low) 230deg, transparent 280deg, var(--rim-low) 320deg, var(--rim));
    -webkit-mask: linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0);
    -webkit-mask-composite: xor; mask-composite: exclude;
  }
  .item {
    position: relative; display: flex; align-items: center; gap: 10px;
    height: 30px; padding: 0 10px; border-radius: 11px; white-space: nowrap;
    transition: background-color 90ms ease;
  }
  .ic { width: 16px; height: 16px; flex: none; opacity: .78; display: grid; place-items: center; }
  .ic svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
  .lb { flex: 1; overflow: hidden; text-overflow: ellipsis; }
  .kb { margin-left: 22px; color: var(--ink-3); font-size: 12px; letter-spacing: .01em; }
  .item.on { background: var(--accent); color: #fff; box-shadow: inset 0 1px 0 rgb(255 255 255 / .25); }
  .item.on .kb { color: rgb(255 255 255 / .78); }
  .item.on .ic { opacity: 1; }
  .item[aria-disabled="true"] { color: var(--ink-3); }
  .item[aria-disabled="true"] .ic { opacity: .45; }
  .sep { height: 1px; margin: 5px 12px; background: var(--sep); }
  .hint { padding: 5px 12px 3px; font-size: 11px; color: var(--ink-3); }
  `;

  const TEXT_INPUTS = /^(text|search|url|email|tel|password|number|)$/i;
  function editableOf(t) {
    const el = t.closest?.("input, textarea, [contenteditable]");
    if (!el) return null;
    if (el.tagName === "INPUT" && !TEXT_INPUTS.test(el.type)) return null;
    if (el.disabled) return null;
    if (el.hasAttribute("contenteditable") && !el.isContentEditable) return null;
    return el;
  }
  function selectedText(ed) {
    if (ed && "selectionStart" in ed && ed.selectionStart != null) {
      try { return ed.value.slice(ed.selectionStart, ed.selectionEnd); } catch {}
    }
    return String(getSelection() || "");
  }
  const trunc = (s, n = 26) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);
  const exec = (cmd) => { try { document.execCommand(cmd); } catch {} };

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return; } catch {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.documentElement.appendChild(ta);
    ta.select();
    exec("copy");
    ta.remove();
  }

  async function paste() {
    if (document.execCommand("paste")) return;
    try {
      const t = await navigator.clipboard.readText();
      document.execCommand("insertText", false, t);
    } catch {}
  }

  async function copyImage(src) {
    try {
      const r = await send({ t: "image", url: src });
      if (!r || r.error) throw new Error(r && r.error);
      const bin = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
      let blob = new Blob([bin], { type: r.type || "image/png" });
      if (blob.type !== "image/png") {
        const bmp = await createImageBitmap(blob);
        const c = new OffscreenCanvas(bmp.width, bmp.height);
        c.getContext("2d").drawImage(bmp, 0, 0);
        blob = await c.convertToBlob({ type: "image/png" });
      }
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    } catch {
      copyText(src);
    }
  }

  function groupsFor(target) {
    const ed = editableOf(target);
    const sel = selectedText(ed).trim();
    const link = target.closest?.("a[href]");
    const href = link && link.href && !/^javascript:/i.test(link.href) ? link.href : "";
    const imgEl = target.closest?.("img");
    const src = imgEl ? imgEl.currentSrc || imgEl.src : "";
    const g = [];

    if (href) g.push([
      { l: "Open Link in New Tab", i: "tab", a: () => send({ t: "tab", url: href }) },
      { l: "Open Link in New Window", i: "win", a: () => send({ t: "win", url: href }) },
      { l: "Copy Link", i: "link", a: () => copyText(href) },
    ]);
    if (src) g.push([
      { l: "Open Image in New Tab", i: "img", a: () => send({ t: "tab", url: src, active: true }) },
      { l: "Save Image As…", i: "save", a: () => send({ t: "dl", url: src }) },
      { l: "Copy Image", i: "copy", a: () => copyImage(src) },
      { l: "Copy Image Address", i: "link", a: () => copyText(src) },
    ]);
    if (ed) {
      g.push([
        { l: "Undo", i: "undo", k: "Ctrl+Z", a: () => exec("undo") },
        { l: "Redo", i: "redo", k: "Ctrl+Y", a: () => exec("redo") },
      ]);
      g.push([
        { l: "Cut", i: "cut", k: "Ctrl+X", a: () => exec("cut"), d: !sel },
        { l: "Copy", i: "copy", k: "Ctrl+C", a: () => exec("copy"), d: !sel },
        { l: "Paste", i: "paste", k: "Ctrl+V", a: paste },
        { l: "Select All", i: "all", k: "Ctrl+A", a: () => exec("selectAll") },
      ]);
    } else if (sel) {
      g.push([
        { l: "Copy", i: "copy", k: "Ctrl+C", a: () => exec("copy") },
        { l: `Search the Web for “${trunc(sel)}”`, i: "search", a: () => send({ t: "search", text: sel }) },
      ]);
    }
    if (!href && !src && !ed && !sel) {
      g.push([
        { l: "Back", i: "back", k: "Alt+←", a: () => history.back(), d: history.length <= 1 },
        { l: "Forward", i: "fwd", k: "Alt+→", a: () => history.forward() },
        { l: "Reload", i: "reload", k: "Ctrl+R", a: () => location.reload() },
      ]);
      g.push([
        { l: "Select All", i: "all", k: "Ctrl+A", a: () => exec("selectAll") },
        { l: "Print…", i: "print", k: "Ctrl+P", a: () => window.print() },
        ...(isExtPage ? [] : [{ l: "View Page Source", i: "code", k: "Ctrl+U", a: () => send({ t: "tab", url: "view-source:" + location.href, active: true }) }]),
      ]);
    }
    return g;
  }

  let host = null, lens = null, items = [], active = -1;

  function close(instant) {
    if (!host) return;
    const h = host, l = lens;
    host = null; lens = null; items = []; active = -1;
    removeEventListener("keydown", onKey, true);
    if (instant) { l?.destroy(); h.remove(); return; }
    h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: "ease-out" })
      .finished.finally(() => { l?.destroy(); h.remove(); });
  }

  function highlight(i) {
    items.forEach((el, j) => el.classList.toggle("on", j === i));
    active = i;
  }

  function run(i) {
    const it = items[i];
    if (!it || it.getAttribute("aria-disabled") === "true") return;
    const fn = it._action;
    close(false);
    fn();
  }

  function onKey(e) {
    if (!host) return;
    const enabled = items.map((el, i) => (el.getAttribute("aria-disabled") === "true" ? -1 : i)).filter((i) => i >= 0);
    if (e.key === "Escape") { close(false); }
    else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const pos = enabled.indexOf(active);
      const next = e.key === "ArrowDown"
        ? enabled[(pos + 1) % enabled.length]
        : enabled[(pos - 1 + enabled.length) % enabled.length];
      highlight(next ?? enabled[0]);
    } else if (e.key === "Enter") { if (active >= 0) run(active); }
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  function open(x, y, groups) {
    close(true);
    host = document.createElement("liquid-glass-menu");
    const hs = host.style;
    const imp = (k, v) => hs.setProperty(k, v, "important");
    imp("all", "initial");
    imp("position", "fixed");
    imp("z-index", "2147483647");
    imp("left", "0px");
    imp("top", "0px");
    imp("display", "block");
    imp("border-radius", "18px");
    imp("visibility", "hidden");

    const root = host.attachShadow({ mode: "closed" });
    const menu = document.createElement("div");
    menu.className = "menu" + (isDark() ? " dark" : "");
    menu.setAttribute("role", "menu");
    const style = document.createElement("style");
    style.textContent = CSS;
    root.append(style, menu);

    groups.forEach((group, gi) => {
      if (gi) menu.insertAdjacentHTML("beforeend", '<div class="sep" role="separator"></div>');
      group.forEach((it) => {
        const el = document.createElement("div");
        el.className = "item";
        el.setAttribute("role", "menuitem");
        if (it.d) el.setAttribute("aria-disabled", "true");
        el.innerHTML = `<span class="ic">${ICON[it.i] || ""}</span><span class="lb"></span>${it.k ? `<span class="kb">${it.k}</span>` : ""}`;
        el.querySelector(".lb").textContent = it.l;
        el._action = it.a;
        const idx = items.length;
        el.addEventListener("pointerenter", () => highlight(it.d ? -1 : idx));
        el.addEventListener("pointerleave", () => highlight(-1));
        el.addEventListener("click", () => run(idx));
        items.push(el);
        menu.appendChild(el);
      });
    });
    menu.insertAdjacentHTML("beforeend", '<div class="sep"></div><div class="hint">Shift + right-click for the browser menu</div>');

    // Keep focus and text selection in the page so Copy / Cut / Paste act on them.
    root.addEventListener("mousedown", (e) => e.preventDefault());
    root.addEventListener("contextmenu", (e) => { e.preventDefault(); e.stopPropagation(); });

    (document.body || document.documentElement).appendChild(host);
    const w = host.offsetWidth, h = host.offsetHeight;
    const vw = document.documentElement.clientWidth || innerWidth, vh = innerHeight;
    let left = x + 2, top = y + 2, ox = "left", oy = "top";
    if (left + w > vw - 6) { left = Math.max(6, x - w - 2); ox = "right"; }
    if (top + h > vh - 6) { top = Math.max(6, y - h - 2); oy = "bottom"; }
    imp("left", `${left}px`);
    imp("top", `${top}px`);
    imp("transform-origin", `${ox} ${oy}`);
    imp("visibility", "visible");

    if (window.LiquidLens) lens = LiquidLens.apply(host, { blur: 9, band: 18, saturate: 1.9, brightness: 1.06, radius: 18, important: true });
    host.animate(
      [{ opacity: 0, transform: "scale(.9)" }, { opacity: 1, transform: "scale(1.012)", offset: .7 }, { opacity: 1, transform: "scale(1)" }],
      { duration: 260, easing: "cubic-bezier(.2,.9,.3,1)" }
    );
    addEventListener("keydown", onKey, true);
  }

  // Bubble phase on window: a page that draws its own menu calls preventDefault first, and we stay out of its way.
  addEventListener("contextmenu", (e) => {
    if (e.shiftKey || e.defaultPrevented || !e.isTrusted) { close(true); return; }
    const target = e.composedPath()[0];
    if (!(target instanceof Element)) return;
    if (target.closest("video, audio, embed, object, canvas")) return; // media keeps Edge's own controls
    e.preventDefault();
    open(e.clientX, e.clientY, groupsFor(target));
  });

  const dismiss = (e) => { if (host && !e.composedPath().includes(host)) close(false); };
  addEventListener("pointerdown", dismiss, true);
  addEventListener("wheel", () => close(false), { capture: true, passive: true });
  addEventListener("scroll", () => close(true), true);
  addEventListener("resize", () => close(true));
  addEventListener("blur", () => close(true));
  document.addEventListener("visibilitychange", () => close(true));
})();
