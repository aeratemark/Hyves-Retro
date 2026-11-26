// Runs inside widget.html (an extension page loaded in an iframe on the profile).
// Everything that executes foreign code (custom HTML, other websites, Flash) lives here,
// isolated from hyves.nl and from the user's login token.
(() => {
  const root = document.getElementById("root");
  let cfg = {};
  try { cfg = JSON.parse(decodeURIComponent(location.hash.slice(1))); } catch (e) {}
  const height = Math.max(80, Math.min(1200, parseInt(cfg.height, 10) || 300));
  const msg = (t) => { root.innerHTML = `<div class="msg">${t}</div>`; };
  const okUrl = (u) => /^https:\/\//i.test(u || "");

  function frame(src, extra = {}) {
    const f = document.createElement("iframe");
    f.style.height = height + "px";
    f.referrerPolicy = "no-referrer";
    // No allow-same-origin: embedded pages can't touch this extension frame.
    f.setAttribute("sandbox", extra.sandbox || "allow-scripts allow-popups allow-forms allow-pointer-lock");
    if (extra.allow) f.allow = extra.allow;
    if (extra.srcdoc != null) f.srcdoc = extra.srcdoc; else f.src = src;
    root.appendChild(f);
  }

  // Click-to-play so pages with several games don't start everything at once.
  function clickToPlay(title, start) {
    root.innerHTML = `<div class="start" style="height:${height}px"><b>${title}</b><span>&#9654; Spelen</span></div>`;
    root.firstChild.onclick = () => { root.innerHTML = ""; start(); };
  }

  switch (cfg.type) {
    case "html":
      // User's own HTML/CSS, like the old "Over mij" pimp boxes. Sandboxed, no same-origin.
      frame(null, { srcdoc: `<!DOCTYPE html><meta charset="utf-8"><style>body{margin:6px;font:12px verdana,sans-serif}</style>${cfg.html || ""}` });
      break;

    case "embed":
      if (!okUrl(cfg.url)) return msg("Vul een https-adres in.");
      clickToPlay(cfg.label || new URL(cfg.url).hostname, () => {
        frame(cfg.url, { allow: "fullscreen; autoplay; gamepad" });
        const note = document.createElement("div");
        note.className = "msg";
        note.innerHTML = `Blijft dit leeg? Deze site staat inbedden niet toe. <a href="${cfg.url.replace(/"/g, "")}" target="_blank" rel="noopener">Open in nieuw tabblad</a>`;
        note.style.fontSize = "10px"; note.style.padding = "3px";
        root.appendChild(note);
      });
      break;

    case "youtube": {
      const m = String(cfg.url || "").match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
      if (!m) return msg("Plak een YouTube-link.");
      frame(`https://www.youtube-nocookie.com/embed/${m[1]}${cfg.autoplay ? "?autoplay=1" : ""}`,
        { sandbox: "allow-scripts allow-same-origin allow-popups allow-presentation", allow: "autoplay; encrypted-media; fullscreen; picture-in-picture" });
      break;
    }

    case "spotify": {
      const m = String(cfg.url || "").match(/open\.spotify\.com\/(track|album|playlist|artist|episode)\/(\w+)/);
      if (!m) return msg("Plak een Spotify-link (nummer, album of playlist).");
      frame(`https://open.spotify.com/embed/${m[1]}/${m[2]}`,
        { sandbox: "allow-scripts allow-same-origin allow-popups", allow: "autoplay; encrypted-media" });
      break;
    }

    case "flash":
      // Flash via Ruffle (Flash emulator in WebAssembly), loaded from unpkg.
      if (!okUrl(cfg.url)) return msg("Vul het https-adres van een .swf-bestand in.");
      clickToPlay(cfg.label || "Flash-spel", () => {
        const s = document.createElement("script");
        s.src = "https://unpkg.com/@ruffle-rs/ruffle";
        s.onload = () => {
          const ruffle = window.RufflePlayer.newest();
          const player = ruffle.createPlayer();
          player.style.width = "100%";
          player.style.height = height + "px";
          root.appendChild(player);
          player.load({ url: cfg.url, autoplay: "on", unmuteOverlay: "visible", letterbox: "on" });
        };
        s.onerror = () => msg("Kon de Flash-speler (Ruffle) niet laden.");
        document.head.appendChild(s);
      });
      break;

    default:
      msg("Onbekend gadget.");
  }

  // Tell the parent page how tall we are.
  const report = () => parent.postMessage({ __hrWidget: cfg.wid, height: document.body.scrollHeight }, "*");
  new ResizeObserver(report).observe(document.body);
  report();
})();
