// Runs before first paint so the page never flashes the wrong appearance.
(() => {
  const pref = localStorage.getItem("lg-scheme") || "auto";
  const dark = pref === "dark" || (pref === "auto" && matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.scheme = dark ? "dark" : "light";
  document.documentElement.dataset.pref = pref;
})();
