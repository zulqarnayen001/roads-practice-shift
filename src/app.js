/* ROADS practice shift: engine and script.
   Everything the learner sees and hears is driven from here. Words live in lines.js. */
(function () {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const stage = $("#stage"), sceneEl = $("#scene"), mon = $("#monitor"), bar = $("#bar");
  const LINES = window.LINES, R = window.ROADS;
  const params = new URLSearchParams(location.search);

  /* ---------------- settings ---------------- */
  const P = { cc: true, sound: true, rm: matchMedia("(prefers-reduced-motion: reduce)").matches };
  const setRm = (v) => { P.rm = v; document.body.classList.toggle("rm", v); };
  setRm(P.rm);

  /* ---------------- stage scaling ---------------- */
  let SCALE = 1;
  const frame = $("#frame");
  function fit() { SCALE = Math.min(innerWidth / 1280, innerHeight / 780); frame.style.transform = `translate(-50%,-50%) scale(${SCALE})`; }
  addEventListener("resize", fit); fit();

  /* ---------------- media paths ---------------- */
  const IMG = (k) => `assets/img/${k}.webp`, VID = (k) => `assets/video/${k}.mp4`, VO = (id) => `assets/vo/${id}.mp3`, SFX = (k) => `assets/sfx/${k}.mp3`;
  const VIDEOS = window.VIDEOS || {};
  const ALT = {
    ridge: "Night. Across a dark lake, a line of wildfire burns on the far shore under a column of smoke.",
    title: "Dawn over northern forest and lakes, with two smoke columns on the horizon.",
    ops: "An operations room at dawn. A tired duty officer sits at her desk with two monitors and a paper map.",
    priya: "Priya, the night duty officer, holds out a folded note toward you, her bag on her shoulder.",
    note: "A yellow handover note on the desk beside a cold coffee and a pen.",
    deskpov: "Your desk: a monitor, keyboard, radio and desk phone, with smoke on the horizon through the window.",
    phone: "The desk phone, its red light blinking.",
    marc: "Marc, a CIFFC duty officer with a headset, at his desk in front of wall screens.",
    dana: "Dana from fire operations points at a wall map.",
    apron: "A wildland fire crew in yellow shirts walks off a small plane onto the airport apron.",
    apron_empty: "An empty airport apron at dusk. A crew bus waits with its lights on.",
    ray: "Ray, a crew lead, on the phone in the crew warehouse while firefighters pack gear.",
    debrief: "Morning light over a burned hillside, with fire crews working the line by a lake.",
  };

  /* ---------------- abort control ---------------- */
  class Abort extends Error {}
  let ctl = new AbortController();
  const sig = () => ctl.signal;
  function guard(executor) {
    const s = sig();
    return new Promise((res, rej) => {
      if (s.aborted) return rej(new Abort());
      let cleanup = () => {};
      const onAbort = () => { cleanup(); rej(new Abort()); };
      s.addEventListener("abort", onAbort, { once: true });
      cleanup = executor((v) => { s.removeEventListener("abort", onAbort); res(v); }) || (() => {});
    });
  }
  /* Every timer in the script runs on a clock that stops while the player is paused. */
  let PAUSED = false;
  function after(ms, fn) {
    let left = ms, last = performance.now();
    const id = setInterval(() => { const now = performance.now(); if (!PAUSED) left -= now - last; last = now; if (left <= 0) { clearInterval(id); fn(); } }, 25);
    return () => clearInterval(id);
  }
  const wait = (ms) => guard((done) => after(ms, done));
  /* wait for a ROADS event matching fn */
  const until = (fn) => guard((done) => { const off = R.on((e) => { if (fn(e)) { off(); done(e); } }); return off; });
  /* wait for an engine UI signal */
  const bus = new EventTarget();
  const signal = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
  const ui = (name) => guard((done) => { const h = (e) => { bus.removeEventListener(name, h); done(e.detail); }; bus.addEventListener(name, h); return () => bus.removeEventListener(name, h); });

  /* intercepts: block a ROADS default action and hand it to the script */
  let INT = {}, BLOCK = {};
  /* While a line is playing, learner clicks on the practice screen wait: the chapter is not listening yet,
     and an action taken then would slip past the step that checks it. Scripted clicks (Watch) still go through. */
  let LISTEN = 0, SCRIPTED = false;
  const sys = (fn) => { SCRIPTED = true; try { return fn(); } finally { SCRIPTED = false; } };
  R.before = (e) => {
    if (LISTEN > 0 && !SCRIPTED) { R.toast("One moment. Your turn comes right after this.", "info"); return false; }
    const i = INT[e.t];
    if (i && (!i.cond || i.cond(e))) { delete INT[e.t]; i.done(e); return false; }
    const b = BLOCK[e.t];
    if (b) return b(e);
  };
  const intercept = (t, cond) => guard((done) => { INT[t] = { cond, done }; return () => { if (INT[t] && INT[t].done === done) delete INT[t]; }; });

  /* ---------------- audio ---------------- */
  const music = new Audio(), voice = new Audio(), ambA = new Audio(), ambB = new Audio(), ringA = new Audio(SFX("ring"));
  [ambA, ambB].forEach((a) => (a.loop = true));
  ringA.loop = true;
  music.loop = true;
  let ambCur = ambA, musicVol = 0, ducked = false;
  const fades = new Map();
  function fade(a, to, ms = 900) {
    clearInterval(fades.get(a));
    if (!P.sound) { a.volume = 0; return; }
    const from = a.volume, t0 = performance.now();
    if (to > 0 && a.paused) a.play().catch(() => {});
    const id = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / ms);
      a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k >= 1) { clearInterval(id); if (to === 0) a.pause(); }
    }, 40);
    fades.set(a, id);
  }
  function setMusic(v) { musicVol = v; if (!music.src) music.src = SFX("music"); fade(music, ducked ? v * 0.45 : v, 1400); }
  function amb(k, v = 0.28) {
    const next = ambCur === ambA ? ambB : ambA;
    fade(ambCur, 0, 1200);
    if (!k) return;
    next.src = SFX("amb_" + k); next.volume = 0; ambCur = next;
    fade(next, v, 1400);
  }
  function sfx(k, v = 0.6) { if (!P.sound) return; const a = new Audio(SFX(k)); a.volume = v; a.play().catch(() => {}); }
  function stopAll() { voice.pause(); ringA.pause(); }

  /* ---------------- captions / bar ---------------- */
  const SPK = {
    nar: { name: "Narrator" },
    priya: { name: "Priya Nair", role: "Night duty officer", face: "priya" },
    marc: { name: "Marc", role: "CIFFC duty officer", face: "marc", phone: true },
    dana: { name: "Dana", role: "Fire operations", face: "dana" },
    ray: { name: "Ray", role: "Crew lead, SK base", face: "ray", phone: true },
    you: { name: "You", role: "Day duty officer" },
  };
  const narIcon = '<div class="nar"><svg viewBox="0 0 24 24"><path fill="#f5efe2" d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11Z"/></svg></div>';
  let task = null, lastLine = null;
  const transcript = [];
  function whoHTML(spk) {
    const s = SPK[spk] || SPK.nar;
    const pic = s.face ? `<img src="${IMG("face_" + s.face)}" alt="">` : narIcon;
    return `${pic}<div class="who-name">${s.name}${s.role ? `<span>${s.role}</span>` : ""}${s.phone ? '<span class="ph">On the phone</span>' : ""}</div>`;
  }
  function showBar(film) { bar.classList.toggle("film", !!film); bar.classList.add("on"); }
  function hideBar() { bar.classList.remove("on"); }
  function caption(spk, text) {
    $("#who").innerHTML = whoHTML(spk);
    $("#capText").innerHTML = escH(text);
    $("#barBtns").innerHTML = "";
    bar.classList.remove("task");
    bar.classList.toggle("nocc", !P.cc);
  }
  const escH = (s) => String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  /* a persistent task line with buttons */
  function setTask(t) { task = t; drawTask(); }
  function drawTask() {
    if (!task) return;
    $("#who").innerHTML = whoHTML("nar");
    $("#capText").innerHTML = `<span class="tasklabel">${task.label || "Your task"}</span>${escH(task.text)}${task.nudge ? `<span class="nudge">${escH(task.nudge)}</span>` : ""}`;
    const b = $("#barBtns");
    b.innerHTML = "";
    (task.buttons || []).forEach((x) => {
      const el = document.createElement("button");
      el.className = "btn " + (x.cls || "ghost");
      el.textContent = x.label;
      el.onclick = x.fn;
      b.appendChild(el);
    });
    bar.classList.add("task");
    bar.classList.remove("nocc");
    showBar(false);
  }
  function nudge(text, pulse) {
    if (!task) return;
    task.nudge = text;
    drawTask();
    if (pulse) { const s = $("#barBtns .btn"); s && s.classList.add("pulse"); }
  }
  function clearTask() { task = null; }

  /* say a line: voice + caption; resolves when it ends, after a short beat so lines never run into each other.
     The player can replay or skip the line that is playing (curLine). */
  let curLine = null, chSaid = 0;
  /* lines recorded faster than about 165 words a minute play a little slower (pitch is kept) */
  const RATE = {"a2": 0.88, "a3b": 0.97, "a4": 0.95, "b1": 0.91, "b3": 0.91, "b6": 0.94, "b8": 0.89, "b10": 0.93, "c6": 0.92, "d0": 0.88, "d1cx": 0.88, "d1marc2": 0.88, "d2": 0.94, "d3a": 0.88, "d3dup": 0.88, "d5b": 0.96, "d5bad": 0.96, "e2": 0.88, "z1": 0.88, "z2": 0.91};
  const gapFor = (text, opts) => opts.gap ?? (opts.keep ? 350 : (opts.film ? 1100 : 750) + Math.min(650, text.length * 3));
  function say(id, opts = {}) {
    const L = LINES[id];
    if (!L) return Promise.resolve();
    const [spk, text] = L;
    lastLine = id;
    chSaid++;
    transcript.push([spk, text]);
    renderTranscript();
    caption(spk, text);
    showBar(opts.film);
    duck(true);
    LISTEN++;
    $("#monitor").classList.add("listening");
    let locked = true;
    const unlock = () => { if (!locked) return; locked = false; LISTEN = Math.max(0, LISTEN - 1); if (!LISTEN) $("#monitor").classList.remove("listening"); };
    return guard((done) => {
      let fin = false, stopGap = null, stopEst = null;
      const me = { id, text, t0: performance.now() };
      curLine = me;
      const finish = () => { stopGap = null; unlock(); if (curLine === me) curLine = null; setTimeout(() => { if (task && !opts.keep) drawTask(); }, 50); done(); };
      const end = (now) => {
        if (fin) return; fin = true;
        stopEst && stopEst();
        voice.onended = null; voice.onerror = null;
        duck(false);
        me.spoken = true;
        const g = now ? 0 : gapFor(text, opts);
        if (g) stopGap = after(g, finish); else finish();
      };
      const play = () => {
        fin = false; me.spoken = false;
        if (P.sound) {
          voice.src = VO(id);
          voice.volume = 1;
          voice.preservesPitch = true;
          voice.defaultPlaybackRate = voice.playbackRate = RATE[id] || 1;
          voice.onended = () => end();
          voice.onerror = () => { stopEst = after(est(text), () => end()); };
          voice.play().catch(() => { stopEst = after(est(text), () => end()); });
        } else {
          stopEst = after(est(text), () => end());
        }
      };
      me.skip = () => { if (!fin) { voice.pause(); end(true); } else if (stopGap) { stopGap(); finish(); } };
      me.replay = () => {
        if (stopGap) { stopGap(); stopGap = null; }
        stopEst && stopEst();
        caption(spk, text); showBar(opts.film); duck(true);
        play();
      };
      play();
      return () => { stopGap && stopGap(); stopEst && stopEst(); unlock(); fin = true; if (curLine === me) curLine = null; voice.onended = null; voice.pause(); duck(false); };
    });
  }
  const est = (t) => 900 + t.length * 58;
  function duck(on) { ducked = on; if (musicVol > 0) fade(music, on ? musicVol * 0.45 : musicVol, 400); }
  function renderTranscript() {
    $("#trList").innerHTML = transcript.map(([s, t]) => `<p><b>${(SPK[s] || SPK.nar).name}:</b> ${escH(t)}</p>`).join("");
  }

  /* ---------------- scenes ---------------- */
  function scene(key, o = {}) {
    const old = [...sceneEl.querySelectorAll(".shot")];
    const d = document.createElement("div");
    d.className = "shot" + (o.kb && !P.rm ? " kb-" + o.kb : "");
    d.setAttribute("role", "img");
    d.setAttribute("aria-label", ALT[key] || "");
    const useVid = o.video && VIDEOS[o.video] && !P.rm;
    if (useVid) {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.autoplay = true; v.loop = !!o.loop; v.preload = "auto";
      v.poster = IMG(key);
      v.src = VID(o.video);
      d.appendChild(v);
      v.play().catch(() => {});
    } else {
      const im = document.createElement("img");
      im.src = IMG(key); im.alt = "";
      d.appendChild(im);
    }
    if (o.extra) d.appendChild(o.extra);
    d.insertAdjacentHTML("beforeend", '<div class="vignette"></div>');
    sceneEl.appendChild(d);
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("on")));
    setTimeout(() => old.forEach((x) => x.remove()), o.cut ? 50 : 1000);
    if (o.cut) old.forEach((x) => (x.style.transition = "none"));
    return d;
  }
  const dim = (on) => sceneEl.classList.toggle("dim", on);
  function placeTag(title, sub) {
    const t = $("#placeTag");
    if (!title) { t.classList.remove("on"); return; }
    t.innerHTML = `${sub}<b>${title}</b>`;
    t.classList.add("on");
  }

  /* ---------------- monitor, ring, cursor ---------------- */
  function monitor(on, locked) {
    mon.classList.toggle("on", on);
    mon.classList.toggle("locked", !!locked);
    if (on) dim(true);
  }
  const ringEl = $("#ring");
  let ringTargets = null;
  function rectOf(el) {
    const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: (r.left - sr.left) / SCALE, y: (r.top - sr.top) / SCALE, w: r.width / SCALE, h: r.height / SCALE };
  }
  function resolve(t) { return typeof t === "string" ? document.querySelector(t) : t; }
  function ring(...targets) {
    ringTargets = targets.flat().map(resolve).filter(Boolean);
    if (!ringTargets.length) { ringTargets = null; ringEl.classList.remove("on"); return; }
    const first = ringTargets[0];
    const body = first.closest(".r-body");
    if (body) scrollIntoBody(first);
    ringEl.classList.add("on");
  }
  function scrollIntoBody(el) {
    const body = el.closest(".r-body");
    if (!body) return;
    const br = body.getBoundingClientRect(), er = el.getBoundingClientRect();
    const margin = 90 * SCALE;
    if (er.top < br.top + 10 * SCALE || er.bottom > br.bottom - margin) {
      body.scrollTop += (er.top - br.top) / SCALE - 80;
    }
  }
  function ringLoop() {
    if (ringTargets) {
      const live = ringTargets.filter((t) => t.isConnected);
      if (!live.length) { ringEl.classList.remove("on"); ringTargets = null; }
      else {
        let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
        live.forEach((t) => { const r = rectOf(t); x1 = Math.min(x1, r.x); y1 = Math.min(y1, r.y); x2 = Math.max(x2, r.x + r.w); y2 = Math.max(y2, r.y + r.h); });
        const pad = 6;
        Object.assign(ringEl.style, { left: x1 - pad + "px", top: y1 - pad + "px", width: x2 - x1 + pad * 2 + "px", height: y2 - y1 + pad * 2 + "px" });
      }
    }
    requestAnimationFrame(ringLoop);
  }
  requestAnimationFrame(ringLoop);

  const cur = $("#cursor");
  let curPos = { x: 640, y: 420 };
  async function cursorTo(sel) {
    const el = resolve(sel);
    if (!el) return null;
    scrollIntoBody(el);
    await wait(P.rm ? 60 : 260);
    const r = rectOf(el);
    const x = r.x + Math.min(r.w * 0.5, 60), y = r.y + r.h * 0.55;
    cur.classList.add("on");
    const ms = P.rm ? 1 : 650;
    cur.animate([{ transform: `translate(${curPos.x}px,${curPos.y}px)` }, { transform: `translate(${x}px,${y}px)` }], { duration: ms, easing: "cubic-bezier(.45,.05,.25,1)", fill: "forwards" });
    curPos = { x, y };
    await wait(ms + 60);
    return el;
  }
  async function clickEl(sel) {
    const el = await cursorTo(sel);
    if (!el) return;
    cur.classList.remove("clk"); void cur.offsetWidth; cur.classList.add("clk");
    await wait(140);
    sys(() => el.click());
    await wait(260);
  }
  async function pick(sel, value) {
    const el = await cursorTo(sel);
    if (!el) return;
    cur.classList.remove("clk"); void cur.offsetWidth; cur.classList.add("clk");
    await wait(200);
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await wait(300);
  }
  async function typeIn(sel, text) {
    const el = await cursorTo(sel);
    if (!el) return;
    el.focus();
    el.value = "";
    for (const ch of String(text)) {
      el.value += ch;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      await wait(P.rm ? 5 : 70);
    }
    el.blur();
    await wait(200);
  }
  const hideCursor = () => cur.classList.remove("on");

  /* ---------------- HUD ---------------- */
  const hud = $("#hud");
  function phase(p) {
    const order = ["watch", "try", "do", "lend"];
    document.querySelectorAll("#phase span").forEach((s) => {
      const i = order.indexOf(s.dataset.p), j = order.indexOf(p);
      s.classList.toggle("on", s.dataset.p === p);
      s.classList.toggle("done", j > i);
    });
    hud.classList.add("on");
  }
  function setClock(day, time, date) {
    const S = R.state();
    $("#clockDay").textContent = typeof day === "number" ? `Day ${day}` : day;
    $("#clockTime").textContent = time;
    if (S) S.now = { day, time, date: date || S.now.date };
    $("#clock").classList.add("on");
  }
  function noteBtn(on) { $("#noteBtn").classList.toggle("on", on); }

  /* ---------------- chapter cards, time skips ---------------- */
  async function card(kicker, title, sub, ms = 2300) {
    const c = $("#card");
    $("#cardInner").innerHTML = `<div class="kicker">${kicker}</div><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ""}`;
    c.classList.add("on");
    sfx("skip", 0.35);
    await wait(ms);
    c.classList.remove("on");
    await wait(450);
  }
  async function timeSkip(day, time, date, label) {
    clearTask(); hideBar(); ring(null);
    const c = $("#card");
    $("#cardInner").innerHTML = `<div class="bigtime"><small>${label || (typeof day === "number" ? "Day " + day : day)}</small>${time}</div>`;
    c.classList.add("on");
    sfx("skip", 0.45);
    setClock(day, time, date);
    await wait(1700);
    c.classList.remove("on");
    await wait(400);
  }

  /* ---------------- choices ---------------- */
  function choose(o) {
    const box = $("#choice");
    $("#choiceK").textContent = o.kick || "";
    $("#choiceQ").textContent = o.q || "";
    $("#choiceFb").textContent = "";
    box.classList.toggle("reply", !!o.reply);
    const ol = $("#choiceList");
    ol.innerHTML = "";
    hideBar();
    return guard((done) => {
      o.opts.forEach((op, i) => {
        const li = document.createElement("li");
        const b = document.createElement("button");
        b.innerHTML = `<span class="k">${o.reply ? "💬" : "ABC"[i]}</span><span>${escH(op.t)}</span>`;
        if (o.reply) b.querySelector(".k").style.background = "#2f6b5c";
        b.onclick = async () => {
          if (op.ok) {
            sfx("chime", 0.25);
            box.classList.remove("on");
            done(op);
          } else {
            sfx("err", 0.5);
            b.disabled = true;
            if (o.id) slip(o.id);
            $("#choiceFb").textContent = op.fb || "Not quite. Try another.";
          }
        };
        li.appendChild(b);
        ol.appendChild(li);
      });
      box.classList.add("on");
      setTimeout(() => ol.querySelector("button")?.focus(), 350);
      return () => box.classList.remove("on");
    });
  }

  /* ---------------- feedback panel ---------------- */
  function feedback(o) {
    const fb = $("#feedback");
    $("#fbKick").textContent = o.kick || "";
    $("#fbTitle").textContent = o.title || "";
    $("#fbBody").innerHTML = (o.body || []).map((p) => `<p>${escH(p)}</p>`).join("");
    $("#fbSrc").textContent = o.src ? "From the course: " + o.src : "";
    const acts = $("#fbActs");
    acts.innerHTML = "";
    $("#scrim").classList.add("on");
    fb.classList.add("on");
    return guard((done) => {
      (o.actions || [{ label: "Continue", primary: true, v: "go" }]).forEach((a) => {
        const b = document.createElement("button");
        b.className = "btn " + (a.primary ? "primary next" : "ghost");
        b.textContent = a.label;
        b.onclick = () => { fb.classList.remove("on"); $("#scrim").classList.remove("on"); done(a.v); };
        acts.appendChild(b);
      });
      setTimeout(() => acts.querySelector(".primary")?.focus(), 300);
      return () => { fb.classList.remove("on"); $("#scrim").classList.remove("on"); };
    });
  }

  /* ---------------- phone calls ---------------- */
  const callEl = $("#call");
  async function ringPhone(who) {
    const s = SPK[who];
    $("#callImg").src = IMG("face_" + s.face);
    $("#callName").textContent = s.name;
    $("#callSub").textContent = s.role;
    $("#callState").textContent = "Incoming call…";
    callEl.hidden = false;
    callEl.className = "ringing";
    requestAnimationFrame(() => callEl.classList.add("on"));
    if (P.sound) { ringA.currentTime = 0; ringA.volume = 0.55; ringA.play().catch(() => {}); }
    const acts = $("#callActs");
    acts.innerHTML = '<button class="btn answer" id="answerBtn">📞 Answer</button>';
    setTimeout(() => $("#answerBtn")?.focus(), 400);
    hideBar();
    await guard((done) => {
      const b = $("#answerBtn");
      b.onclick = () => done();
      return () => (b.onclick = null);
    });
    ringA.pause();
    acts.innerHTML = "";
    callEl.className = "on talking";
    let t0 = Date.now();
    callTimer = setInterval(() => { const s2 = Math.floor((Date.now() - t0) / 1000); $("#callState").textContent = `On the call · 0:${String(s2).padStart(2, "0")}`; }, 500);
    monitor(false);
    dim(false);
    scene(who, { kb: who === "dana" ? "faceL" : "faceR" });
  }
  let callTimer;
  async function hangUp() {
    clearInterval(callTimer);
    callEl.classList.remove("on", "talking", "ringing");
    await wait(350);
    callEl.hidden = true;
    scene("deskpov", {});
    dim(true);
    monitor(true);
    await wait(500);
  }
  async function phoneScene(who, lines) {
    scene("phone", { kb: "in" });
    monitor(false); dim(false);
    await wait(700);
    await ringPhone(who);
    for (const l of lines) await say(l);
  }

  /* ---------------- medals ---------------- */
  const MOMENTS = [
    { id: "d1", title: "Build the request", src: "Requesting Personnel", ch: "d1" },
    { id: "d2", title: "Plan for the shift change", src: "Resource Request Common Fields", ch: "d2" },
    { id: "d3", title: "Change a submitted request", src: "Review, Update, Cancel Requests", ch: "d3" },
    { id: "d4", title: "Read the status", src: "ROADS Statuses; Status of Request", ch: "d4" },
    { id: "d5", title: "Confirm arrival", src: "Personnel Arrival Confirmation", ch: "d5" },
    { id: "e", title: "Respond as a lending agency", src: "Responding to Availability Requests", ch: "e" },
  ];
  const M = {};
  const mStart = (id) => (M[id] = { slips: 0, hints: 0, medal: null });
  const slip = (id) => M[id] && M[id].slips++;
  const hintUsed = (id) => M[id] && M[id].hints++;
  const MEDAL = {
    gold: { cls: "m-gold", lbl: "Right first time" },
    silver: { cls: "m-silver", lbl: "Right with a hint" },
    bronze: { cls: "m-bronze", lbl: "Right with some help" },
  };
  async function award(id) {
    const m = M[id] || mStart(id);
    const n = m.slips + m.hints;
    m.medal = n === 0 ? "gold" : n === 1 ? "silver" : "bronze";
    const md = MEDAL[m.medal], mo = MOMENTS.find((x) => x.id === id);
    $("#medalDisc").className = "medal-disc " + md.cls;
    $("#medalLbl").textContent = md.lbl;
    $("#medalSub").textContent = mo ? mo.title : "";
    const el = $("#medal");
    el.classList.remove("on"); void el.offsetWidth; el.classList.add("on");
    sfx("chime", m.medal === "gold" ? 0.55 : 0.4);
    const tray = $("#medalTray");
    const dot = document.createElement("span");
    dot.className = "mini-medal " + md.cls;
    dot.title = `${mo ? mo.title : id}: ${md.lbl}`;
    dot.textContent = "✓";
    tray.querySelector(`[data-m="${id}"]`)?.remove();
    dot.dataset.m = id;
    tray.appendChild(dot);
    await wait(P.rm ? 900 : 2300);
  }

  /* ---------------- note ---------------- */
  const NOTE = [
    "Day shift,",
    "Cedar Narrows needs <span class=u>40</span> more FF.",
    "2 crews of 20, CRW2 (SA)",
    "14 days. Deliver to Prince Albert.",
    "Started the request in ROADS",
    "(RR-118, draft). No resources yet.",
    "Sorry! Priya",
  ];
  const noteHTML = () => NOTE.map((l) => `<p>${l}</p>`).join("");
  $("#notePopText").innerHTML = noteHTML();
  function showNote(on) { $("#notePop").classList.toggle("on", on); if (on) $("#noteClose").focus(); }
  $("#noteBtn").onclick = () => showNote(true);
  $("#noteClose").onclick = () => showNote(false);

  /* ---------------- ROADS presets ---------------- */
  const OLD_REQ = [
    { id: "RR-112", agNo: "SK-2281", type: "Personnel", status: "Filled", next: "", created: "Jul 10 14:12", rows: [] },
    { id: "RR-109", agNo: "SK-2274", type: "Personnel", status: "Arrived", next: "", created: "Jul 9 08:30", rows: [] },
  ];
  const clone = (o) => JSON.parse(JSON.stringify(o));
  function priyaDraft() {
    return { id: "RR-118", agNo: "SK-2307", type: "Personnel", by: "J. Reid", byPhone: "306-555-0142", p: "", s: "", rows: [R.newRow()], special: "", status: "Draft", next: "", created: "Jul 13 23:52" };
  }
  function doneRequest(status, next) {
    const r = priyaDraft();
    r.rows = [{ sub: "Crew", item: "CRW2 (SA)", qty: 2, size: 20, loc: "Prince Albert", date: "Jul 15", dur: 14 }];
    r.p = "J. Reid (you)"; r.s = "Tom Kaye (evening)";
    r.status = status; r.next = next;
    return r;
  }
  function presetDay1(extra) {
    R.reset(Object.assign({ toggle: "lending", requests: [priyaDraft(), ...clone(OLD_REQ)],
      lendReqs: [{ id: "RR-115", from: "MB", status: "Shopping", next: "CIFFC", created: "Jul 13 17:05", rows: [] }],
      now: { day: 1, date: "Jul 14", time: "06:40" }, nextRR: 119 }, extra || {}));
  }
  function order() {
    return { id: "RO-118-MB", rr: "RR-118", lender: "MB", recv: "SK", item: "CRW2 (SA) × 2", mob: "Jul 15", next: "SK", status: "Mobilizing", comments: "",
      res: [
        { nid: "I-2041", res: "CRW2 (SA), crew 1", size: 20, travel: "Charter, Winnipeg to Prince Albert. Lands Jul 15, 16:05", mob: "Jul 15", arr: false, date: "" },
        { nid: "I-2042", res: "CRW2 (SA), crew 2", size: 20, travel: "Charter, Winnipeg to Prince Albert. Delayed to Jul 16", mob: "Jul 15", arr: false, date: "" },
      ] };
  }

  /* ---------------- shared helpers for practice ---------------- */
  let idleT = null;
  function idleHint(ms = 34000) {
    clearTimeout(idleT);
    idleT = setTimeout(() => { const s = $("#barBtns .btn"); s && s.classList.add("pulse"); }, ms);
  }
  function stopIdle() { clearTimeout(idleT); }
  R.on((e) => { if (e.t === "field" || e.t === "render") idleHint(); });

  function practiceTask(text, opts = {}) {
    const buttons = [];
    if (opts.hint) buttons.push({ label: "Show me", fn: () => { opts.hint(); } });
    setTask({ text, label: opts.label, buttons });
    idleHint();
  }
  const cur0 = () => R.state().cur;
  const row0 = () => (cur0() && cur0().rows[0]) || {};

  /* ======================================================
     CHAPTERS
     ====================================================== */
  const CH = {};

  CH.opening = async () => {
    $("#start").classList.add("off");
    hud.classList.remove("on");
    monitor(false); dim(false);
    setMusic(0.32);
    amb("fire", 0.32);
    scene("ridge", { video: "v_ridge", kb: "in" });
    await wait(1200);
    placeTag("Cedar Narrows fire", "Northern Saskatchewan · 6:04 a.m. · sample scenario");
    await wait(1400);
    await say("a1", { film: true });
    placeTag(null);
    await wait(500);
    amb("ops", 0.22);
    scene("ops", { video: "v_ops", kb: "in" });
    await wait(900);
    await say("a2", { film: true });
    await wait(300);
    scene("priya", { video: "v_priya", kb: "out" });
    await wait(700);
    await say("a3", { film: true });
    const np = document.createElement("div");
    np.id = "notepaper";
    np.innerHTML = `<div class="note-text">${noteHTML()}</div>`;
    scene("note", { extra: np });
    await wait(500);
    const lines = np.querySelectorAll("p");
    const sayP = say("a3b", { film: true });
    for (const p of lines) { p.classList.add("w"); await wait(P.rm ? 50 : 820); }
    await sayP;
    await wait(500);
    const mini = document.createElement("div");
    mini.id = "deskmon";
    presetDay1({ toggle: "receiving" });
    mini.innerHTML = `<div class="mini mini-roads">${R.renderHome()}</div>`;
    const shot = scene("deskpov", { extra: mini });
    shot.style.transformOrigin = "50.05% 44.1%";
    await wait(400);
    const sc = mini.offsetWidth / 1200;
    mini.querySelector(".mini").style.transform = `scale(${sc})`;
    mini.classList.add("on");
    setMusic(0.2);
    await say("a4", { film: true });
    await wait(300);
    return "watch";
  };

  async function zoomToMonitor() {
    const shot = sceneEl.querySelector(".shot:last-child");
    hideBar();
    if (shot && shot.querySelector("#deskmon") && !P.rm) {
      shot.style.transition = "transform 1.3s cubic-bezier(.6,0,.2,1), opacity .9s";
      shot.style.transform = "scale(1.94)";
      await wait(1000);
    }
    monitor(true, true);
    await wait(600);
    if (shot) { shot.style.transform = ""; shot.style.transition = ""; const m = shot.querySelector("#deskmon"); m && m.remove(); }
  }

  CH.watch = async () => {
    setMusic(0.12);
    amb("ops", 0.16);
    if (!sceneEl.querySelector("#deskmon")) {
      presetDay1({ toggle: "receiving" });
      const mini = document.createElement("div");
      mini.id = "deskmon";
      scene("deskpov", { extra: mini, cut: true });
    }
    await card("Part 1", "Watch one go through", "A request for one expanded attack crew, from start to finish.", 2400);
    presetDay1({ toggle: "receiving", nextRR: 1, ribbon: "Example" });
    await zoomToMonitor();
    phase("watch");
    setMusic(0.08);
    let p = say("b1");
    await wait(600);
    ring("#secReq .r-tbl");
    await p;
    p = say("b2");
    ring(".r-toggle");
    await wait(2200);
    await clickEl('[data-act="toggle"][data-v="lending"]');
    ring(".r-toggle");
    await wait(1400);
    await clickEl('[data-act="toggle"][data-v="receiving"]');
    ring(".r-toggle");
    await p;
    p = say("b3");
    ring('[data-act="new"]');
    await clickEl('[data-act="new"]');
    ring('[data-k="agNo"]');
    await typeIn('[data-k="agNo"]', "SK-2290");
    await p;
    p = say("b4");
    ring('[data-k="type"]');
    await pick('[data-k="type"]', "Personnel");
    ring('[data-k="type"]');
    await p;
    p = say("b5");
    ring($("#secContact .r-f:nth-child(1)"), $("#secContact .r-f:nth-child(2)"));
    await p;
    p = say("b6");
    ring($("#secContact .r-f:nth-child(5)"), $("#secContact .r-f:nth-child(8)"));
    await p;
    p = say("b7");
    ring('[data-k="sub"][data-row="0"]');
    await pick('[data-k="sub"][data-row="0"]', "Crew");
    ring('[data-k="item"][data-row="0"]');
    await pick('[data-k="item"][data-row="0"]', "CRW1 (EA)");
    await p;
    p = say("b8");
    ring('[data-k="size"][data-row="0"]');
    await p;
    p = say("b9");
    ring('[data-k="qty"][data-row="0"]');
    await typeIn('[data-k="qty"][data-row="0"]', "1");
    ring('[data-k="qty"][data-row="0"]', '[data-k="size"][data-row="0"]');
    await p;
    p = say("b10");
    ring('[data-k="loc"][data-row="0"]');
    await pick('[data-k="loc"][data-row="0"]', "La Ronge");
    ring('[data-k="date"][data-row="0"]');
    await pick('[data-k="date"][data-row="0"]', "Jul 14");
    ring('[data-k="dur"][data-row="0"]');
    await p;
    p = say("b11");
    ring("#formActs");
    await wait(1600);
    await clickEl('[data-act="save"]');
    await wait(900);
    await clickEl('[data-act="submit"]');
    await p;
    p = say("b12");
    ring(".r-modal");
    await p;
    ring(null);
    await clickEl('[data-act="successOk"]');
    hideCursor();
    ring("#secReq tbody tr:first-child");
    setTask({ label: "Your turn next", text: "That's the whole request. Now you try one, with help.", buttons: [{ label: "I'm ready ▸", cls: "primary next", fn: () => signal("go") }] });
    await ui("go");
    ring(null);
    clearTask();
    return "tryit";
  };

  CH.tryit = async () => {
    hideCursor(); ring(null);
    if (!mon.classList.contains("on")) { scene("deskpov", { cut: true }); dim(true); }
    setMusic(0);
    amb("ops", 0.14);
    await card("Part 2", "Try one with help", "One initial attack crew. Prompts guide you one step at a time.", 2400);
    presetDay1({ toggle: "lending", nextRR: 2, ribbon: "Example" });
    monitor(true, false);
    phase("try");
    hud.classList.add("on");
    await say("c0");
    BLOCK.new = () => { if (R.state().toggle !== "receiving") { nudge("Switch to Receiving first. Lending shows other agencies' requests.", true); return false; } };
    BLOCK.open = () => { nudge("Start a new request for this one.", true); return false; };
    BLOCK.openLend = BLOCK.open;
    BLOCK.openOrder = BLOCK.open;
    let saved = false;
    BLOCK.submit = () => {
      if (R.validate().length) return;
      if (!saved) { nudge("Save it as a draft first, then submit.", true); ring('[data-act="save"]'); return false; }
    };
    const unsub = R.on((e) => { if (e.t === "save") saved = true; });
    const steps = [
      { line: "c1", done: () => R.state().view === "form" && cur0()?.status !== "Draft" && R.state().toggle === "receiving",
        show: () => (R.state().toggle !== "receiving" ? '[data-act="toggle"][data-v="receiving"]' : '[data-act="new"]') },
      { line: "c2", done: () => cur0()?.agNo.trim() && cur0()?.type === "Personnel",
        show: () => (!cur0()?.agNo.trim() ? '[data-k="agNo"]' : '[data-k="type"]'),
        check: (e) => (e.k === "type" && e.v && e.v !== "Personnel" ? "This one is for personnel." : null) },
      { line: "c3", done: () => row0().sub === "Crew" && row0().item === "CRW1 (IA)",
        show: () => (row0().sub !== "Crew" ? '[data-k="sub"][data-row="0"]' : '[data-k="item"][data-row="0"]'),
        check: (e) => (e.k === "item" && e.v && e.v !== "CRW1 (IA)" ? "You want an initial attack crew: CRW1 (IA)." : e.k === "sub" && e.v && e.v !== "Crew" ? "Crews are under the Crew sub-category." : null) },
      { line: "c4", done: () => +row0().size === 5 && +row0().qty === 1, after: "c4ok",
        show: () => (+row0().size !== 5 ? '[data-k="size"][data-row="0"]' : '[data-k="qty"][data-row="0"]'),
        check: (e) => (e.k === "qty" && +e.v > 1 ? "Quantity is the number of crews. You want one crew." : e.k === "size" && e.v && +e.v !== 5 ? "An initial attack crew is five people. Leave the size at 5." : null) },
      { line: "c5", done: () => row0().loc && row0().date && +row0().dur === 14,
        show: () => (!row0().loc ? '[data-k="loc"][data-row="0"]' : !row0().date ? '[data-k="date"][data-row="0"]' : '[data-k="dur"][data-row="0"]'),
        check: (e) => (e.k === "dur" && e.v && +e.v !== 14 ? "Leave the duration at 14 days." : null) },
      { line: "c6", done: () => false, waitSubmit: true, show: () => (saved ? '[data-act="submit"]' : '[data-act="save"]') },
    ];
    for (const st of steps) {
      if (st.done()) continue;
      const shown = LINES[st.line][1];
      const p = say(st.line, { keep: true });
      practiceTask(shown, { hint: () => { ring(st.show()); } });
      await p;
      drawTask();
      const off = R.on((e) => { if (e.t === "field" && st.check) { const n = st.check(e); if (n) { nudge(n, true); sfx("err", 0.35); } else if (task && task.nudge) { task.nudge = null; drawTask(); } } });
      try {
        if (st.waitSubmit) {
          await until((e) => e.t === "successOk");
        } else {
          await until(() => st.done());
        }
      } finally { off(); }
      ring(null);
      sfx("chime", 0.18);
      if (st.after) { clearTask(); await say(st.after); }
    }
    unsub();
    BLOCK = {};
    stopIdle();
    clearTask();
    ring("#secReq tbody tr:first-child");
    await say("c7");
    ring(null);
    return "do";
  };

  CH.do = async () => {
    hideCursor(); ring(null);
    if (!mon.classList.contains("on")) { scene("deskpov", { cut: true }); dim(true); }
    await card("Part 3", "Your shift", "Priya's request, on your own. The clock is running.", 2400);
    phase("do");
    noteBtn(true);
    setClock(1, "06:40", "Jul 14");
    presetDay1();
    monitor(true, false);
    await say("d0");
    return "d1";
  };

  /* D1 + D2: finish Priya's draft, plan for the shift change, submit */
  CH.d1 = async (fromD2) => {
    phase("do"); noteBtn(true); hud.classList.add("on");
    if (!mon.classList.contains("on")) { scene("deskpov", { cut: true }); dim(true); monitor(true, false); }
    amb("ops", 0.14);
    setClock(1, "06:40", "Jul 14");
    mStart("d1"); mStart("d2");
    if (fromD2) {
      presetDay1({ toggle: "receiving" });
      const r = R.state().requests[0];
      r.rows = [{ sub: "Crew", item: "CRW2 (SA)", qty: 2, size: 20, loc: "Prince Albert", date: "Jul 15", dur: 14 }];
      R.go("form", r);
      practiceTask("Priya's request is filled in. Submit it.", { label: "Your task" });
    } else {
      presetDay1();
      await say("d1", { keep: true });
      practiceTask("Open the draft Priya started, and finish it.", {
        hint: () => {
          hintUsed("d1");
          const S = R.state();
          if (S.view === "home") ring(S.toggle !== "receiving" ? '[data-act="toggle"][data-v="receiving"]' : '[data-act="open"][data-id="RR-118"]');
          else if (S.view === "form") {
            const r = row0();
            ring(!r.sub ? '[data-k="sub"][data-row="0"]' : !r.item ? '[data-k="item"][data-row="0"]' : !r.qty ? '[data-k="qty"][data-row="0"]' : !r.loc ? '[data-k="loc"][data-row="0"]' : !r.date ? '[data-k="date"][data-row="0"]' : '[data-act="submit"]');
            nudge("Priya's note has the crew type, how many, and where. Open it with the Note button.");
          }
        },
      });
    }
    let saidLend = false;
    BLOCK.openLend = () => {
      if (!saidLend) { saidLend = true; hintUsed("d1"); say("d1lend"); } else nudge("Priya's draft is under Receiving.", true);
      return false;
    };
    BLOCK.new = () => { nudge("Priya already started this request. Open her draft, RR-118, under Receiving.", true); return false; };
    BLOCK.openOrder = () => false;
    /* submit loop */
    let sub;
    for (;;) {
      sub = await intercept("submit", () => R.validate().length === 0);
      const r = cur0();
      const rows = r.rows;
      if (rows.some((x) => x.loc && x.loc !== "Prince Albert")) { hintUsed("d1"); nudge("Check the location. Priya's note says Prince Albert.", true); ring('[data-k="loc"][data-row="0"]'); sfx("err", 0.4); continue; }
      if (rows.some((x) => +x.dur !== 14)) { hintUsed("d1"); nudge("Check the duration. The note says 14 days.", true); ring('[data-k="dur"][data-row="0"]'); sfx("err", 0.4); continue; }
      break;
    }
    ring(null);
    /* D2: contacts */
    const r = cur0();
    const want = new Set(["J. Reid (you)", "Tom Kaye (evening)"]);
    const okContacts = want.has(r.p) && want.has(r.s) && r.p !== r.s;
    stopIdle(); clearTask();
    if (!okContacts) {
      ring("#secContact");
      R.body().scrollTop = Math.max(0, R.q("#secContact").offsetTop - 10);
      await say("d2");
      await choose({ id: "d2", kick: "Before you submit", q: "Who do you add as the contacts on this request?",
        opts: [
          { t: "Priya Nair and you, as primary and secondary", fb: "Priya has gone home for the day. CIFFC needs someone they can reach tonight." },
          { t: "Your cell number, in Special Instructions", fb: "Special Instructions are about the resource, such as gear to bring. The contact fields are where CIFFC looks." },
          { t: "You, and Tom Kaye on the evening shift", ok: true },
        ] });
      ring(null);
      R.setVal("p", "J. Reid (you)");
      R.setVal("s", "Tom Kaye (evening)");
      R.render();
      R.body().scrollTop = Math.max(0, R.q("#secContact").offsetTop - 10);
      ["p", "s"].forEach((k) => { const el = R.q(`[data-k="${k}"]`); el && el.classList.add("flash"); });
      ring(R.q('[data-k="p"]'), R.q('[data-ro="sPhone"]'));
      await say("d2ok");
    } else {
      await say("d2ok");
    }
    ring(null);
    await award("d2");
    /* real submit */
    sys(() => R.act({ t: "submit" }));
    await until((e) => e.t === "successOk");
    const tot = r.rows.reduce((a, x) => a + (+x.qty || 0) * (+x.size || 0), 0);
    const right = r.rows.length === 1 && r.rows[0].item === "CRW2 (SA)" && +r.rows[0].qty === 2 && +r.rows[0].size === 20;
    BLOCK = {};
    if (!right) {
      slip("d1");
      await wait(1200);
      const which = tot === 800 ? "d1c800" : tot === 400 ? "d1c400" : "d1cx";
      await phoneScene("marc", ["d1call", which]);
      await choose({ reply: true, kick: "Your reply", q: "What do you tell Marc?",
        opts: [
          { t: "Yes, that's right. The note says forty.", fb: "Forty is the number of people. Look at what the quantity times the crew size comes to." },
          { t: "No, sorry. It should be two crews of twenty. I'll send a change request.", ok: true },
          { t: "Could you change it on your end for me?", fb: "Marc needs the change in writing, through ROADS, so there's a record." },
        ] });
      await say("d1marc2");
      await hangUp();
      R.go("home");
      say("d1fb");
      await feedback({ kick: "Why Marc called", title: "Quantity counts crews, not people",
        body: ["Quantity is the number of crews. Crew size is the number of people in each crew.", "Two crews of twenty is quantity 2, size 20. That's 40 people."],
        src: "Requesting Personnel" });
      voice.pause();
      R.state().changeChips = ["Please change the quantity to 2 crews of 20 people (40 in total)."];
      practiceTask("Open RR-118 and send a change request for the quantity.", {
        hint: () => { hintUsed("d1"); const S = R.state(); ring(S.view === "home" ? '[data-act="open"][data-id="RR-118"]' : '[data-act="change"]'); },
      });
      BLOCK.cancel = () => { nudge("Cancelling would send the whole request back. Use Change Request.", true); return false; };
      BLOCK.new = () => { nudge("Fix this request with Change Request, rather than starting a new one.", true); return false; };
      await until((e) => e.t === "changeSend" && e.text);
      BLOCK = {};
      r.rows = [{ sub: "Crew", item: "CRW2 (SA)", qty: 2, size: 20, loc: "Prince Albert", date: r.rows[0].date || "Jul 15", dur: 14 }];
      clearTask(); stopIdle();
      await wait(800);
    }
    await award("d1");
    return "d3";
  };
  CH.d2 = () => CH.d1(true);

  async function rewind(time, label) {
    const c = $("#card");
    $("#cardInner").innerHTML = `<div class="bigtime"><small>Rewind · ${label}</small>${time}</div>`;
    c.classList.add("on");
    sfx("skip", 0.4);
    await wait(1300);
    c.classList.remove("on");
    await wait(350);
  }

  CH.d3 = async () => {
    phase("do"); noteBtn(true); hud.classList.add("on");
    mStart("d3");
    await timeSkip(1, "09:15", "Jul 14", "Day 1");
    monitor(false); dim(false);
    amb("ops", 0.2);
    scene("dana", { kb: "faceL" });
    await wait(600);
    await say("d3a");
    const base = () => {
      R.reset({ toggle: "receiving", requests: [doneRequest("Submitted", "CIFFC"), ...clone(OLD_REQ)], now: { day: 1, date: "Jul 14", time: "09:15" }, nextRR: 119,
        changeChips: ["Please change the duration to 10 days for both crews."] });
    };
    base();
    scene("deskpov", {});
    dim(true);
    monitor(true, false);
    await say("d3b", { keep: true });
    practiceTask("Ops now needs the crews for 10 days. Update RR-118.", {
      hint: () => { hintUsed("d3"); const S = R.state(); ring(S.view === "home" ? '[data-act="open"][data-id="RR-118"]' : '[data-act="change"]'); },
    });
    for (;;) {
      const e = await Promise.race([
        until((x) => x.t === "changeSend" && x.text),
        until((x) => x.t === "cancelYes"),
        intercept("new"),
      ]);
      INT = {};
      if (e.t === "changeSend") break;
      stopIdle(); clearTask();
      if (e.t === "cancelYes") {
        await wait(1200);
        await phoneScene("marc", ["d3cancel"]);
      } else {
        const S = R.state();
        const dup = doneRequest("Submitted", "CIFFC");
        dup.id = "RR-119"; dup.agNo = "SK-2311"; dup.rows[0].dur = 10; dup.created = "Jul 14 09:21";
        S.requests.unshift(dup);
        R.go("home");
        R.toast("Submission successful. RR-119.");
        ring('[data-act="open"][data-id="RR-119"]', '[data-act="open"][data-id="RR-118"]');
        await wait(2400);
        ring(null);
        await phoneScene("marc", ["d3dup"]);
      }
      slip("d3");
      await choose({ reply: true, kick: "Your reply", q: "What do you tell Marc?", opts: [{ t: "Sorry, Marc. I still need both crews, for ten days. I'll fix it properly.", ok: true }] });
      await hangUp();
      await feedback({ kick: "What went wrong", title: "Change the request you already sent",
        body: ["You can't edit a submitted request. Open it and use Change Request to describe what's different.",
          e.t === "cancelYes" ? "Cancelling pulls it back from the agencies already looking at it, and costs can still apply once orders are issued." : "A second request for the same crews makes CIFFC work out which one you meant."],
        src: "Review, Update, Cancel Requests", actions: [{ label: "Rewind to 09:15 and try again", primary: true, v: "rw" }] });
      await rewind("09:15", "Day 1");
      base();
      practiceTask("Ops needs the crews for 10 days. Update RR-118.", {
        hint: () => { hintUsed("d3"); const S = R.state(); ring(S.view === "home" ? '[data-act="open"][data-id="RR-118"]' : '[data-act="change"]'); },
      });
    }
    clearTask(); stopIdle(); ring(null);
    await say("d3ok");
    await award("d3");
    R.go("home");
    return "d4";
  };

  CH.d4 = async () => {
    phase("do"); noteBtn(true); hud.classList.add("on");
    if (!mon.classList.contains("on")) { scene("deskpov", { cut: true }); dim(true); }
    mStart("d4");
    await timeSkip(1, "11:30", "Jul 14", "Day 1");
    const rq = doneRequest("Shopping", "Lending Agencies");
    rq.rows[0].dur = 10;
    R.reset({ toggle: "receiving", requests: [rq, ...clone(OLD_REQ)], now: { day: 1, date: "Jul 14", time: "11:30" } });
    monitor(true, true);
    await say("d4a");
    const arbCell = () => R.q('tr[data-id="RR-118"] [data-col="arb"]');
    const q1 = choose({ id: "d4", kick: "RR-118 is now Shopping", q: "Who has the next step on RR-118 right now?",
      opts: [
        { t: "Your agency, SK", fb: "Check the Action Required By column. It names who has the next step." },
        { t: "CIFFC", fb: "CIFFC has already sent it out. That's what Shopping means." },
        { t: "The lending agencies", ok: true },
      ] });
    await q1;
    ring(arbCell(), R.q('tr[data-id="RR-118"] .st'));
    await say("d4ok");
    ring(null);
    await timeSkip(2, "14:00", "Jul 15", "Day 2");
    const rq2 = clone(rq); rq2.status = "Issued"; rq2.next = "MB";
    R.reset({ toggle: "receiving", requests: [rq2, ...clone(OLD_REQ)], orders: [order()], now: { day: 2, date: "Jul 15", time: "14:00" } });
    monitor(true, true);
    R.body().scrollTop = R.q("#secOrd").offsetTop - 10;
    let p = say("d4b");
    await wait(1500);
    ring(R.q('#secOrd [data-flag]'));
    await p;
    await choose({ id: "d4", kick: "Orders", q: "The red flag is beside SK, your agency. What does it tell you?",
      opts: [
        { t: "Something on the order needs fixing", fb: "The flag isn't a warning. Look at which agency it sits beside." },
        { t: "The next step on this order is yours", ok: true },
        { t: "CIFFC is still reviewing the order", fb: "If CIFFC had the next step, the column would name CIFFC." },
      ] });
    await say("d4ok2");
    ring(null);
    await award("d4");
    return "d5";
  };

  CH.d5 = async () => {
    phase("do"); noteBtn(true); hud.classList.add("on");
    mStart("d5");
    await timeSkip(2, "16:20", "Jul 15", "Day 2");
    monitor(false); dim(false);
    amb("apron", 0.3);
    scene("apron", { video: "v_apron", kb: "in" });
    await wait(700);
    await say("d5a");
    const rq = doneRequest("Issued", "MB");
    rq.rows[0].dur = 10;
    const base = () => R.reset({ toggle: "receiving", requests: [rq, ...clone(OLD_REQ)], orders: [order()], now: { day: 2, date: "Jul 15", time: "16:20" } });
    base();
    amb("ops", 0.14);
    scene("deskpov", {});
    dim(true);
    monitor(true, false);
    const showMe = () => {
      hintUsed("d5");
      const S = R.state();
      if (S.view !== "order") ring('[data-act="openOrder"][data-id="RO-118-MB"]');
      else if (!S.order.res[0].arr) ring('[data-k="arr"][data-row="0"]');
      else ring('[data-act="orderSave"]');
    };
    await say("d5b", { keep: true });
    practiceTask("Record the arrivals so far. Crew 1 landed at 16:05. Crew 2 lands tomorrow.", { hint: showMe });
    for (;;) {
      const e = await Promise.race([
        until((x) => x.t === "orderSave"),
        intercept("orderSubmit"),
        intercept("orderExit", () => R.state().view === "order"),
      ]);
      INT = {};
      const o = R.state().order;
      if (e.t === "orderSave") {
        const a = o.res.map((x) => x.arr);
        if (a[0] && !a[1]) break;
        if (!a[0] && !a[1]) { nudge("Tick Arr. for crew 1, which has landed, then save.", true); continue; }
        if (a[1] && !a[0]) { slip("d5"); nudge("It's crew 1 that landed. Crew 2 is still in Winnipeg.", true); continue; }
        slip("d5"); nudge("Crew 2 hasn't landed yet. Untick it, then save.", true); sfx("err", 0.4); continue;
      }
      if (e.t === "orderExit") {
        stopIdle(); clearTask();
        slip("d5");
        await feedback({ kick: "Fair choice", title: "Waiting isn't wrong. There's a better move.",
          body: ["You could confirm both crews tomorrow.", "Better: save crew 1's arrival now. Save records it without sending any notifications, so the record matches what's on the ground."],
          src: "Personnel Arrival Confirmation", actions: [{ label: "Back to the order", primary: true, v: "b" }] });
        R.go("order", R.state().orders[0]);
        practiceTask("Tick crew 1 as arrived, then save.", { hint: showMe });
        continue;
      }
      /* submit with everyone ticked */
      stopIdle(); clearTask();
      R.closeModal();
      o.status = "Arrived"; o.next = ""; R.render();
      R.toast("Arrival confirmation submitted.");
      await wait(1500);
      monitor(false); dim(false);
      amb("apron", 0.25);
      scene("apron_empty", { video: "v_apron_empty", kb: "in" });
      await wait(2200);
      slip("d5");
      await ringPhone("marc");
      await say("d5bad");
      await choose({ reply: true, kick: "Your reply", q: "What do you tell Marc?", opts: [{ t: "You're right. Only one crew is here. I'll correct it.", ok: true }] });
      await hangUp();
      amb("ops", 0.14);
      await feedback({ kick: "What went wrong", title: "Submit only when everyone has arrived",
        body: ["Arrive All and Submit told CIFFC and Manitoba that both crews were on the ground.", "When only some have arrived, tick those and use Save. It records them and sends no notifications."],
        src: "Personnel Arrival Confirmation", actions: [{ label: "Rewind to 16:20 and try again", primary: true, v: "rw" }] });
      await rewind("16:20", "Day 2");
      base();
      practiceTask("Record the arrivals so far. Crew 1 landed at 16:05. Crew 2 lands tomorrow.", { hint: showMe });
    }
    clearTask(); stopIdle(); ring(null);
    await say("d5ok");
    await timeSkip(3, "08:10", "Jul 16", "Day 3");
    const S = R.state();
    S.now = { day: 3, date: "Jul 16", time: "08:10" };
    S.order.res[1].travel = "Charter, Winnipeg to Prince Albert. Landed Jul 16, 07:40";
    R.go("order", S.order);
    await say("d5c", { keep: true });
    practiceTask("Crew 2 landed at 07:40. Finish the arrival confirmation.", {
      hint: () => { hintUsed("d5"); ring(!R.state().order.res[1].arr ? '[data-k="arr"][data-row="1"]' : '[data-act="orderSubmit"]'); },
    });
    await until((x) => x.t === "orderSubmit" && !x.invalid);
    clearTask(); stopIdle();
    ring(R.q(".r-top .st"));
    await say("d5ok2");
    ring(null);
    await award("d5");
    return "e";
  };

  CH.e = async () => {
    hud.classList.add("on");
    noteBtn(false);
    $("#clock").classList.remove("on");
    await card("Part 4", "The other side of the desk", "Three weeks later. This time, Saskatchewan is lending.", 2600);
    phase("lend");
    mStart("e");
    setClock("Aug 5", "10:20", "Aug 5");
    scene("deskpov", { cut: true });
    dim(true);
    R.reset({ toggle: "receiving", requests: [doneRequest("Filled", ""), ...clone(OLD_REQ)].map((x) => Object.assign(x, { status: x.status === "Submitted" ? "Filled" : x.status })),
      lendReqs: [
        { id: "RR-163", from: "AB", status: "Shopping", next: "SK", created: "Aug 5 09:48", loc: "Slave Lake", date: "Aug 6", dur: 14, comments: "",
          rows: [{ item: "CRW1 (EA)", qty: 1, size: 20, avail: "" }, { item: "CRW1 (IA)", qty: 2, size: 5, avail: "" }] },
        { id: "RR-158", from: "BC", status: "Filled", next: "", created: "Aug 2 13:10", rows: [] },
      ],
      now: { day: "Aug 5", date: "Aug 5", time: "10:20" } });
    monitor(true, false);
    await say("e0", { keep: true });
    const showMe = () => {
      hintUsed("e");
      const S = R.state();
      if (S.view === "home") ring(S.toggle !== "lending" ? '[data-act="toggle"][data-v="lending"]' : '[data-act="openLend"][data-id="RR-163"]');
      else if (S.view === "lend") ring(R.q('[data-k="avail"][data-row="0"]'), R.q('[data-k="avail"][data-row="1"]'));
    };
    practiceTask("Find Alberta's request and tell CIFFC what you can offer.", { hint: showMe });
    BLOCK.new = () => { nudge("You're lending this time. Look under Lending.", true); return false; };
    await until((x) => x.t === "openLend" && x.id === "RR-163");
    clearTask();
    await say("e1", { keep: true });
    practiceTask("You have one expanded attack crew and one initial attack crew available. Offer them.", { hint: showMe });
    for (;;) {
      await intercept("lendSubmit");
      const l = R.state().lend;
      const a = l.rows.map((x) => +x.avail || 0);
      if (a[0] === 1 && a[1] === 1) { R.actions.lendSubmit(); break; }
      slip("e");
      sfx("err", 0.4);
      if (a[1] > 1 || a[0] > 1) nudge("Offer only what you have: one crew of each.", true);
      else nudge("Enter what you can offer: one expanded attack crew and one initial attack crew.", true);
    }
    BLOCK = {};
    clearTask(); stopIdle();
    await wait(1600);
    await phoneScene("ray", ["e2"]);
    await choose({ id: "e", reply: true, kick: "Your reply", q: "What do you tell Ray?",
      opts: [
        { t: "Yes, head out now. They'll need you.", fb: "Nothing is ordered yet. CIFFC may choose crews from another agency." },
        { t: "Go, and I'll book the charter flight.", fb: "CIFFC hasn't selected your crews yet. Travel waits until you're notified." },
        { t: "Hold on. Wait until CIFFC confirms you're selected.", ok: true },
      ] });
    await hangUp();
    await say("eok");
    await award("e");
    return "debrief";
  };

  CH.debrief = async () => {
    clearTask(); ring(null); hideCursor(); noteBtn(false);
    monitor(false);
    $("#clock").classList.remove("on");
    document.querySelectorAll("#phase span").forEach((s) => { s.classList.remove("on"); s.classList.add("done"); });
    amb(null);
    setMusic(0.2);
    scene("debrief", { video: "v_debrief", kb: "in" });
    dim(false);
    await wait(900);
    await say("z1", { film: true });
    sceneEl.classList.add("dim");
    hideBar();
    drawDebrief();
    $("#debrief").classList.add("on");
    await say("z2");
    hideBar();
    return null;
  };

  function drawDebrief() {
    const rows = MOMENTS.map((m, i) => {
      const r = M[m.id];
      const md = r && r.medal ? MEDAL[r.medal] : null;
      const status = md ? md.lbl : "Not played yet";
      const review = md && r.medal !== "gold" ? `<div class="s rev">Review: “${m.src}”</div>` : `<div class="s">${md ? "Course page: “" + m.src + "”" : "Jump in from here"}</div>`;
      return `<div class="mom" style="animation-delay:${i * 0.12}s"><div class="disc ${md ? md.cls : "none"}">${md ? "✓" : "–"}</div>
        <div><div class="t">${m.title} · <span style="font-weight:600;color:#c9d6d3">${status}</span></div>${review}</div>
        <button class="btn ghost" data-replay="${m.ch}">${md ? "Practise again" : "Play"}</button></div>`;
    }).join("");
    const played = MOMENTS.filter((m) => M[m.id] && M[m.id].medal);
    const gold = played.filter((m) => M[m.id].medal === "gold").length;
    const xapi = played.map((m) => `<div><span class="ok">completed</span> “${m.title}” · ${MEDAL[M[m.id].medal].lbl.toLowerCase()}</div>`).join("") || "<div>Nothing recorded yet.</div>";
    $("#debrief").innerHTML = `<div>
        <h2>How your shift went</h2>
        <p class="lede">${played.length ? `${gold} of ${played.length} right first time.` : "Pick any part to practise."} Each line names the course page it comes from.</p>
        <div class="moments">${rows}</div></div>
      <div class="side">
        <div class="panel"><h3>Take it with you</h3><p>A one-page job aid: personnel request to arrival, the status path, and the quantity rule.</p>
          <a class="btn primary" href="job-aid.html" target="_blank" rel="noopener" style="display:inline-block;text-decoration:none">Open the job aid</a></div>
        <div class="panel"><h3>What the Hub could record</h3><p class="tiny">Example only. This demo isn't connected to a learning platform. In Moodle, results like these could report through SCORM or xAPI.</p>
          <div class="xapi">${xapi}</div></div>
        <div class="panel"><h3>Again?</h3><p>Run the whole shift from the start, or pick one part on the left.</p>
          <button class="btn ghost" data-replay="opening">Start again</button> <button class="btn ghost" data-replay="d1">Your shift only</button></div>
      </div>`;
    $("#debrief").querySelectorAll("[data-replay]").forEach((b) => (b.onclick = () => go(b.dataset.replay)));
  }

  /* ---------------- runner ---------------- */
  const FLOW_LABELS = [
    ["Opening", [["opening", "Opening film", "45 s"]]],
    ["Learn", [["watch", "Watch one go through", "70 s"], ["tryit", "Try one with help", "2 min"]]],
    ["Your shift", [["do", "Start of the shift", ""], ["d1", "06:40 Build the request", "trap: quantity"], ["d2", "06:50 Shift change contacts", ""], ["d3", "09:15 The plan changes", ""], ["d4", "11:30 Read the status", ""], ["d5", "Day 2 Confirm arrival", ""]]],
    ["Lending", [["e", "The other side of the desk", "90 s"]]],
    ["End", [["debrief", "Debrief and job aid", ""]]],
  ];
  function cleanup() {
    stopAll(); stopIdle();
    INT = {}; BLOCK = {};
    clearTask(); ring(null); hideCursor();
    $("#choice").classList.remove("on");
    $("#feedback").classList.remove("on");
    $("#scrim").classList.remove("on");
    $("#card").classList.remove("on");
    $("#debrief").classList.remove("on");
    clearInterval(callTimer);
    callEl.classList.remove("on", "talking", "ringing"); callEl.hidden = true;
    showNote(false);
    placeTag(null);
    R.closeModal && R.closeModal();
    sceneEl.classList.remove("dim");
    if (R.state()) {}
  }
  let running = null, started = false;
  async function go(name) {
    setPaused(false);
    started = true;
    document.body.classList.add("playing");
    chSaid = 0; curLine = null;
    ctl.abort();
    ctl = new AbortController();
    cleanup();
    $("#start").classList.add("off");
    setTimeout(() => ($("#start").style.display = "none"), 950);
    $("#presenter").classList.remove("on");
    if (!["opening"].includes(name)) hud.classList.add("on");
    let n = name;
    const my = ctl;
    try {
      while (n && my === ctl) {
        if (segOf(n) !== segOf(running)) chSaid = 0;
        running = n;
        drawSeek();
        n = await CH[n]();
      }
    } catch (e) {
      if (!(e instanceof Abort)) console.error(e);
    }
  }
  window.__go = go;

  /* presenter menu */
  function drawPresenter() {
    $("#presenter").innerHTML = `<h2>Chapters</h2><p>Jump to any part. Keys: Space pause · ← replay line · → skip line · P menu · C captions · M sound · T transcript · N note</p>` +
      FLOW_LABELS.map(([g, items]) => `<div class="grp">${g}</div>` + items.map(([id, t, s]) => `<button class="jump" data-ch="${id}">${t}<small>${s}</small></button>`).join("")).join("");
    $("#presenter").querySelectorAll("[data-ch]").forEach((b) => (b.onclick = () => begin(b.dataset.ch)));
  }
  drawPresenter();

  /* ---------------- player: pause, replay, skip, chapter seek ---------------- */
  /* Chapters on the seek bar: [id, title, rough seconds (sets the width), lines on the main path (sets the fill)] */
  const SEG = [
    ["opening", "Opening film", 50, 5], ["watch", "Watch one go through", 80, 12], ["tryit", "Try one with help", 110, 9],
    ["d1", "Build the request (06:40)", 110, 8], ["d3", "The plan changes (09:15)", 60, 3], ["d4", "Read the status (11:30)", 50, 4],
    ["d5", "Confirm arrival (Day 2)", 60, 5], ["e", "The other side of the desk", 80, 4], ["debrief", "Debrief and job aid", 30, 2],
  ];
  const segOf = (n) => (n === "do" || n === "d2" ? "d1" : n);
  const segIdx = () => SEG.findIndex((g) => g[0] === segOf(running));
  const seekEl = $("#seek");
  seekEl.innerHTML = SEG.map(([id, t, sec], i) =>
    `<button class="seg" data-seg="${id}" style="flex:${sec}" aria-label="Chapter ${i + 1} of ${SEG.length}: ${t}"><span class="trk"><span class="fill"></span></span><span class="tip">${i + 1}. ${t}</span></button>`).join("");
  seekEl.querySelectorAll(".seg").forEach((b) => (b.onclick = () => begin(b.dataset.seg)));
  function drawSeek() {
    const ci = segIdx();
    seekEl.querySelectorAll(".seg").forEach((b, i) => {
      b.classList.toggle("done", i < ci);
      b.classList.toggle("cur", i === ci);
      b.toggleAttribute("aria-current", i === ci);
      if (i !== ci) b.querySelector(".fill").style.width = i < ci ? "100%" : "0";
    });
    const g = SEG[Math.max(0, ci)];
    $("#plNum").textContent = `Chapter ${Math.max(0, ci) + 1} of ${SEG.length}`;
    $("#plName").textContent = g[1];
  }
  drawSeek();
  /* live state: fill of the current chapter, and whether there is a line to replay or skip */
  function playerLoop() {
    const ci = segIdx();
    if (ci >= 0 && started) {
      let part = 0;
      if (curLine && !curLine.spoken && P.sound && voice.duration > 0) part = Math.min(1, voice.currentTime / voice.duration);
      else if (curLine && curLine.spoken) part = 1;
      const f = Math.min(0.97, Math.max(0, (chSaid - 1 + part) / SEG[ci][3]));
      const fill = seekEl.children[ci]?.querySelector(".fill");
      if (fill) fill.style.width = (f * 100).toFixed(1) + "%";
    }
    $("#plSkip").disabled = !curLine;
    $("#plBack").disabled = !started || (!curLine && !lastLine);
    requestAnimationFrame(playerLoop);
  }
  requestAnimationFrame(playerLoop);

  /* pause freezes the voice, sound, film clips, animations and every timer in the script */
  const held = [];
  function setPaused(v) {
    if (v === PAUSED || (v && !started)) return;
    PAUSED = v;
    document.body.classList.toggle("playing", !v);
    $("#pauseOv").classList.toggle("on", v);
    $("#plPlay").setAttribute("aria-label", v ? "Play (Space)" : "Pause (Space)");
    $("#plPlay").title = v ? "Play (Space)" : "Pause (Space)";
    if (v) {
      held.length = 0;
      [voice, music, ambA, ambB, ringA, ...sceneEl.querySelectorAll("video")].forEach((a) => { if (!a.paused) { a.pause(); held.push(a); } });
      stage.getAnimations({ subtree: true }).forEach((a) => { if (a.playState === "running") { a.pause(); a.__held = true; } });
      $("#pauseOv").focus();
    } else {
      held.splice(0).forEach((a) => a.play().catch(() => {}));
      stage.getAnimations({ subtree: true }).forEach((a) => { if (a.__held) { a.__held = false; a.play(); } });
    }
  }
  function replayLine() {
    if (!started) return;
    setPaused(false);
    if (curLine) { curLine.replay(); return; }
    if (!lastLine) return;
    const [spk, text] = LINES[lastLine];
    caption(spk, text); showBar();
    const back = () => { if (task) drawTask(); };
    if (P.sound) { voice.src = VO(lastLine); voice.playbackRate = RATE[lastLine] || 1; voice.onended = back; voice.play().catch(() => {}); }
    else after(est(text), back);
  }
  function skipLine() { if (curLine) { setPaused(false); curLine.skip(); } }
  function begin(ch) {
    if (!started) {
      toggleCc($("#optCc").checked);
      toggleSnd($("#optSnd").checked);
      setRm($("#optRm").checked);
    }
    startAudio();
    go(ch);
  }
  $("#plPlay").onclick = () => (started ? setPaused(!PAUSED) : begin(startAt));
  $("#pauseOv").onclick = () => setPaused(false);
  $("#plBack").onclick = replayLine;
  $("#plSkip").onclick = skipLine;
  document.addEventListener("visibilitychange", () => { if (document.hidden) setPaused(true); });

  /* HUD buttons + keys */
  function toggleCc(v) { P.cc = v ?? !P.cc; $("#ccBtn").setAttribute("aria-pressed", P.cc); $("#optCc").checked = P.cc; bar.classList.toggle("nocc", !P.cc && !bar.classList.contains("task")); }
  function toggleSnd(v) {
    P.sound = v ?? !P.sound;
    $("#sndBtn").setAttribute("aria-pressed", P.sound);
    $("#optSnd").checked = P.sound;
    if (!P.sound) { [music, ambA, ambB, voice, ringA].forEach((a) => a.pause()); }
    else if (!PAUSED) { if (musicVol) setMusic(musicVol); }
  }
  $("#ccBtn").onclick = () => toggleCc();
  $("#sndBtn").onclick = () => toggleSnd();
  $("#trBtn").onclick = () => $("#transcript").classList.toggle("on");
  $("#menuBtn").onclick = () => $("#presenter").classList.toggle("on");
  addEventListener("keydown", (e) => {
    if (e.target.matches("input, textarea, select")) return;
    const k = e.key.toLowerCase();
    if ((k === " " || k === "k") && !e.target.matches("button")) { e.preventDefault(); started ? setPaused(!PAUSED) : begin(startAt); }
    else if (k === "arrowleft" && !e.target.closest("#seek")) replayLine();
    else if (k === "arrowright" && !e.target.closest("#seek")) skipLine();
    else if (k === "p") $("#presenter").classList.toggle("on");
    else if (k === "c") toggleCc();
    else if (k === "m") toggleSnd();
    else if (k === "t") $("#transcript").classList.toggle("on");
    else if (k === "n" && $("#noteBtn").classList.contains("on")) showNote(!$("#notePop").classList.contains("on"));
    else if (k === "r") replayLine();
    else if (k === "escape") { $("#presenter").classList.remove("on"); $("#transcript").classList.remove("on"); showNote(false); }
  });

  /* start */
  let audioStarted = false;
  function startAudio() { audioStarted = true; }
  $("#startBtn").onclick = () => begin(startAt);

  /* boot */
  R.mount($("#roads"));
  presetDay1({ toggle: "receiving" });
  scene("title", { video: "v_title", loop: true, kb: "in" });
  if (params.get("present") === "1") $("#presenter").classList.add("on");
  /* ?chapter=x deep link. With sound, the start screen stays so the browser gets the click it needs before audio
     can play; Start then opens that chapter. ?mute=1 (testing) skips straight in. */
  const chq = params.get("chapter");
  var startAt = "opening";
  if (chq && CH[chq]) {
    startAt = chq;
    if (params.get("mute") === "1") { $("#start").style.display = "none"; toggleSnd(false); go(chq); }
  }
})();
