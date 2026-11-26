// Catches the Bearer token the Hyves app sends to api.hyves.nl.
// webRequest sees every request (page, workers, WebAssembly), so timing doesn't matter.
let token = null;

browser.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    // Ignore our own requests from the add-on page.
    if (details.originUrl && details.originUrl.startsWith("moz-extension:")) return;
    const h = (details.requestHeaders || []).find((x) => x.name.toLowerCase() === "authorization");
    if (h && h.value && h.value !== token) {
      token = h.value;
      browser.tabs.query({ url: "https://hyves.nl/*" }).then((tabs) =>
        tabs.forEach((t) => browser.tabs.sendMessage(t.id, { type: "auth", auth: token }).catch(() => {}))
      );
    }
  },
  { urls: ["https://api.hyves.nl/*"] },
  ["requestHeaders"]
);

browser.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "getAuth") return Promise.resolve(token);
});

// ---- Write-request logger (for discovering respect / comment / krabbel endpoints) ----
// Records method, URL and JSON body of every non-GET request the new Hyves app sends.
// Never sends anything itself. Kept in memory only, max 50 entries.
const writeLog = [];
browser.webRequest.onBeforeRequest.addListener(
  (d) => {
    if (d.method === "GET" || d.method === "OPTIONS") return;
    if (d.originUrl && d.originUrl.startsWith("moz-extension:")) return;
    let body = null;
    try {
      if (d.requestBody && d.requestBody.raw) {
        body = d.requestBody.raw.map((r) => (r.bytes ? new TextDecoder().decode(r.bytes) : "")).join("").slice(0, 4000);
      } else if (d.requestBody && d.requestBody.formData) body = JSON.stringify(d.requestBody.formData);
    } catch (e) {}
    writeLog.push({ time: new Date().toISOString(), method: d.method, url: d.url, body });
    if (writeLog.length > 50) writeLog.shift();
  },
  { urls: ["https://api.hyves.nl/*"] },
  ["requestBody"]
);
browser.webRequest.onCompleted.addListener(
  (d) => {
    const e = [...writeLog].reverse().find((x) => x.url === d.url && x.method === d.method && x.status == null);
    if (e) e.status = d.statusCode;
  },
  { urls: ["https://api.hyves.nl/*"] }
);
browser.runtime.onMessage.addListener((msg) => {
  if (msg && msg.type === "getWriteLog") return Promise.resolve(writeLog);
});
