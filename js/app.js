(function () {
  const D = window.ARIRANG;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const state = {
    lang: localStorage.getItem("arirang-lang") || "ko",
    room: "intro",
    track: 0,
    playing: false,
    ctx: null,
    timer: null,
    quizI: 0,
    quizScore: 0,
    region: "jindo"
  };

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const MELODY = {
    bonjo: [
      67, 69, 72, 74, 76, 74, 72, 69, 67, 69, 72, 69, 67,
      67, 69, 72, 74, 76, 79, 76, 74, 72, 69, 72, 69, 67
    ],
    jindo: [
      72, 74, 76, 79, 76, 74, 72, 69, 72, 74, 76, 74, 72,
      67, 69, 72, 74, 76, 74, 72, 69, 67, 69, 72, 69, 67
    ],
    jeongseon: [
      64, 67, 69, 72, 69, 67, 64, 62, 64, 67, 69, 67, 64,
      67, 69, 72, 74, 72, 69, 67, 64, 67, 69, 67, 64
    ],
    miryang: [
      72, 76, 79, 76, 72, 69, 72, 76, 74, 72, 69, 67,
      67, 69, 72, 76, 79, 76, 74, 72, 69, 72, 69, 67
    ]
  };

  function t(key) {
    return (D.i18n[state.lang] && D.i18n[state.lang][key]) || D.i18n.ko[key] || key;
  }

  function applyI18n() {
    $$("[data-i18n]").forEach((el) => {
      el.textContent = t(el.dataset.i18n);
    });
    $$(".lang button").forEach((b) => b.classList.toggle("is-active", b.dataset.lang === state.lang));
    document.documentElement.lang = state.lang === "en" ? "en" : "ko";
    renderStory();
    renderInstruments();
    renderRegions();
    renderArchive();
    renderQuiz();
    updateTrackLabel();
  }

  function setLang(lang) {
    state.lang = lang;
    localStorage.setItem("arirang-lang", lang);
    applyI18n();
  }

  function markVisit(room) {
    const visits = JSON.parse(localStorage.getItem("arirang-visits") || "[]");
    if (!visits.includes(room)) visits.push(room);
    localStorage.setItem("arirang-visits", JSON.stringify(visits));
    renderProgress();
  }

  function go(room) {
    if (!D.rooms.includes(room)) room = "intro";
    state.room = room;
    $$(".view").forEach((v) => v.classList.toggle("is-active", v.id === "view-" + room));
    $$(".side-link, .top-nav a, .room-tabs a, .menu-drawer a[data-room]").forEach((a) => {
      a.classList.toggle("is-active", a.dataset.room === room);
    });
    document.body.classList.toggle("is-gallery", room !== "intro");
    $$(".scroll-dots i").forEach((dot, i) => dot.classList.toggle("is-on", D.rooms[i] === room));
    $(".stage")?.scrollTo({ top: 0, behavior: "smooth" });
    history.replaceState(null, "", "#" + room);
    markVisit(room);
    closeMenus();
  }

  function closeMenus() {
    $(".sidebar")?.classList.remove("is-open");
    $(".menu-drawer")?.classList.remove("is-open");
    $(".backdrop")?.classList.remove("is-open");
  }

  function renderStory() {
    const root = $("#story-root");
    if (!root) return;
    const chapters = D.story[state.lang];
    root.innerHTML = chapters.map((ch) => `
      <article class="chapter">
        <div class="chapter-num">${ch.num}</div>
        <h2>${ch.title}</h2>
        ${ch.body.map((p) => `<p>${p}</p>`).join("")}
        ${ch.quote ? `<blockquote class="quote">${ch.quote}</blockquote>` : ""}
      </article>
    `).join("");
  }

  function renderInstruments() {
    const root = $("#inst-root");
    if (!root) return;
    root.innerHTML = D.instruments[state.lang].map((it) => `
      <article class="inst"><h3>${it.t}</h3><p>${it.p}</p></article>
    `).join("");
  }

  function renderRegions() {
    const pins = $("#pins");
    const chips = $("#region-chips");
    const card = $("#region-card");
    if (!pins || !chips || !card) return;
    const list = D.regions[state.lang];
    const cur = list.find((r) => r.id === state.region) || list[1];
    pins.innerHTML = list.map((r) => `
      <button class="pin ${r.id === state.region ? "is-on" : ""}" data-id="${r.id}" style="top:${r.pin.top};left:${r.pin.left}">
        <i></i><span>${r.name}</span>
      </button>
    `).join("");
    chips.innerHTML = list.map((r) => `
      <button class="chip ${r.id === state.region ? "is-on" : ""}" data-id="${r.id}">${r.name}</button>
    `).join("");
    card.innerHTML = `
      <div class="region-meta">${cur.place}</div>
      <h3>${cur.name}</h3>
      ${cur.body.map((p) => `<p>${p}</p>`).join("")}
      <button class="framed" data-listen="${cur.id}" type="button">${t("listen")} ›</button>
    `;
    [...pins.querySelectorAll("[data-id]"), ...chips.querySelectorAll("[data-id]")].forEach((el) => {
      el.addEventListener("click", () => {
        state.region = el.dataset.id;
        renderRegions();
      });
    });
    card.querySelector("[data-listen]")?.addEventListener("click", () => {
      const i = D.tracks.findIndex((tr) => tr.id === cur.id);
      if (i >= 0) { state.track = i; play(true); }
    });
  }

  function renderArchive() {
    const root = $("#archive-root");
    if (!root) return;
    const items = D.archive[state.lang];
    root.innerHTML = items.map((it, i) => `
      <button class="archive-card" data-i="${i}">
        <div class="thumb"></div>
        <div class="body">
          <div class="tag">${it.tag}</div>
          <h3>${it.t}</h3>
          <p>${it.p}</p>
        </div>
      </button>
    `).join("");
    root.querySelectorAll(".archive-card").forEach((btn) => {
      btn.addEventListener("click", () => openLightbox(items[+btn.dataset.i]));
    });
  }

  function openLightbox(item) {
    const box = $("#lightbox");
    $("#lightbox-title").textContent = item.t;
    $("#lightbox-tag").textContent = item.tag;
    $("#lightbox-body").textContent = item.p;
    box.classList.add("is-open");
  }

  function renderQuiz() {
    const root = $("#quiz-root");
    if (!root) return;
    const qs = D.quiz[state.lang];
    if (state.quizI >= qs.length) {
      root.innerHTML = `<p class="quiz-q">${state.lang === "ko"
        ? `학습을 마쳤습니다. ${qs.length}문항 중 ${state.quizScore}문항을 맞혔습니다.`
        : `You finished. ${state.quizScore} of ${qs.length} correct.`}</p>
        <button class="framed" id="quiz-retry" type="button">${state.lang === "ko" ? "다시 풀기" : "Try again"}</button>`;
      $("#quiz-retry")?.addEventListener("click", () => {
        state.quizI = 0; state.quizScore = 0; renderQuiz();
      });
      return;
    }
    const q = qs[state.quizI];
    root.innerHTML = `
      <p class="muted">${state.quizI + 1} / ${qs.length}</p>
      <p class="quiz-q">${q.q}</p>
      <div class="choices">
        ${q.a.map((opt, i) => `<button class="choice" data-i="${i}">${opt}</button>`).join("")}
      </div>
    `;
    root.querySelectorAll(".choice").forEach((btn) => {
      btn.addEventListener("click", () => {
        const i = +btn.dataset.i;
        const right = i === q.c;
        if (right) state.quizScore += 1;
        btn.classList.add(right ? "is-right" : "is-wrong");
        root.querySelectorAll(".choice")[+q.c].classList.add("is-right");
        setTimeout(() => { state.quizI += 1; renderQuiz(); }, 650);
      });
    });
  }

  function renderProgress() {
    const root = $("#progress-root");
    if (!root) return;
    const visits = JSON.parse(localStorage.getItem("arirang-visits") || "[]");
    const names = {
      ko: { intro: "소개", story: "이야기", music: "음악", regions: "지역", archive: "자료", participate: "참여" },
      en: { intro: "Intro", story: "Story", music: "Music", regions: "Regions", archive: "Archive", participate: "Join" }
    };
    root.innerHTML = D.rooms.map((r) =>
      `<span class="pill ${visits.includes(r) ? "done" : ""}">${names[state.lang][r]}</span>`
    ).join("");
  }

  function ensureCtx() {
    if (!state.ctx) state.ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (state.ctx.state === "suspended") state.ctx.resume();
    return state.ctx;
  }

  function pluck(ctx, freq, when, dur, gain) {
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc2.type = "sine";
    osc.frequency.setValueAtTime(freq, when);
    osc2.frequency.setValueAtTime(freq * 2.02, when);
    f.type = "lowpass";
    f.frequency.setValueAtTime(1400, when);
    f.frequency.exponentialRampToValueAtTime(500, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(gain, when + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(f);
    osc2.connect(f);
    f.connect(g);
    g.connect(ctx.destination);
    osc.start(when); osc2.start(when);
    osc.stop(when + dur); osc2.stop(when + dur);
  }

  function playMelody() {
    const ctx = ensureCtx();
    const track = D.tracks[state.track];
    const notes = MELODY[track.id] || MELODY.bonjo;
    const step = track.tempo;
    const now = ctx.currentTime + 0.05;
    notes.forEach((n, i) => {
      pluck(ctx, midi(n), now + i * step, step * 2.2, 0.09);
    });
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      if (state.playing) playMelody();
    }, notes.length * step * 1000 + 400);
  }

  function play(on) {
    state.playing = on;
    $("#play-btn")?.setAttribute("aria-pressed", on ? "true" : "false");
    $("#play-icon").innerHTML = on
      ? '<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>'
      : '<polygon points="7,5 19,12 7,19"/>';
    if (on) playMelody();
    else clearTimeout(state.timer);
    updateTrackLabel();
  }

  function updateTrackLabel() {
    const tr = D.tracks[state.track];
    $("#track-name").textContent = tr[state.lang];
  }

  function playTone(midiNote) {
    const ctx = ensureCtx();
    pluck(ctx, midi(midiNote), ctx.currentTime, 1.1, 0.12);
  }

  function saveVerse() {
    const text = $("#verse-input")?.value.trim();
    if (!text) return;
    localStorage.setItem("arirang-verse", text);
    $("#verse-saved").textContent = state.lang === "ko" ? "이 기기에 남겨 두었습니다." : "Saved on this device.";
  }

  function saveBook() {
    const name = $("#book-name")?.value.trim() || (state.lang === "ko" ? "손님" : "Visitor");
    const msg = $("#book-msg")?.value.trim();
    if (!msg) return;
    const books = JSON.parse(localStorage.getItem("arirang-book") || "[]");
    books.unshift({ name, msg, at: new Date().toISOString() });
    localStorage.setItem("arirang-book", JSON.stringify(books.slice(0, 40)));
    $("#book-msg").value = "";
    renderBook();
  }

  function renderBook() {
    const root = $("#book-root");
    if (!root) return;
    const books = JSON.parse(localStorage.getItem("arirang-book") || "[]");
    root.innerHTML = books.length
      ? books.map((b) => `<div class="entry"><strong></strong><p></p><span></span></div>`).join("")
      : `<p class="muted">${state.lang === "ko" ? "첫 방명록을 남겨 주세요." : "Be the first to write."}</p>`;
    $$(".entry", root).forEach((el, i) => {
      el.querySelector("strong").textContent = books[i].name;
      el.querySelector("p").textContent = books[i].msg;
      el.querySelector("span").textContent = books[i].at.slice(0, 10);
    });
  }

  function bind() {
    $$("[data-room]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        go(a.dataset.room);
      });
    });
    $("#cta-start")?.addEventListener("click", (e) => {
      e.preventDefault();
      go("story");
    });
    $$(".lang button").forEach((b) => b.addEventListener("click", () => setLang(b.dataset.lang)));
    $("#hamburger")?.addEventListener("click", () => {
      const drawer = $(".menu-drawer");
      if (drawer.classList.contains("is-open")) {
        closeMenus();
        return;
      }
      drawer.classList.add("is-open");
      $(".backdrop").classList.add("is-open");
    });
    $("#drawer-close")?.addEventListener("click", closeMenus);
    window.addEventListener("hashchange", () => {
      const room = (location.hash || "#intro").slice(1);
      if (D.rooms.includes(room) && room !== state.room) go(room);
    });
    $(".backdrop")?.addEventListener("click", closeMenus);
    $("#play-btn")?.addEventListener("click", () => play(!state.playing));
    $("#next-btn")?.addEventListener("click", () => {
      state.track = (state.track + 1) % D.tracks.length;
      updateTrackLabel();
      if (state.playing) play(true);
    });
    $("#to-top")?.addEventListener("click", () => $(".stage").scrollTo({ top: 0, behavior: "smooth" }));
    $$(".note").forEach((n) => n.addEventListener("click", () => {
      $$(".note").forEach((x) => x.classList.remove("is-on"));
      n.classList.add("is-on");
      playTone(+n.dataset.midi);
    }));
    $("#verse-save")?.addEventListener("click", saveVerse);
    $("#book-save")?.addEventListener("click", saveBook);
    $("#lightbox-close")?.addEventListener("click", () => $("#lightbox").classList.remove("is-open"));
    $("#lightbox")?.addEventListener("click", (e) => {
      if (e.target.id === "lightbox") e.target.classList.remove("is-open");
    });
    $$(".scroll-dots i").forEach((dot) => {
      dot.addEventListener("click", () => go(dot.dataset.room));
    });

    const saved = localStorage.getItem("arirang-verse");
    if (saved && $("#verse-input")) $("#verse-input").value = saved;

    $(".stage")?.addEventListener("scroll", () => {
      $("#to-top").style.opacity = $(".stage").scrollTop > 200 ? "1" : "0.55";
    });
  }

  function boot() {
    bind();
    applyI18n();
    renderBook();
    renderProgress();
    const hash = (location.hash || "#intro").slice(1);
    go(D.rooms.includes(hash) ? hash : "intro");
    setTimeout(() => $(".curtain")?.classList.add("is-gone"), 1200);
  }

  document.addEventListener("DOMContentLoaded", boot);
})();
