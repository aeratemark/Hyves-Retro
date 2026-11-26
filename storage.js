// Hyves Retro — layout storage.
// If a layout server is set (API-verkenner page → "Layout-server"), layouts are shared through it:
//   GET  <server>?profile=<id>               (public)
//   PUT  <server>  Authorization: Bearer <hyves token>   body {layout}
// The server checks the token with api.hyves.nl and only saves under the token owner's profile.
// Without a server everything stays in this browser (browser.storage.local), as before.
window.HR_STORE = (() => {
  const KEY = (id) => "layout:" + id;
  let server = "";
  const ready = browser.storage.local.get("layoutServer").then((v) => { server = (v.layoutServer || "").trim(); });

  async function localGet(id) { const v = await browser.storage.local.get(KEY(id)); return v[KEY(id)] || null; }
  async function localSave(id, layout) { await browser.storage.local.set({ [KEY(id)]: { ...layout, updatedAt: new Date().toISOString() } }); }

  async function remoteGet(id) {
    const r = await fetch(server + (server.includes("?") ? "&" : "?") + "profile=" + encodeURIComponent(id), { credentials: "omit" });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error("Layout-server: HTTP " + r.status);
    return (await r.json()).layout || null;
  }
  async function remoteSave(layout) {
    if (!window.HR_AUTH) throw new Error("Nog geen Hyves-token; herlaad de pagina.");
    const r = await fetch(server, {
      method: "PUT", credentials: "omit",
      headers: { "Content-Type": "application/json", Authorization: window.HR_AUTH },
      body: JSON.stringify({ layout }),
    });
    if (!r.ok) { let m = "HTTP " + r.status; try { m = (await r.json()).message || m; } catch (e) {} throw new Error("Layout-server: " + m); }
  }

  return {
    ready,
    isShared: () => !!server,
    getServer: () => server,
    async setServer(url) {
      url = (url || "").trim();
      if (url && !/^https:\/\//i.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(url)) throw new Error("Gebruik een https-adres.");
      server = url;
      await browser.storage.local.set({ layoutServer: url });
    },
    // Own profile: server first, local copy as fallback. Others: server only (nothing local to show).
    async get(id, own) {
      await ready;
      if (server) {
        try { const l = await remoteGet(id); if (l || !own) return l; } catch (e) { console.warn("[hyves-retro]", e); if (!own) return null; }
      }
      return localGet(id);
    },
    // Always keep a local copy; also push to the server when one is set.
    async save(id, layout) {
      await ready;
      await localSave(id, layout);
      if (server) await remoteSave(layout);
    },
    async export(id) { return JSON.stringify(await localGet(id), null, 2); },
  };
})();
