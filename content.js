// Hyves Retro — content script. Draws a 2010-style Hyves page on top of the new hyves.nl,
// using api.hyves.nl with the token the background script catches.
(() => {
  const API = "https://api.hyves.nl";
  const state = { auth: null, me: null, captured: {}, view: "home", retroOn: true };
  const url = (f) => browser.runtime.getURL(f);

  // ---------- token ----------
  const gotAuth = (a) => {
    if (!a || a === state.auth) return;
    const first = !state.auth;
    state.auth = a;
    window.HR_AUTH = a; // used by storage.js to prove who you are to the layout server
    if (first) boot();
  };
  browser.runtime.onMessage.addListener((m) => { if (m && m.type === "auth") gotAuth(m.auth); });
  browser.runtime.sendMessage({ type: "getAuth" }).then(gotAuth).catch(() => {});

  browser.storage.local.get("retroOn").then((v) => { if (v.retroOn === false) state.retroOn = false; applyToggle(); });

  // ---------- API ----------
  async function api(path) {
    const r = await fetch(API + path, { headers: { Authorization: state.auth, Accept: "application/json" } });
    if (!r.ok) throw new Error(path + " → HTTP " + r.status);
    const j = await r.json();
    return j && "result" in j ? j.result : j;
  }
  const list = (o) => (Array.isArray(o) ? o : (o && o.items) || []);
  const unwrapPost = (it) => (it && it.content && it.content.post) || it;

  // ---------- helpers ----------
  const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fullName = (u) => (u ? [u.firstName, u.middleName, u.lastName].filter(Boolean).join(" ") || u.name : "") || "Hyver";
  const shortName = (u) => (u && (u.firstName || u.name)) || "Hyver";
  const pic = (u) => (u && (u.imageUrl || u.image)) || "";
  function when(d) {
    if (!d) return "";
    const t = new Date(d);
    if (isNaN(t)) return "";
    const now = new Date();
    const hm = t.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
    const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((day(now) - day(t)) / 86400000);
    if (diff === 0) return "vandaag, " + hm;
    if (diff === 1) return "gisteren, " + hm;
    if (diff < 7) return t.toLocaleDateString("nl-NL", { weekday: "long" }) + ", " + hm;
    return t.toLocaleDateString("nl-NL", { day: "numeric", month: "short" }) + ", " + hm;
  }
  // The new Hyves writes smileys as :name:. Show them as a small styled tag.
  const text = (t) => esc(t).replace(/:([a-z0-9_]{2,30}):/g, '<span class="hr-smiley" title=":$1:">:$1:</span>');

  browser.storage.local.get("collapsed").then((v) => { state.collapsed = v.collapsed || {}; });
  const isCollapsed = (title) => { const t = document.createElement("div"); t.innerHTML = title; return !!(state.collapsed || {})[t.textContent.trim()]; };
  const box = (title, inner, opts = {}) => `
    <div class="box ${opts.cls || ""} ${(opts.cls || "").includes("side") && isCollapsed(title) ? "collapsed" : ""}">
      <div class="box-hdr"><h2>${title}</h2>${opts.actions ? `<div class="box-actns">${opts.actions}</div>` : ""}</div>
      <div class="box-con">${inner}</div>
    </div>`;
  const avatar = (u, size = "small", withName = true) => `
    <div class="avatar ${size}"><a title="${esc(fullName(u))}"><img src="${esc(pic(u))}" alt="" onerror="this.removeAttribute('src')"></a>
    ${withName ? `<p class="avatar-name"><a>${esc(shortName(u))}</a></p>` : ""}</div>`;

  // ---------- page frame ----------
  let root;
  const MENU = [["home", "Home"], ["profile", "Mijn profiel"], ["friends", "Vrienden"], ["hyves", "Netwerken"]];
  // Dropdowns like 2010 Hyves. Each entry: [label, icon, attrs]; "sec" = light-blue secondary section.
  const SUB = {
    home: { main: [["Overzicht", "&#9889;", 'data-go="home" data-hometab="all"'], ["Populairst", "&#11088;", 'data-go="home" data-hometab="pop"'], ["Nu in Nederland", "&#127968;", 'data-go="home" data-hometab="hyves"']],
            sec: [["WieWatWaar", 'data-go="home" data-hometab="www"'], ["Foto's", 'data-go="home" data-hometab="photos"']] },
    profile: { main: [["Bekijk mijn profiel", "&#128100;", 'data-go="profile"'], ["Pimp je profiel", "&#10024;", 'data-go="profile" data-pimpnow="1"'], ["Mijn krabbels", "&#9999;", 'data-go="krabbels"']] },
    friends: { main: [["Vrienden beheren", "&#128199;", 'data-go="friends"'], ["Verjaardagskalender", "&#128197;", 'data-go="home"'], ["Vriendschapsverzoeken", "&#10067;", 'data-go="friends"']] },
    hyves: { main: [["Mijn netwerken", "&#128101;", 'data-go="hyves"'], ["Uitgelicht", "&#127942;", 'data-go="hyves"']], sec: [["Netwerk toevoegen", 'class="disabled"']] },
  };
  // Optional items, switched on with the checkboxes under "Meer..." (saved in storage).
  const EXTRA = [["krabbels", "Krabbels"], ["photos", "Foto's"], ["videos", "Video's"], ["games", "Games"], ["mystery", "Mystery Guest"], ["chat", "Chat"], ["kaartje", "Kaartje"]];
  state.extras = ["games", "mystery"];
  browser.storage.local.get("menuExtras").then((v) => { if (Array.isArray(v.menuExtras)) { state.extras = v.menuExtras; buildMenu(); } });

  function buildMenu() {
    const ul = document.getElementById("menu");
    if (!ul) return;
    const subHtml = (k) => {
      const d = SUB[k]; if (!d) return "";
      return `<div class="sub">${d.main.map(([t, i, at]) => `<a ${at}><span class="si">${i}</span>${t}</a>`).join("")}
        ${d.sec ? `<div class="sub-sec">${d.sec.map(([t, at]) => `<a ${at}>${t}</a>`).join("")}</div>` : ""}</div>`;
    };
    const items = MENU.map(([k, t]) => `<li data-go="${k}"><a>${t}</a>${subHtml(k)}</li>`).join("")
      + EXTRA.filter(([k]) => state.extras.includes(k)).map(([k, t]) => `<li data-go="${k}"><a>${t}</a></li>`).join("");
    const more = `<li class="more-li"><a>Meer&hellip;</a><div class="sub more-sub"><div class="more-hint">Menu-item toevoegen</div>
      ${EXTRA.map(([k, t]) => `<label><input type="checkbox" data-extra="${k}" ${state.extras.includes(k) ? "checked" : ""}> ${t}</label>`).join("")}</div></li>`;
    const search = ul.querySelector(".search-li");
    ul.innerHTML = items + more;
    if (search) ul.appendChild(search);
    // After ticking a checkbox the menu is rebuilt; keep "Meer..." open only until the mouse leaves it.
    // Dropdowns are opened/closed by script (CSS :hover can stick after the menu is rebuilt).
    ul.querySelectorAll(":scope > li").forEach((li) => {
      if (!li.querySelector(".sub")) return;
      let t;
      li.addEventListener("mouseenter", () => { clearTimeout(t); ul.querySelectorAll(":scope > li.open").forEach((o) => o !== li && o.classList.remove("open")); li.classList.add("open"); });
      li.addEventListener("mouseleave", () => { t = setTimeout(() => li.classList.remove("open"), 150); });
      li.addEventListener("click", (e) => { if (e.target.closest(".sub a[data-go]")) li.classList.remove("open"); });
    });
    ul.querySelectorAll("li[data-go]").forEach((li) => li.classList.toggle("current", li.dataset.go === state.view));
  }

  // "Mijn menu" panel (two columns, like 2008-2010)
  const MYMENU = `<div id="mymenu"><div class="mm-h">Mijn menu <a class="mm-x">&#10005;</a></div><div class="mm-cols">
    <div><h4>Mijn hyve</h4>
      <a data-go="home">&#128309; Overzicht</a>
      <a data-go="profile">&#128100; Profiel</a> <a data-go="profile" data-pimpnow="1" class="mm-small">| Wijzig</a>
      <a data-go="home" data-hometab="photos">&#128444; Foto's</a>
      <a data-go="profile" data-pimpnow="1">&#127922; Gadgets</a>
      <a data-go="home" data-hometab="www">&#128172; WieWatWaar</a>
      <a class="disabled">&#128221; Blog</a><a class="disabled">&#128161; Tips</a><a class="disabled">&#128202; Polls</a><a class="disabled">&#127915; Events</a>
      <a data-go="profile" data-pimpnow="1">&#10024; Pimp je profiel!</a>
    </div>
    <div><h4>Berichten</h4>
      <a class="disabled">&#128229; Inbox</a>
      <a data-go="krabbels">&#9999; Krabbels</a>
      <h4>Vrienden</h4>
      <a data-go="friends">&#128101; Vrienden | Toevoegen, Verwijderen</a>
      <h4>Netwerken</h4>
      <a data-go="hyves">&#127968; Mijn netwerken</a>
      <h4>Instellingen</h4>
      <a class="disabled">&#128274; Privacy</a><a class="disabled">&#127760; Taal</a>
    </div></div></div>`;


  function shell() {
    root = document.createElement("div");
    root.id = "hr-root";
    root.innerHTML = `
      <div id="page-hdr" class="hr-w">
        <div class="hr-bar">
          <img id="hr-logo" data-go="home" src="${url("logobig_real.svg")}" alt="Hyves">
          <div id="usr-optns">
            <div class="lines">
              <div><a>Word Goldmember</a><span class="sep">|</span><a data-profile="" id="hr-who-link"><b id="hr-who">...</b></a></div>
              <div><a>Thema &#9662;</a><span class="sep">|</span><span class="hr-status">Online &#9662;</span><span class="sep">|</span><a id="hr-mymenu-link">Mijn menu &#9662;</a><span class="sep">|</span><a>Inbox (<span id="hr-inbox">0</span>)</a></div>
            </div>
            <div id="usr-pic"><img id="hr-toppic" alt=""></div>
          </div>
        </div>
        <ul id="menu"><li class="search-li"><form id="search" onsubmit="return false"><label>Zoeken:</label><input><button type="button" title="Zoeken">&#128269;</button></form></li></ul>
      </div>
      ${MYMENU}
      <div id="page-con" class="hr-w"></div>
      <div id="hr-friendsbar"></div>
      <div id="page-ftr" class="hr-w">
        <div id="page-ftr-hdr"><span><a data-go="home">Hyves</a> › <span id="hr-crumb">Home</span></span><span>Nederlands</span></div>
        <div id="page-ftr-body">
          <div class="ftr-list"><h3>Mijn Hyves</h3><ul>${MENU.map(([k, t]) => `<li><a data-go="${k}">${t}</a></li>`).join("")}</ul></div>
          <div class="ftr-list"><h3>Hyves Retro</h3><ul><li><a data-go="discovery">API-verkenner</a></li><li><a id="hr-off3">Naar de nieuwe Hyves</a></li></ul></div>
          <div class="ftr-list"><h3>Statistieken</h3><ul id="hr-stats"><li>&nbsp;</li></ul></div>
        </div>
        <div id="copy">Hyves Retro · onofficiële add-on · gegevens van api.hyves.nl</div>
      </div>`;
    document.documentElement.appendChild(root);
    buildMenu();
    root.addEventListener("change", (e) => {
      const x = e.target.dataset && e.target.dataset.extra;
      if (!x) return;
      state.extras = EXTRA.map(([k]) => k).filter((k) => k === x ? e.target.checked : state.extras.includes(k));
      browser.storage.local.set({ menuExtras: state.extras });
      buildMenu();
      root.querySelector(".more-li").classList.add("open"); // stays open until the mouse leaves (mouseleave handler)
    });
    root.addEventListener("click", async (e) => {
      if (!e.target.closest("#menu > li")) root.querySelectorAll("#menu > li.open").forEach((m) => m.classList.remove("open"));
      if (e.target.closest("#hr-mymenu-link")) { root.querySelector("#mymenu").classList.toggle("open"); return; }
      if (e.target.closest(".mm-x")) { root.querySelector("#mymenu").classList.remove("open"); return; }
      if (e.target.closest(".disabled") || e.target.closest("[data-extra]") || e.target.closest(".more-li label")) return;
      if (e.target.closest("[data-go]")) root.querySelector("#mymenu").classList.remove("open");
      if (e.target.closest("[data-pimpnow]")) HR_WIDGETS.setEditing(true);
      if (await HR_WIDGETS.onClick(e)) return;
      const go = e.target.closest("[data-go]");
      if (go) { state.view = go.dataset.go; render(); root.scrollTop = 0; }
      const prof = e.target.closest("[data-profile]");
      if (prof && prof.dataset.profile) {
        if (state.me && prof.dataset.profile === state.me.id) state.view = "profile";
        else { state.view = "person"; state.arg = prof.dataset.profile; state.argTitle = prof.textContent.trim(); }
        render(); root.scrollTop = 0;
      }
      const tri = e.target.closest(".box.side .box-hdr");
      if (tri) {
        const bx = tri.parentElement, key = tri.textContent.trim();
        bx.classList.toggle("collapsed");
        state.collapsed = state.collapsed || {};
        state.collapsed[key] = bx.classList.contains("collapsed");
        browser.storage.local.set({ collapsed: state.collapsed });
      }
      if (e.target.classList.contains("readmore")) { const d = e.target.closest(".buzz-content.long"); d.innerHTML = text(d.dataset.full); }
      const ht = e.target.closest("[data-hometab]");
      if (ht) { state.homeTab = ht.dataset.hometab; render(); }
      if (e.target.closest("#hr-who-link")) { state.view = "profile"; render(); }
      const cm = e.target.closest("[data-comments]");
      if (cm) loadComments(cm);
      const hv = e.target.closest("[data-hyve]");
      if (hv && hv.dataset.hyve) { state.view = "hyve"; state.arg = hv.dataset.hyve; state.argTitle = hv.textContent.trim(); render(); root.scrollTop = 0; }
      if (e.target.id === "hr-off" || e.target.id === "hr-off2" || e.target.id === "hr-off3") setRetro(false);
      if (e.target.id === "hr-probe") probe(e.target);
      if (e.target.id === "hr-srv-save") {
        const msg = root.querySelector("#hr-srv-msg");
        try {
          await HR_STORE.setServer(root.querySelector("#hr-srv").value);
          if (HR_STORE.isShared() && state.me) {
            // Push the current local layout so the server isn't empty.
            const local = (await browser.storage.local.get("layout:" + state.me.id))["layout:" + state.me.id];
            if (local) await HR_STORE.save(state.me.id, local);
          }
          msg.textContent = HR_STORE.isShared() ? "Opgeslagen ✔ – je profiel wordt nu gedeeld." : "Opgeslagen – alleen lokaal.";
        } catch (err) { msg.textContent = err.message; msg.style.color = "#c00"; }
      }
      if (e.target.id === "hr-copylog") { navigator.clipboard.writeText(JSON.stringify(state.lastLog, null, 2)); e.target.textContent = "Gekopieerd!"; }
      if (e.target.id === "hr-copy") { navigator.clipboard.writeText(JSON.stringify(state.captured, null, 2)); e.target.textContent = "Gekopieerd!"; }
    });
    const pill = document.createElement("button");
    pill.id = "hr-pill";
    pill.textContent = "Terug naar Hyves 2010";
    pill.onclick = () => setRetro(true);
    document.documentElement.appendChild(pill);
    applyToggle();
    if (!state.auth) setBody(`<div class="w8"><div class="s1">${box("Even geduld...", "<p>Hyves Retro wacht tot de nieuwe Hyves je gegevens ophaalt. Ben je niet ingelogd? Kies onderaan de pagina <a id='hr-off2'>Naar de nieuwe Hyves</a>, log in, en kom terug met de oranje knop.</p>")}</div></div>`);
  }
  if (document.body) shell(); else document.addEventListener("DOMContentLoaded", shell, { once: true });

  function setRetro(on) { state.retroOn = on; browser.storage.local.set({ retroOn: on }); applyToggle(); }
  function applyToggle() { document.documentElement.classList.toggle("hr-on", state.retroOn && !!root); }
  const setBody = (h) => { const el = document.getElementById("page-con"); if (el) el.innerHTML = h; };

  async function boot() {
    if (!root) await new Promise((r) => document.addEventListener("DOMContentLoaded", r, { once: true }));
    try { state.me = await api("/v2/account/me"); } catch (e) { console.warn("[hyves-retro]", e); }
    const me = state.me;
    if (me) {
      document.getElementById("hr-who").textContent = me.name || me.firstName;
      if (me.image) document.getElementById("hr-toppic").src = me.image;
      document.getElementById("hr-inbox").textContent = me.unreadNotificationCount || 0;
      api("/v2/friends?limit=50").then((r) => { const n = list(r).length; const b = document.getElementById("hr-friendsbar"); if (b) b.innerHTML = `<a data-go="friends">Vrienden (${n}${r && r.hasNext ? "+" : ""})</a>`; }).catch(() => {});
    }
    render();
  }

  async function render() {
    const titles = { home2: "", person: state.argTitle || "Profiel", hyve: state.argTitle || "Hyve", home: "Overzicht", profile: fullName(state.me), krabbels: "Krabbels", friends: "Vrienden", photos: "Foto's", hyves: "Hyves", discovery: "API-verkenner" };
    root.querySelectorAll("#menu > li[data-go]").forEach((li) => li.classList.toggle("current", li.dataset.go === state.view));
    document.getElementById("hr-crumb").textContent = titles[state.view] || "";
    if (!state.auth) return;
    try {
      let inner;
      if (state.view === "home") inner = await viewHome();
      else if (state.view === "profile") inner = await viewProfile();
      else if (state.view === "krabbels") inner = await viewKrabbels();
      else if (state.view === "discovery") inner = await viewDiscovery();
      else if (state.view === "friends") inner = await viewFriends();
      else if (state.view === "hyves") inner = await viewHyves();
      else if (state.view === "person") inner = await viewPerson(state.arg);
      else if (state.view === "hyve") inner = await viewHyve(state.arg);
      else inner = `<div class="w8"><div class="s1">${box("Binnenkort", "<p>Dit onderdeel is nog niet gebouwd.</p>")}</div></div>`;
      if (state.view === "person" || state.view === "hyve") titles[state.view] = state.argTitle || titles[state.view];
      const extra = state.view === "home" ? state.homeTabsHtml || "" : "";
      if (state.view === "home") { setBody(inner); return; }
      setBody(`<div id="page-con-info"><div style="display:flex;align-items:baseline;gap:22px"><h1>${esc(titles[state.view])}</h1>${extra}</div></div>` + inner);
    } catch (e) {
      setBody(box("Oeps", `<p>${esc(e.message)}</p>`));
    }
  }

  // ---------- pieces ----------
  function commentHtml(c) {
    const imgs = (c.images || []).map((x) => `<li><img src="${esc(x.imageUrl)}" alt=""></li>`).join("");
    return `<div class="buzz-comment">${avatar(c.author, "really-small", false)}<div class="buzz-body">
      <a class="avatar-name"><b>${esc(shortName(c.author))}</b></a> <span class="buzz-content">${text(c.content)}</span>
      ${imgs ? `<ul class="media-list">${imgs}</ul>` : ""}<div class="buzz-actions">${esc(when(c.createdAt))}</div></div></div>`;
  }

  const who = (u) => `<a class="buzz-name" data-profile="${esc(u && (u.profileId || u.id) || "")}">${esc(fullName(u))}</a>`;

  function respectBox(item, p) {
    const ctx = item && item.content && item.content.context;
    const actors = ((ctx && ctx.actors) || []).filter((x) => x.liked);
    if (!p.likeCount && !p.likedByMe) return "";
    const n = p.likeCount || 0;
    const label = p.likedByMe ? (n > 1 ? `Jij en ${n - 1} andere Hyvers respecteren dit` : "Jij respecteert dit") : `${n} Hyver${n === 1 ? "" : "s"} respecteren dit`;
    const pics = actors.slice(0, 8).map((u) => `<a data-profile="${esc(u.profileId)}" title="${esc(shortName(u))}"><img src="${esc(u.imageUrl || "")}" alt="" onerror="this.removeAttribute('src')"></a>`).join("");
    return `<div class="respect-box"><div>&#9733; ${label}</div>${pics ? `<div class="respect-pics">${pics}</div>` : ""}</div>`;
  }

  // Short WieWatWaar-style posts are bold and inline; long posts get a normal-weight preview with "lees verder".
  function postBody(p) {
    const c = p.content || "";
    if (c.length <= 160 && !c.includes("\n")) return `<span class="buzz-content inline">${text(c)}</span>`;
    const cut = c.length > 300 ? c.slice(0, 300).replace(/\s+\S*$/, "") + "…" : c;
    return `<div class="buzz-content long" data-full="${esc(c)}">${text(cut)}${c.length > 300 ? ` <a class="readmore">lees verder</a>` : ""}</div>`;
  }

  function buzzHtml(item) {
    const p = unwrapPost(item);
    const a = p.author || {};
    const imgs = (p.images || []).slice(0, 4).map((x) => `<li><img src="${esc(x.imageUrl)}" alt=""></li>`).join("");
    const where = p.groupName ? ` <span class="buzz-head">in <a data-hyve="${esc(p.groupId)}">${esc(p.groupName)}</a>:</span>` : "";
    const link = p.link ? `<div class="buzz-link">› <a href="${esc(p.link)}" target="_blank" rel="noopener">${esc((p.linkPreview && p.linkPreview.title) || p.link)}</a></div>` : "";
    const more = p.commentCount > 1 ? `<div class="more"><a data-comments="${esc(p.id)}">Bekijk alle ${p.commentCount} reacties</a></div>` : "";
    const comments = p.lastComment ? `<div class="comments-box">${more}${commentHtml(p.lastComment)}</div>` : "";
    return `<div class="buzz-item">${avatar(a, "small", false)}<div class="buzz-body">
      <span class="dot">&#9679;</span> ${who(a)}${where} ${postBody(p)}${link}
      ${imgs ? `<ul class="media-list">${imgs}</ul>` : ""}
      <div class="buzz-actions">${esc(when(p.createdAt))} · <a class="respect-btn">Respect!</a> · <a>Reageer</a></div>
      ${respectBox(item, p)}${comments}
      </div></div>`;
  }

  function scrapHtml(p) {
    const imgs = (p.images || []).map((x) => `<li><img src="${esc(x.imageUrl)}" alt=""></li>`).join("");
    return `<div class="scrap">${avatar(p.author)}<div class="buzz-body">
      <div>${who(p.author)} <span class="buzz-head">krabbelde ${esc(when(p.createdAt))}</span></div>
      <div class="buzz-content">${text(p.content)}</div>${imgs ? `<ul class="media-list">${imgs}</ul>` : ""}
      <div class="buzz-actions"><a class="respect">Respect!</a>, <a>Krabbel terug</a></div></div></div>`;
  }

  const wall = async (id) => { id = id || (state.me && state.me.id); return id ? list(await api("/v2/wall/" + encodeURIComponent(id) + "/posts?limit=20")) : []; };

  // GET /v2/posts/{id}/comments → { items, cursor, hasNext }
  async function loadComments(link) {
    const id = link.dataset.comments;
    link.textContent = "Reacties laden...";
    try {
      let all = [], cursor = null;
      do {
        const r = await api("/v2/posts/" + encodeURIComponent(id) + "/comments?limit=50" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
        all = all.concat(list(r));
        cursor = r && r.hasNext ? r.cursor : null;
      } while (cursor && all.length < 300);
      const body = link.closest(".buzz-body");
      body.querySelectorAll(".buzz-comment").forEach((n) => n.remove());
      link.parentElement.outerHTML = all.map(commentHtml).join("") || "<p>Geen reacties.</p>";
    } catch (e) { link.textContent = "Kon reacties niet laden"; }
  }

  // ---------- views ----------
  async function viewHome() {
    const me = state.me || {};
    const [tl, scraps, groupsR] = await Promise.all([api("/v3/timeline"), wall().catch(() => []), api("/v2/groups?limit=20").catch(() => [])]);
    const items = list(tl);
    const tab = state.homeTab || "all";

    // Verhaal van de dag: 3 most-respected posts
    const top = items.map(unwrapPost).filter((p) => p.content).sort((x, y) => (y.likeCount || 0) - (x.likeCount || 0)).slice(0, 3);
    const story = top.length ? `<div class="box story"><div class="story-h">Verhaal van de dag</div><div class="story-cols">${top.map((p) => `
      <div class="story-col"><div class="story-text">${who(p.author)} ${text((p.content || "").length > 160 ? p.content.slice(0, 160) + "…" : p.content)}</div>
      <div class="story-foot">${avatar(p.author, "really-small", false)}<div>${who(p.author)}<br><span class="story-stats">${p.likeCount || 0} respect, ${p.commentCount || 0} reacties</span></div></div></div>`).join("")}</div></div>` : "";

    // Tab strip
    const tabs = `<ul class="tabstrip">${[["all", "Overzicht"], ["pop", "Populairst"], ["www", "WieWatWaar"], ["photos", "Foto's"], ["krabbels", "Krabbels"], ["hyves", "Netwerken"], ["events", "Events"], ["tips", "Tips"], ["gadgets", "Gadgets"], ["blogs", "Blogs"]].map(([k, t]) =>
      `<li class="${tab === k ? "on" : ""}" data-hometab="${k}">${t}</li>`).join("")}</ul>`;

    const prompts = ["Wat ga je eten?", "Wat doe je?", "Waar ben je?", "Wat ga je vanavond doen?"];
    const www = `<div class="www-panel"><div class="www-hint">Deel direct Youtube-filmpjes: plak de link in het tekstveld!</div>
      <div class="wwdj">${avatar(me, "small", false)}<textarea placeholder="${prompts[new Date().getMinutes() % prompts.length]}" disabled></textarea></div></div>`;

    // Feed: timeline posts + krabbels on my wall, newest first
    let entries = items.map((it) => ({ t: new Date(unwrapPost(it).createdAt), html: buzzHtml(it), it }));
    const scrapEntries = scraps.map((p) => ({ t: new Date(p.createdAt), scrap: true, html: `<div class="buzz-item krabbel-item">${avatar(p.author, "small", false)}<div class="buzz-body">
      ${who(p.author)} heeft ${who(me)} gekrabbeld: <span class="buzz-content inline">&ldquo;${text(p.content)}&rdquo;</span>
      ${(p.images || []).length ? `<ul class="media-list">${p.images.map((x) => `<li><img src="${esc(x.imageUrl)}" alt=""></li>`).join("")}</ul>` : ""}
      <div class="buzz-actions">${esc(when(p.createdAt))}, <a>Reageer</a></div></div></div>` }));
    if (tab === "all") entries = entries.concat(scrapEntries);
    if (tab === "krabbels") entries = scrapEntries;
    if (tab === "www") entries = entries.filter((e) => !unwrapPost(e.it).groupId);
    if (tab === "hyves") entries = entries.filter((e) => unwrapPost(e.it).groupId);
    if (tab === "photos") entries = entries.filter((e) => (unwrapPost(e.it).images || []).length);
    if (["events", "tips", "gadgets", "blogs"].includes(tab)) entries = [{ html: `<p class="soon">Dit onderdeel bestaat (nog) niet in het nieuwe Hyves.</p>` }];
    if (tab === "pop") entries.sort((x, y) => { const px = unwrapPost(x.it), py = unwrapPost(y.it); return (py.likeCount + py.commentCount) - (px.likeCount + px.commentCount); });
    else if (entries[0] && entries[0].t) entries.sort((x, y) => y.t - x.t);
    const feed = `<div class="feed">${entries.length ? entries.map((e) => e.html).join("") : "<p>Nog geen nieuws.</p>"}</div>`;

    // Right column
    const groups = list(groupsR);
    const msgs = box(`<span class="tri">&#9660;</span> &#9993; Nieuwe berichten`, `
      <p>Je hebt <a>${me.unreadNotificationCount || 0} nieuwe melding(en)</a></p>
      ${scraps.length ? `<p>Je hebt <a data-go="krabbels">${scraps.length} krabbel(s)</a> op je profiel</p>` : ""}
      <p class="go"><a data-go="profile">› Bekijk je profiel &amp; nieuwste krabbels</a></p>`, { cls: "side" });
    const days = (d) => { const n = new Date(); const t = new Date(n.getFullYear(), d.getMonth(), d.getDate()); if (t < new Date(n.getFullYear(), n.getMonth(), n.getDate())) t.setFullYear(n.getFullYear() + 1); return Math.round((t - new Date(n.getFullYear(), n.getMonth(), n.getDate())) / 86400000); };
    const dayLabel = (n) => n === 0 ? "vandaag" : n === 1 ? "morgen" : n < 7 ? new Date(Date.now() + n * 86400000).toLocaleDateString("nl-NL", { weekday: "long" }) : "over " + n + " dagen";
    const bd = me.dateOfBirth ? new Date(me.dateOfBirth) : null;
    const cal = box(`<span class="tri">&#9660;</span> &#128197; Kalender`, `<h4>Verjaardagen</h4>
      ${bd ? `<table class="cal"><tr><td class="d">${dayLabel(days(bd))}</td><td>${who(me)} wordt ${new Date().getFullYear() - bd.getFullYear() + (days(bd) > 0 && new Date(new Date().getFullYear(), bd.getMonth(), bd.getDate()) < new Date() ? 1 : 0)}</td></tr></table>` : ""}
      <p class="hr-meta">Het nieuwe Hyves deelt geen verjaardagen van vrienden.</p>`, { cls: "side" });
    const nets = groups.length ? box(`<span class="tri">&#9660;</span> Mijn netwerken`, groups.slice(0, 6).map(hyveRow).join("") + `<div class="more"><a data-go="hyves">Alle netwerken</a></div>`, { cls: "side" }) : "";
    const tip = box("&#9733; Hyves Tip", "<p>Wist je dat je je profiel kunt pimpen? Ga naar <a data-go=\"profile\">Mijn profiel</a> en klik op <b>Pimp je profiel</b> om gadgets toe te voegen.</p>", { cls: "yellow" });

    setStats(items.length, scraps.length);
    state.homeTabsHtml = "";
    return `<div class="w8 home"><div class="s1">${story}${tabs}${www}${feed}</div><div class="s2 wide">${msgs}${cal}${nets}${tip}</div></div>`;
  }

  function setStats(posts, scraps) {
    const el = document.getElementById("hr-stats");
    if (el) el.innerHTML = `<li><em>${posts}</em> berichten in je tijdlijn</li><li><em>${scraps}</em> krabbels</li>`;
  }

  // Profile pages are built from gadgets (widgets.js). ctx = data + helpers the gadgets may use.
  function gadgetCtx(u, own) {
    const id = u.id || u.profileId;
    let sc, fr, gr, im;
    return {
      u, isOwn: own, esc, text, avatar, who, shortName, scrapHtml, friendCard, hyveRow,
      scraps: () => (sc = sc || wall(id).catch(() => [])),
      friends: () => (fr = fr || (own ? api("/v2/friends?limit=50").then((r) => list(r).map(friendOf)) : Promise.resolve([]))),
      groups: () => (gr = gr || (own ? api("/v2/groups?limit=20").then(list) : Promise.resolve([]))),
      myImages: () => (im = im || Promise.all([wall(id).catch(() => []), own ? api("/v3/timeline").then(list).catch(() => []) : []])
        .then(([w, tl]) => [...tl.map(unwrapPost).filter((p) => p.author && p.author.profileId === id), ...w.filter((p) => p.author && p.author.profileId === id)]
          .flatMap((p) => (p.images || []).map((x) => x.imageUrl)))),
      rerender: () => render(),
    };
  }
  async function viewProfile() {
    return HR_WIDGETS.renderProfile(gadgetCtx(state.me || {}, true));
  }

  async function viewKrabbels() {
    const scraps = await wall();
    return `<div class="w8"><div class="s1">${box(`Krabbels (${scraps.length})`, scraps.length ? scraps.map(scrapHtml).join("") : "<p>Nog geen krabbels.</p>")}</div>
      <div class="s2">${box("Over krabbels", "<p>Krabbels zijn berichten die vrienden op je profiel achterlaten.</p>", { cls: "yellow" })}</div></div>`;
  }

  // Friends: GET /v2/friends?limit=20 (+ requests in/out)
  // Friend items: { id (friendship), friendUserId, firstName, middleName, lastName, username, image, mutualFriendsCount }
  const friendOf = (f) => ({ ...f, profileId: f.friendUserId || f.profileId || f.userId, imageUrl: f.image || f.imageUrl });
  const friendCard = (u) => `<div class="avatar"><a data-profile="${esc(u.profileId)}" title="${esc(fullName(u))}"><img src="${esc(pic(u))}" alt="" onerror="this.removeAttribute('src')"></a>
    <p class="avatar-name"><a data-profile="${esc(u.profileId)}">${esc(fullName(u))}</a></p>${u.mutualFriendsCount ? `<p class="avatar-name" style="color:#888">${u.mutualFriendsCount} gezamenlijk</p>` : ""}</div>`;
  async function viewFriends() {
    let all = [], cursor = null;
    do {
      const r = await api("/v2/friends?limit=50" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : ""));
      all = all.concat(list(r));
      cursor = r && r.hasNext ? r.cursor : null;
    } while (cursor && all.length < 500);
    const inc = await api("/v2/friends/requests?direction=incoming&limit=10").catch(() => []);
    const friends = all.map(friendOf);
    const reqs = list(inc).map(friendOf);
    const grid = (arr) => `<div class="hr-grid">${arr.map(friendCard).join("")}</div>`;
    return `<div class="w8"><div class="s1">${box(`Mijn vrienden (${friends.length})`, friends.length ? grid(friends) : "<p>Nog geen vrienden.</p>")}</div>
      <div class="s2">${box("Vriendschapsverzoeken", reqs.length ? grid(reqs) : "<p>Geen nieuwe verzoeken.</p>")}</div></div>`;
  }

  // Hyves (groups): GET /v2/groups?limit=20, /v2/groups/sponsored, /v2/groups/{id}
  const hyveRow = (g) => `<div class="hyve-item"><img src="${esc(g.imageUrl || g.image || "")}" alt="" onerror="this.removeAttribute('src')">
    <div style="flex:1;min-width:0"><a data-hyve="${esc(g.id)}"><b>${esc(g.name)}</b></a>
    <div class="hr-meta">${g.memberCount != null ? esc(g.memberCount) + " leden" : ""}${g.isOwner ? " · beheerder" : g.member ? " · lid" : ""}</div>
    ${g.description ? `<div class="hyve-desc">${esc(g.description.length > 140 ? g.description.slice(0, 140) + "…" : g.description)}</div>` : ""}</div></div>`;
  async function viewHyves() {
    const [mine, featured] = await Promise.all([api("/v2/groups?limit=50"), api("/v2/groups/sponsored?limit=10").catch(() => [])]);
    return `<div class="w8"><div class="s1">${box("Hyves", list(mine).map(hyveRow).join("") || "<p>Geen hyves gevonden.</p>")}</div>
      <div class="s2">${box("Uitgelicht", list(featured).map(hyveRow).join("") || "<p>&nbsp;</p>", { cls: "yellow" })}</div></div>`;
  }
  async function viewHyve(id) {
    const g = await api("/v2/groups/" + encodeURIComponent(id));
    state.argTitle = g.name || state.argTitle;
    const tl = list(await api("/v3/timeline")).filter((it) => unwrapPost(it).groupId === id);
    const banner = g.banner ? `<img class="hr-banner" src="${esc(g.banner)}" alt="">` : "";
    const loc = g.location && g.location.label;
    return `${banner}<div class="w8"><div class="s0">${box("Hyve", `<div style="text-align:center"><img src="${esc(g.image || g.imageUrl || "")}" style="width:180px;border:1px solid #c2d5e9;padding:2px"></div>
      <table class="hr-tbl"><tr><th>Leden</th><td>${esc(g.memberCount ?? "")}</td></tr>${loc ? `<tr><th>Plaats</th><td>${esc(loc)}</td></tr>` : ""}<tr><th>Status</th><td>${g.isOwner ? "Beheerder" : g.member ? "Lid" : "Geen lid"}</td></tr></table>`)}</div>
      <div class="s1">${g.description ? box("Over deze hyve", `<p class="buzz-content">${text(g.description)}</p>`) : ""}${box("Recente berichten (uit je tijdlijn)", tl.map(buzzHtml).join("") || "<p>Geen recente berichten in je tijdlijn.</p>")}</div></div>`;
  }

  // Someone else's profile: GET /v2/account/{id} + wall
  async function viewPerson(id) {
    const u = await api("/v2/account/" + encodeURIComponent(id));
    u.id = u.id || id;
    state.argTitle = fullName(u);
    return HR_WIDGETS.renderProfile(gadgetCtx(u, false));
  }

  // ---------- API explorer ----------
  async function probe(btn) {
    btn.textContent = "Bezig...";
    const save = async (path) => {
      try {
        const r = await fetch(API + path, { headers: { Authorization: state.auth, Accept: "application/json" } });
        const body = await r.text();
        state.captured["GET " + path] = { status: r.status, body: body.slice(0, 20000) };
        try { return JSON.parse(body); } catch (e) { return null; }
      } catch (e) { state.captured["GET " + path] = { status: 0, body: String(e) }; return null; }
    };
    await save("/v2/friends?limit=20");
    await save("/v2/friends/requests?direction=incoming&limit=4");
    await save("/v2/groups?limit=20");
    await save("/v2/groups/sponsored?limit=20");
    await save("/v2/account/me");
    const tl = await save("/v3/timeline");
    const first = list((tl && tl.result) || {})[0];
    if (first && first.postId) { await save("/v3/posts/" + first.postId); await save("/v2/posts/" + first.postId + "/comments"); }
    render();
  }
  async function viewDiscovery() {
    const log = await browser.runtime.sendMessage({ type: "getWriteLog" }).catch(() => []);
    const logHtml = (log || []).length
      ? `<pre>${esc((log || []).map((l) => `${l.time.slice(11, 19)}  ${l.method} ${l.url}  → ${l.status ?? "…"}\n    ${l.body || "(geen body)"}`).join("\n\n"))}</pre>
         <p><button id="hr-copylog">Kopieer log</button></p>`
      : "<p><i>Nog niets vastgelegd. Doe iets in de nieuwe Hyves (respect, reactie, krabbel) en kom terug.</i></p>";
    const logBox = box("Actie-logger", `<p>Hier verschijnt elke actie die de nieuwe Hyves naar de API stuurt (geen gewone pagina-verzoeken).</p>${logHtml}`);
    state.lastLog = log;
    const items = Object.keys(state.captured).sort().map((k) => {
      const c = state.captured[k];
      let pretty = c.body;
      try { pretty = JSON.stringify(JSON.parse(c.body), null, 2); } catch (e) {}
      return `<details><summary>${esc(k)} <small>(${c.status})</small></summary><pre>${esc(pretty.slice(0, 6000))}</pre></details>`;
    }).join("");
    const srv = box("Layout-server (Pimp je profiel delen)", `<p>Vul het adres van je layouts.php in, bijv. <code>https://jouwsite.nl/hyves/api/layouts.php</code>. Leeg = alleen in deze browser.</p>
      <p><input id="hr-srv" style="width:70%" value="${esc(HR_STORE.getServer())}" placeholder="https://..."> <button id="hr-srv-save">Opslaan</button> <span id="hr-srv-msg" class="hr-meta"></span></p>
      <p class="hr-meta">Bij opslaan stuurt de add-on je Hyves-token mee naar deze server, zodat die kan controleren dat het echt jouw profiel is. Gebruik alleen een server die je vertrouwt.</p>`);
    return srv + logBox + box("API-verkenner", `<p>Token: <b>${state.auth ? "gevonden ✔" : "nog niet gevonden ✘"}</b></p>
      <p><button id="hr-probe">Haal API-gegevens op</button> <button id="hr-copy">Kopieer alles als JSON</button></p>${items || "<p><i>Nog niets opgehaald.</i></p>"}`);
  }
})();
