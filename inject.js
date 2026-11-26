// Runs in the page's own JS world, before webApp.js loads.
// Captures the Bearer token the Hyves app sends to api.hyves.nl, and the
// JSON responses (for discovery mode), and hands them to content.js.
(() => {
  if (window.__hyvesRetroHooked) return;
  window.__hyvesRetroHooked = true;

  const post = (type, data) =>
    window.postMessage({ __hyvesRetro: true, type, data }, location.origin);

  const isApi = (u) => typeof u === "string" && u.startsWith("https://api.hyves.nl/") && !u.includes("/v1/media/");

  const origFetch = window.fetch;
  window.fetch = async function (input, init) {
    const url = typeof input === "string" ? input : input && input.url;
    try {
      const h = new Headers((init && init.headers) || (input && input.headers) || {});
      const auth = h.get("authorization");
      if (auth && url && url.startsWith("https://api.hyves.nl/")) post("auth", auth);
    } catch (e) {}
    const res = await origFetch.apply(this, arguments);
    if (isApi(url)) {
      res.clone().text().then((body) =>
        post("response", { method: (init && init.method) || "GET", url, status: res.status, body: body.slice(0, 20000) })
      ).catch(() => {});
    }
    return res;
  };

  const oOpen = XMLHttpRequest.prototype.open;
  const oSet = XMLHttpRequest.prototype.setRequestHeader;
  const oSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__hr = { m, u: String(u) }; return oOpen.apply(this, arguments); };
  XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
    if (k.toLowerCase() === "authorization" && this.__hr && this.__hr.u.startsWith("https://api.hyves.nl/")) post("auth", v);
    return oSet.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    this.addEventListener("load", () => {
      if (this.__hr && isApi(this.__hr.u)) {
        post("response", { method: this.__hr.m, url: this.__hr.u, status: this.status, body: String(this.responseText || "").slice(0, 20000) });
      }
    });
    return oSend.apply(this, arguments);
  };
})();
