// Hyves Retro — profile gadgets ("Pimp je profiel").
// Loaded before content.js; content.js calls HR_WIDGETS.renderProfile(ctx).
window.HR_WIDGETS = (() => {
  const WIDGET_URL = browser.runtime.getURL("widget.html");
  const uid = () => Math.random().toString(36).slice(2, 9);

  // ---------- gadget catalogue ----------
  // fields: settings shown in the edit form. builtin: uses Hyves data, needs no settings.
  const TYPES = {
    photo:     { name: "Profielfoto", icon: "&#128247;", builtin: true, desc: "Je grote profielfoto." },
    about:     { name: "Over mij", icon: "&#128100;", builtin: true, desc: "Bio, woonplaats, leeftijd en meer uit je Hyves-profiel." },
    krabbels:  { name: "Krabbels", icon: "&#9999;", builtin: true, desc: "De krabbels die vrienden op je profiel achterlaten." },
    friends:   { name: "Vrienden", icon: "&#128101;", builtin: true, desc: "Fotogrid van je vrienden." },
    networks:  { name: "Netwerken", icon: "&#127968;", builtin: true, desc: "De hyves waar je lid van bent." },
    photos:    { name: "Foto's", icon: "&#128444;", builtin: true, desc: "Foto's uit je eigen berichten." },

    text:      { name: "Tekstblok", icon: "&#128221;", desc: "Een eigen stukje tekst. :smileys: werken ook.",
                 fields: [{ key: "text", label: "Tekst", type: "textarea" }] },
    html:      { name: "Eigen HTML", icon: "&#10024;", desc: "Je eigen HTML/CSS, zoals vroeger in je pimp-box. Draait afgeschermd.",
                 fields: [{ key: "html", label: "HTML", type: "textarea" }, { key: "height", label: "Hoogte (px)", type: "number", def: 200 }] },
    glitter:   { name: "Glittertekst", icon: "&#127775;", desc: "Fonkelende tekst, precies zo fout als in 2008.",
                 fields: [{ key: "text", label: "Tekst", type: "text" }, { key: "style", label: "Stijl", type: "select", options: ["roze", "goud", "regenboog", "zilver"] }] },
    mood:      { name: "Mijn stemming", icon: "&#128512;", desc: "Hoe voel je je vandaag?",
                 fields: [{ key: "mood", label: "Stemming", type: "select", options: ["Blij :-)", "Verliefd (l)", "Moe |-)", "Chagrijnig :-(", "Hyper :-D", "Verveeld :-/", "Feest! :partypeople:"] }, { key: "note", label: "Toelichting", type: "text" }] },
    ikhouvan:  { name: "Ik hou van...", icon: "&#10084;", desc: "Lijstje met dingen waar je van houdt.",
                 fields: [{ key: "items", label: "Eén per regel", type: "textarea" }] },
    quote:     { name: "Lievelingsquote", icon: "&#10077;", desc: "Een quote of songtekstregel die je zelf intypt.",
                 fields: [{ key: "quote", label: "Quote", type: "textarea" }, { key: "by", label: "Van", type: "text" }] },
    links:     { name: "Favoriete links", icon: "&#128279;", desc: "Je favoriete websites.",
                 fields: [{ key: "links", label: "Eén per regel: naam | https://adres", type: "textarea" }] },
    countdown: { name: "Aftellen", icon: "&#9203;", desc: "Aftellen naar je verjaardag, vakantie of feest.",
                 fields: [{ key: "label", label: "Waarnaar?", type: "text" }, { key: "date", label: "Datum", type: "date" }] },
    clock:     { name: "Klok", icon: "&#128339;", desc: "Een klok met datum.",
                 fields: [{ key: "style", label: "Stijl", type: "select", options: ["digitaal", "analoog"] }] },
    weather:   { name: "Weer", icon: "&#9925;", desc: "Het weer in je woonplaats (Open-Meteo).",
                 fields: [{ key: "city", label: "Plaats", type: "text" }] },
    zodiac:    { name: "Sterrenbeeld", icon: "&#9800;", builtin: true, desc: "Je sterrenbeeld op basis van je geboortedatum." },
    youtube:   { name: "YouTube-video", icon: "&#9654;", desc: "Een YouTube-filmpje op je profiel.",
                 fields: [{ key: "url", label: "YouTube-link", type: "url" }] },
    spotify:   { name: "Muziek (Spotify)", icon: "&#127925;", desc: "Je profielmuziek: een nummer, album of playlist.",
                 fields: [{ key: "url", label: "Spotify-link", type: "url" }] },
    flash:     { name: "Flash-spel", icon: "&#127918;", desc: "Speel een .swf Flash-spel via de Ruffle-emulator.",
                 fields: [{ key: "label", label: "Naam van het spel", type: "text" }, { key: "url", label: "https-adres van het .swf-bestand", type: "url" }, { key: "height", label: "Hoogte (px)", type: "number", def: 400 }] },
    embed:     { name: "Website / spel", icon: "&#127760;", desc: "Een andere website in een kader, bijv. een browsergame. Niet elke site staat dit toe.",
                 fields: [{ key: "label", label: "Naam", type: "text" }, { key: "url", label: "https-adres", type: "url" }, { key: "height", label: "Hoogte (px)", type: "number", def: 500 }] },
  };

  const DEFAULT_LAYOUT = () => ({
    theme: { bg: "#ffffff", bgImage: "", header: "", border: "" },
    cols: {
      left: [{ id: uid(), type: "photo" }, { id: uid(), type: "mood", cfg: { mood: "Blij :-)" } }, { id: uid(), type: "friends" }, { id: uid(), type: "networks" }],
      main: [{ id: uid(), type: "about" }, { id: uid(), type: "krabbels" }],
    },
  });

  // ---------- helpers ----------
  const SIGNS = [["Steenbok", 1, 20], ["Waterman", 2, 19], ["Vissen", 3, 20], ["Ram", 4, 20], ["Stier", 5, 21], ["Tweelingen", 6, 21], ["Kreeft", 7, 22], ["Leeuw", 8, 23], ["Maagd", 9, 23], ["Weegschaal", 10, 23], ["Schorpioen", 11, 22], ["Boogschutter", 12, 22], ["Steenbok", 12, 31]];
  const SIGN_ICON = { Ram: "&#9800;", Stier: "&#9801;", Tweelingen: "&#9802;", Kreeft: "&#9803;", Leeuw: "&#9804;", Maagd: "&#9805;", Weegschaal: "&#9806;", Schorpioen: "&#9807;", Boogschutter: "&#9808;", Steenbok: "&#9809;", Waterman: "&#9810;", Vissen: "&#9811;" };
  function zodiac(dob) {
    const d = new Date(dob); const m = d.getMonth() + 1, day = d.getDate();
    for (const [n, mm, dd] of SIGNS) if (m < mm || (m === mm && day < dd)) return n;
    return "Steenbok";
  }
  const WMO = { 0: "&#9728; Zonnig", 1: "&#127780; Licht bewolkt", 2: "&#9925; Half bewolkt", 3: "&#9729; Bewolkt", 45: "&#127787; Mist", 48: "&#127787; Mist", 51: "&#127782; Motregen", 61: "&#127783; Regen", 63: "&#127783; Regen", 65: "&#127783; Zware regen", 71: "&#10052; Sneeuw", 80: "&#127782; Buien", 95: "&#9928; Onweer" };

  function frame(w, cfg, defHeight) {
    const data = encodeURIComponent(JSON.stringify({ ...cfg, type: w.type, wid: w.id, height: (cfg && cfg.height) || defHeight }));
    const h = Math.max(80, parseInt((cfg && cfg.height) || defHeight, 10) || 300);
    return `<iframe class="hr-wframe" data-wid="${w.id}" src="${WIDGET_URL}#${data}" style="height:${h + 30}px" loading="lazy"></iframe>`;
  }

  // ---------- render one gadget ----------
  async function body(w, c) {
    const { esc, text, avatar, who, u } = c;
    const cfg = w.cfg || {};
    switch (w.type) {
      case "photo": return `<div style="text-align:center">${avatar(u, "big", false)}</div>`;
      case "about": {
        const age = u.dateOfBirth ? Math.floor((Date.now() - new Date(u.dateOfBirth)) / 31557600000) : null;
        const rows = [["Woonplaats", [u.city, u.country].filter(Boolean).join(", ")], ["Leeftijd", age && age + " jaar"],
          ["Geslacht", { male: "Man", female: "Vrouw" }[u.gender] || u.gender], ["Beroep", u.jobTitle],
          ["Lid sinds", u.createdAt && new Date(u.createdAt).toLocaleDateString("nl-NL", { day: "numeric", month: "long", year: "numeric" })],
          ["Hyves-adres", (u.slug || u.name) && "hyves.nl/" + (u.slug || u.name)]]
          .filter(([, v]) => v).map(([k, v]) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`).join("");
        return `${u.bio ? `<p class="buzz-content">${text(u.bio)}</p>` : ""}<table class="hr-tbl">${rows}</table>`;
      }
      case "krabbels": {
        const s = await c.scraps();
        return (s.length ? s.slice(0, cfg.max || 8).map(c.scrapHtml).join("") : "<p>Nog geen krabbels.</p>")
          + (s.length > 8 ? `<div class="more"><a data-go="krabbels">Alle krabbels</a></div>` : "");
      }
      case "friends": {
        const f = await c.friends();
        return f.length ? `<div class="hr-grid small">${f.slice(0, 12).map(c.friendCard).join("")}</div><div class="more"><a data-go="friends">Alle ${f.length} vrienden</a></div>` : "<p>Geen vrienden gevonden.</p>";
      }
      case "networks": {
        const g = await c.groups();
        return g.length ? g.slice(0, 6).map(c.hyveRow).join("") : "<p>Geen netwerken.</p>";
      }
      case "photos": {
        const imgs = (await c.myImages()).slice(0, 12);
        return imgs.length ? `<div class="hr-photogrid">${imgs.map((i) => `<a href="${esc(i)}" target="_blank"><img src="${esc(i)}" alt=""></a>`).join("")}</div>` : "<p>Nog geen foto's in je berichten.</p>";
      }
      case "zodiac": {
        if (!u.dateOfBirth) return "<p>Geen geboortedatum bekend.</p>";
        const z = zodiac(u.dateOfBirth);
        return `<div class="zodiac"><span>${SIGN_ICON[z]}</span><b>${z}</b></div>`;
      }
      case "text": return `<div class="buzz-content">${text(cfg.text || "")}</div>`;
      case "glitter": return `<div class="glitter glitter-${esc(cfg.style || "roze")}">${esc(cfg.text || "Hyves 4ever")}</div>`;
      case "mood": return `<div class="mood">${text(cfg.mood || "Blij :-)")}${cfg.note ? `<div class="hr-meta">${esc(cfg.note)}</div>` : ""}</div>`;
      case "ikhouvan": return `<ul class="ikhouvan">${String(cfg.items || "").split("\n").filter((x) => x.trim()).map((x) => `<li>&#10084; ${esc(x)}</li>`).join("") || "<li>...</li>"}</ul>`;
      case "quote": return `<blockquote class="hr-quote">&ldquo;${esc(cfg.quote || "")}&rdquo;${cfg.by ? `<cite>— ${esc(cfg.by)}</cite>` : ""}</blockquote>`;
      case "links": return `<ul class="list-links">${String(cfg.links || "").split("\n").map((l) => l.split("|").map((x) => x.trim())).filter(([n, h]) => n && /^https?:\/\//.test(h || ""))
        .map(([n, h]) => `<li><a href="${esc(h)}" target="_blank" rel="noopener">${esc(n)}</a></li>`).join("") || "<li>Nog geen links.</li>"}</ul>`;
      case "countdown": {
        if (!cfg.date) return "<p>Kies een datum.</p>";
        const d = Math.ceil((new Date(cfg.date) - new Date(new Date().toDateString())) / 86400000);
        return `<div class="countdown"><b>${d > 0 ? d : d === 0 ? "Vandaag!" : "Voorbij"}</b>${d > 0 ? ` ${d === 1 ? "dag" : "dagen"}` : ""}<div>tot ${esc(cfg.label || "de grote dag")}</div></div>`;
      }
      case "clock": return `<div class="hr-clock ${cfg.style === "analoog" ? "analog" : ""}" data-clock="1"></div>`;
      case "weather": {
        const city = cfg.city || u.city;
        if (!city) return "<p>Vul een plaats in.</p>";
        try {
          const g = await (await fetch("https://geocoding-api.open-meteo.com/v1/search?count=1&language=nl&name=" + encodeURIComponent(city))).json();
          const p = g.results && g.results[0];
          if (!p) return `<p>Plaats '${esc(city)}' niet gevonden.</p>`;
          const wx = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=auto&forecast_days=4`)).json();
          const desc = (code) => WMO[code] || WMO[Math.floor(code / 10) * 10] || "&#127777;";
          const days = wx.daily.time.slice(1).map((t, i) => `<div><span>${new Date(t).toLocaleDateString("nl-NL", { weekday: "short" })}</span>${desc(wx.daily.weather_code[i + 1]).split(" ")[0]}<span>${Math.round(wx.daily.temperature_2m_max[i + 1])}&deg;</span></div>`).join("");
          return `<div class="weather"><div class="now"><span class="ico">${desc(wx.current.weather_code).split(" ")[0]}</span><b>${Math.round(wx.current.temperature_2m)}&deg;C</b><div>${esc(p.name)}<br>${desc(wx.current.weather_code).split(" ").slice(1).join(" ")}</div></div><div class="days">${days}</div></div>`;
        } catch (e) { return "<p>Weer kon niet geladen worden.</p>"; }
      }
      case "html": return frame(w, cfg, 200);
      case "youtube": return frame(w, cfg, 260);
      case "spotify": return frame(w, cfg, 152);
      case "flash": return frame(w, cfg, 400);
      case "embed": return frame(w, cfg, 500);
      default: return "<p>Onbekend gadget.</p>";
    }
  }

  // ---------- profile page ----------
  let editing = false, current = null;

  async function renderProfile(c) {
    const own = c.isOwn;
    current = { c, layout: await HR_STORE.get(c.u.id || c.u.profileId, own).catch(() => null) };
    // Other people's pages: no shared server yet, so show their default layout.
    const layout = current.layout || DEFAULT_LAYOUT();
    current.layout = layout;
    const t = layout.theme || {};
    const col = async (name) => {
      const ws = layout.cols[name] || [];
      const parts = await Promise.all(ws.map(async (w, i) => {
        const T = TYPES[w.type] || { name: w.type };
        const title = c.esc(w.title || (w.type === "about" && !own ? "Over " + c.shortName(c.u) : T.name));
        let inner;
        try { inner = await body(w, c); } catch (e) { inner = `<p>Kon dit gadget niet laden.</p>`; }
        const tools = editing ? `<span class="wtools">
          <a data-wact="up" title="Omhoog">&#9650;</a><a data-wact="down" title="Omlaag">&#9660;</a>
          <a data-wact="move" title="Andere kolom">&#8644;</a>${T.fields ? `<a data-wact="edit" title="Instellingen">&#9998;</a>` : ""}
          <a data-wact="del" title="Verwijderen">&#10005;</a></span>` : "";
        return `<div class="box gadget ${editing ? "editing" : ""}" data-col="${name}" data-idx="${i}" data-wid="${w.id}">
          <div class="box-hdr"><h2>${T.icon || ""} ${title}</h2>${tools}</div><div class="box-con">${inner}</div></div>`;
      }));
      const add = editing ? `<div class="add-gadget" data-addcol="${name}">&#43; Gadget toevoegen</div>` : "";
      return parts.join("") + add;
    };
    const [left, main] = await Promise.all([col("left"), col("main")]);
    const banner = c.u.banner ? `<img class="hr-banner" src="${c.esc(c.u.banner)}" alt="">` : "";
    const bar = own ? `<div class="pimp-bar">${editing
      ? `<b>Pimp je profiel</b> <span class="hr-meta">${current.saveError ? `<span style="color:#c00">Niet gedeeld: ${c.esc(current.saveError)}</span>` : HR_STORE.isShared() ? "Wijzigingen worden direct bewaard en zijn zichtbaar voor andere Hyves Retro-gebruikers." : "Wijzigingen worden direct bewaard (alleen in deze browser)."}</span>
         <a data-pimp="theme">&#127912; Kleuren &amp; achtergrond</a> <a data-pimp="reset">Standaard herstellen</a> <a data-pimp="export">Exporteren</a> <a data-pimp="import">Importeren</a> <span class="btn-cta" data-pimp="done">Klaar</span>`
      : `<span class="btn-cta" data-pimp="start">&#10024; Pimp je profiel</span>`}</div>` : "";
    const style = `background:${c.esc(t.bg || "#fff")}${t.bgImage ? `;background-image:url('${c.esc(t.bgImage)}');background-size:${t.bgTile ? "auto" : "cover"};background-attachment:fixed` : ""};` +
      (t.header ? `--gadget-hdr:${c.esc(t.header)};` : "") + (t.border ? `--gadget-border:${c.esc(t.border)};` : "");
    return `<div class="profile-page" style="${style}">${bar}${banner}<div class="w8"><div class="s0 wide-left">${left}</div><div class="s1">${main}</div></div></div>`;
  }

  // ---------- editing ----------
  async function save() {
    try { await HR_STORE.save(current.c.u.id, current.layout); current.saveError = null; }
    catch (e) { current.saveError = e.message; console.warn("[hyves-retro]", e); }
  }

  function formHtml(type, cfg = {}) {
    const T = TYPES[type];
    return `<form class="gadget-form" data-type="${type}">${(T.fields || []).map((f) => {
      const v = cfg[f.key] != null ? cfg[f.key] : f.def != null ? f.def : "";
      const e = current.c.esc;
      if (f.type === "textarea") return `<label>${f.label}<textarea name="${f.key}" rows="5">${e(v)}</textarea></label>`;
      if (f.type === "select") return `<label>${f.label}<select name="${f.key}">${f.options.map((o) => `<option ${o === v ? "selected" : ""}>${e(o)}</option>`).join("")}</select></label>`;
      return `<label>${f.label}<input name="${f.key}" type="${f.type === "url" ? "url" : f.type}" value="${e(v)}"></label>`;
    }).join("")}<label>Eigen titel (optioneel)<input name="__title" value="${current.c.esc(cfg.__title || "")}"></label>
      <div><button type="submit">Opslaan</button> <button type="button" data-cancel="1">Annuleren</button></div></form>`;
  }
  const readForm = (form) => Object.fromEntries([...new FormData(form).entries()]);

  function showModal(html) {
    closeModal();
    const m = document.createElement("div");
    m.id = "hr-modal";
    m.innerHTML = `<div class="hr-modal-box">${html}</div>`;
    document.getElementById("hr-root").appendChild(m);
    m.addEventListener("click", (e) => { if (e.target === m || e.target.dataset.cancel) closeModal(); });
    return m;
  }
  function closeModal() { const m = document.getElementById("hr-modal"); if (m) m.remove(); }

  function gallery(colName) {
    const items = Object.entries(TYPES).map(([k, T]) => `<div class="gal-item" data-newtype="${k}"><span>${T.icon}</span><div><b>${T.name}</b><br><small>${T.desc}</small></div></div>`).join("");
    const m = showModal(`<h3>Gadget toevoegen</h3><div class="gal">${items}</div><div style="margin-top:8px"><button data-cancel="1">Sluiten</button></div>`);
    m.addEventListener("click", (e) => {
      const it = e.target.closest("[data-newtype]");
      if (!it) return;
      const type = it.dataset.newtype;
      if (!TYPES[type].fields) { addWidget(colName, type, {}); return; }
      const f = showModal(`<h3>${TYPES[type].icon} ${TYPES[type].name}</h3>${formHtml(type)}`);
      f.querySelector("form").addEventListener("submit", (ev) => { ev.preventDefault(); const v = readForm(ev.target); addWidget(colName, type, v); });
    });
  }
  async function addWidget(colName, type, v) {
    const title = v.__title; delete v.__title;
    current.layout.cols[colName].push({ id: uid(), type, cfg: v, title: title || undefined });
    closeModal(); await save(); current.c.rerender();
  }

  function themeForm() {
    const t = current.layout.theme || {};
    const e = current.c.esc;
    const m = showModal(`<h3>&#127912; Kleuren &amp; achtergrond</h3><form class="gadget-form">
      <label>Achtergrondkleur<input type="color" name="bg" value="${e(t.bg || "#ffffff")}"></label>
      <label>Achtergrondplaatje (https-adres)<input type="url" name="bgImage" value="${e(t.bgImage || "")}"></label>
      <label><input type="checkbox" name="bgTile" ${t.bgTile ? "checked" : ""}> Plaatje herhalen (tegels)</label>
      <label>Kleur van de kopjes<input type="color" name="header" value="${e(t.header || "#e3edf7")}"></label>
      <label>Randkleur<input type="color" name="border" value="${e(t.border || "#c2d5e9")}"></label>
      <div><button type="submit">Opslaan</button> <button type="button" data-cancel="1">Annuleren</button></div></form>`);
    m.querySelector("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const v = readForm(ev.target); v.bgTile = !!v.bgTile;
      current.layout.theme = v; closeModal(); await save(); current.c.rerender();
    });
  }

  async function onClick(e) {
    if (!current) return false;
    const p = e.target.closest("[data-pimp]");
    if (p) {
      const a = p.dataset.pimp;
      if (a === "start") { editing = true; current.c.rerender(); }
      if (a === "done") { editing = false; current.c.rerender(); }
      if (a === "theme") themeForm();
      if (a === "reset" && confirmInline(p, "Zeker weten? Klik nogmaals.")) { current.layout = DEFAULT_LAYOUT(); await save(); current.c.rerender(); }
      if (a === "export") { await navigator.clipboard.writeText(JSON.stringify(current.layout, null, 2)); p.textContent = "Gekopieerd!"; }
      if (a === "import") {
        const m = showModal(`<h3>Profiel importeren</h3><form class="gadget-form"><label>Plak hier een geëxporteerd profiel<textarea name="json" rows="10"></textarea></label><div><button type="submit">Importeren</button> <button type="button" data-cancel="1">Annuleren</button></div></form>`);
        m.querySelector("form").addEventListener("submit", async (ev) => {
          ev.preventDefault();
          try { const l = JSON.parse(readForm(ev.target).json); if (!l.cols) throw 0; current.layout = l; closeModal(); await save(); current.c.rerender(); }
          catch (_) { ev.target.querySelector("textarea").style.borderColor = "red"; }
        });
      }
      return true;
    }
    const add = e.target.closest("[data-addcol]");
    if (add) { gallery(add.dataset.addcol); return true; }
    const act = e.target.closest("[data-wact]");
    if (act) {
      const g = act.closest(".gadget"); const colName = g.dataset.col; const i = +g.dataset.idx;
      const col = current.layout.cols[colName];
      const a = act.dataset.wact;
      if (a === "up" && i > 0) [col[i - 1], col[i]] = [col[i], col[i - 1]];
      if (a === "down" && i < col.length - 1) [col[i + 1], col[i]] = [col[i], col[i + 1]];
      if (a === "move") { const other = colName === "left" ? "main" : "left"; current.layout.cols[other].push(col.splice(i, 1)[0]); }
      if (a === "del") { if (!confirmInline(act, "?")) return true; col.splice(i, 1); }
      if (a === "edit") {
        const w = col[i];
        const m = showModal(`<h3>${TYPES[w.type].icon} ${TYPES[w.type].name}</h3>${formHtml(w.type, { ...w.cfg, __title: w.title })}`);
        m.querySelector("form").addEventListener("submit", async (ev) => {
          ev.preventDefault(); const v = readForm(ev.target); w.title = v.__title || undefined; delete v.__title; w.cfg = v;
          closeModal(); await save(); current.c.rerender();
        });
        return true;
      }
      await save(); current.c.rerender();
      return true;
    }
    return false;
  }
  // Two-click confirm without browser dialogs.
  function confirmInline(el, label) {
    if (el.dataset.armed) return true;
    el.dataset.armed = "1"; const old = el.innerHTML; el.innerHTML = label;
    setTimeout(() => { delete el.dataset.armed; el.innerHTML = old; }, 2500);
    return false;
  }

  // Clocks + iframe auto-height
  setInterval(() => {
    document.querySelectorAll("[data-clock]").forEach((el) => {
      const n = new Date();
      if (el.classList.contains("analog")) {
        const h = (n.getHours() % 12) * 30 + n.getMinutes() / 2, m = n.getMinutes() * 6, s = n.getSeconds() * 6;
        el.innerHTML = `<div class="face"><i class="h" style="transform:rotate(${h}deg)"></i><i class="m" style="transform:rotate(${m}deg)"></i><i class="s" style="transform:rotate(${s}deg)"></i></div>`;
      } else el.innerHTML = `<b>${n.toLocaleTimeString("nl-NL")}</b><div>${n.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })}</div>`;
    });
  }, 1000);
  window.addEventListener("message", (e) => {
    if (!e.data || !e.data.__hrWidget || !String(e.origin).startsWith("moz-extension:")) return;
    const f = document.querySelector(`iframe.hr-wframe[data-wid="${e.data.__hrWidget}"]`);
    if (f && e.data.height) f.style.height = Math.min(1300, e.data.height + 4) + "px";
  });

  return { renderProfile, onClick, TYPES, isEditing: () => editing, setEditing: (v) => { editing = !!v; } };
})();
