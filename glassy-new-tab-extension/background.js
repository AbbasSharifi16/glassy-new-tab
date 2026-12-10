chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install") chrome.storage.local.set({ installedAt: Date.now() });
});

// Runs the right-click menu actions a page script is not allowed to do itself.
function base64(buf) {
  const bytes = new Uint8Array(buf);
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  const tab = sender.tab;
  switch (m.t) {
    case "tab":
      chrome.tabs.create({
        url: m.url,
        active: !!m.active,
        ...(tab ? { index: tab.index + 1, openerTabId: tab.id, windowId: tab.windowId } : {}),
      });
      break;
    case "win":
      chrome.windows.create({ url: m.url, focused: true });
      break;
    case "dl":
      chrome.downloads.download({ url: m.url, saveAs: true });
      break;
    case "search":
      chrome.search.query({ text: m.text, disposition: "NEW_TAB" });
      break;
    case "image":
      // Cross-origin images can't be read by the page; fetch here and hand back the bytes.
      fetch(m.url)
        .then((r) => r.blob())
        .then(async (b) => reply({ type: b.type, data: base64(await b.arrayBuffer()) }))
        .catch((e) => reply({ error: String(e) }));
      return true;
  }
});
