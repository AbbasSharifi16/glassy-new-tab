// Glass refraction lens.
// Technique after Glisse (github.com/0kzh/glisse, MIT) and kube.io/blog/liquid-glass-css-svg:
// a canvas-drawn displacement map bends the backdrop at the glass rim through an SVG
// feDisplacementMap, displaced once per colour channel for a slight prism split.
// Chromium (Edge) filters the live backdrop with it; elsewhere the plain frost remains.
(() => {
  if (window.LiquidLens) return;
  const NS = "http://www.w3.org/2000/svg";
  const ISOLATE = [
    "1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0",
    "0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0",
  ];
  const maps = new Map();
  const live = new Set();
  let defs = null;
  let seq = 0;
  let blocked = !CSS.supports("backdrop-filter", "url(#a)");

  // A page whose CSP forbids data: images would load an empty map, which shifts the
  // whole backdrop. Drop to frost only if that happens.
  document.addEventListener("securitypolicyviolation", (e) => {
    if (String(e.blockedURI).startsWith("data")) {
      blocked = true;
      live.forEach((l) => l.frost());
    }
  }, true);

  function root() {
    if (defs && defs.isConnected) return defs;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.cssText = "position:absolute!important;width:0!important;height:0!important;overflow:hidden!important;pointer-events:none!important";
    defs = document.createElementNS(NS, "defs");
    svg.appendChild(defs);
    (document.body || document.documentElement).appendChild(svg);
    return defs;
  }

  // R = horizontal pull, G = vertical pull, 128 = none. The pull points inward along the
  // rim normal, strongest at the edge and gone `band` px in, the way a rounded glass edge
  // bends what is behind it.
  function map(w, h, r, band) {
    const key = `${w}x${h}r${r}b${band}`;
    if (maps.has(key)) return maps.get(key);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(w, h);
    const d = img.data;
    const hx = w / 2 - r, hy = h / 2 - r;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
        const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy;
        let nx, ny, dist;
        if (qx > 0 && qy > 0) {
          const l = Math.hypot(qx, qy) || 1;
          nx = qx / l; ny = qy / l; dist = r - l;
        } else if (qx > qy) {
          nx = 1; ny = 0; dist = r - qx;
        } else {
          nx = 0; ny = 1; dist = r - qy;
        }
        nx *= px < 0 ? -1 : 1;
        ny *= py < 0 ? -1 : 1;
        let m = 0;
        if (dist >= 0 && dist < band) {
          const t = 1 - dist / band;
          m = t * t * (3 - 2 * t) * 0.6 + t * t * t * t * 0.4; // soft shoulder, sharp rim
        }
        const i = (y * w + x) * 4;
        d[i] = Math.round(128 - nx * m * 127);
        d[i + 1] = Math.round(128 - ny * m * 127);
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const url = c.toDataURL();
    if (maps.size > 48) maps.delete(maps.keys().next().value);
    maps.set(key, url);
    return url;
  }

  function graph(href, w, h, reach, dispersion) {
    const spectrum = [1 + 0.2 * dispersion, 1 + 0.1 * dispersion, 1];
    let s = `<feImage href="${href}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>`;
    spectrum.forEach((k, i) => {
      s += `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(reach * k).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="d${i}"/>`;
      s += `<feColorMatrix in="d${i}" type="matrix" values="${ISOLATE[i]}" result="c${i}"/>`;
    });
    s += `<feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/>`;
    s += `<feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1"/>`;
    return s;
  }

  /**
   * Bend the backdrop of `el` like a pane of liquid glass.
   * opts: blur (px), saturate, brightness, band (max bend width px), dispersion, radius, important
   */
  function apply(el, opts = {}) {
    const o = { blur: 3, saturate: 1.7, brightness: 1.04, band: 36, dispersion: 0.6, important: false, ...opts };
    const id = `lg-lens-${Date.now().toString(36)}-${++seq}`;
    const frostValue = `blur(${Math.max(o.blur * 3, 12)}px) saturate(${o.saturate}) brightness(${o.brightness})`;
    const prio = o.important ? "important" : "";
    let filter = null;
    let raf = 0;
    let last = "";

    const set = (v) => {
      el.style.setProperty("backdrop-filter", v, prio);
      el.style.setProperty("-webkit-backdrop-filter", v, prio);
    };

    const handle = {
      frost() {
        set(frostValue);
        filter?.remove();
        filter = null;
      },
      update() {
        if (blocked) return handle.frost();
        const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
        if (!w || !h) return;
        const cs = getComputedStyle(el);
        const r = Math.min(o.radius ?? (parseFloat(cs.borderTopLeftRadius) || 0), w / 2, h / 2);
        const band = Math.round(Math.min(0.3 * Math.min(w, h), o.band));
        const sig = `${w}|${h}|${r}|${band}`;
        if (sig === last && filter?.isConnected) return;
        last = sig;
        if (!filter || !filter.isConnected) {
          filter = document.createElementNS(NS, "filter");
          filter.id = id;
          filter.setAttribute("x", "0");
          filter.setAttribute("y", "0");
          filter.setAttribute("filterUnits", "userSpaceOnUse");
          filter.setAttribute("primitiveUnits", "userSpaceOnUse");
          filter.setAttribute("color-interpolation-filters", "sRGB");
          root().appendChild(filter);
        }
        filter.setAttribute("width", w);
        filter.setAttribute("height", h);
        filter.innerHTML = graph(map(w, h, Math.round(r), band), w, h, band * 2, o.dispersion);
        set(`blur(${o.blur}px) url(#${id}) saturate(${o.saturate}) brightness(${o.brightness})`);
      },
      destroy() {
        ro.disconnect();
        cancelAnimationFrame(raf);
        filter?.remove();
        live.delete(handle);
      },
    };

    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(handle.update);
    });
    set(frostValue);
    ro.observe(el);
    live.add(handle);
    return handle;
  }

  // Soft light that follows the pointer across interactive glass (Glisse's ::after glow).
  function track(el) {
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty("--lg-x", `${e.clientX - r.left}px`);
      el.style.setProperty("--lg-y", `${e.clientY - r.top}px`);
    });
  }

  window.LiquidLens = { apply, track };
})();
