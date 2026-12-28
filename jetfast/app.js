/* JetFast project page. Every number is read from data/site.json, which website/tools/build_data.py builds from the paper's
   generated tables (tables/*.json); the comparison views come from data/views.json (website/tools/export_views.py). */
(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const C = { jf: "var(--jf)", gl: "var(--gl)", lm: "var(--lm)", lo: "var(--lo)" };
  const NAME = { jf: "JetFast", gl: "Gaussian-LIC2", lm: "GS-LIVM", lo: "GS-LIVO" };
  const SHORT = { jf: "JF", gl: "GL", lm: "LM", lo: "LO" };
  const METHODS = ["jf", "gl", "lm", "lo"];
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const fmt = (v, d) => (v == null || !isFinite(v) ? "–" : Number(v).toFixed(d));
  const fmtInt = (v) => Math.round(v).toLocaleString("en-US");
  const fmtMin = (m) => { if (m >= 60) { const h = Math.floor(m / 60); return `${h} h ${String(Math.round(m - 60 * h)).padStart(2, "0")} min`; } const s = Math.round(m * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const errors = [];
  window.addEventListener("error", (e) => { errors.push(String(e.message)); document.documentElement.setAttribute("data-errors", errors.join(" | ")); });

  /* ------------------------------------------------------------ theme */
  const themeBtn = $("#themeBtn");
  try { const t = localStorage.getItem("jf-theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) { /* storage unavailable */ }
  const listeners = [];
  const onTheme = (f) => listeners.push(f);
  themeBtn.addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = cur === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("jf-theme", next); } catch (e) { /* storage unavailable */ }
    listeners.forEach((f) => f());
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => listeners.forEach((f) => f()));

  /* ------------------------------------------------------------ helpers */
  const tip = $("#tip");
  function showTip(html, ev) {
    tip.innerHTML = html; tip.style.opacity = 1;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 16, y = ev.clientY + 16;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 16;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 16;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const hideTip = () => { tip.style.opacity = 0; };
  function whenVisible(el, fn, threshold = 0.25) {
    if (!("IntersectionObserver" in window)) { fn(); return; }
    const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) { io.disconnect(); fn(); } }); }, { threshold });
    io.observe(el);
  }
  function visibility(el, cb) {
    if (!("IntersectionObserver" in window)) { cb(true); return; }
    new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { threshold: 0.05 }).observe(el);
  }
  /* Muted inline videos that play while they are on screen. A start can be refused (Low Power Mode, a browser setting) or cut off (tab in the
     background, new source): it is retried when the tab comes back and at the next tap or key, and a play button shows until it works.
     With reduced motion or data saver, the videos start only on request. */
  function player(vids, boxes, hold) {
    const P = { on: false, ready: false, paused: false }; let asked = false, blocked = false, tries = 0;
    vids.forEach((v) => {
      v.muted = true; v.defaultMuted = true; v.playsInline = true;
      let lost = 0; // a dropped request would otherwise end the video for good: load it again, up to four times
      v.addEventListener("error", () => { if (lost++ < 4) setTimeout(() => { v.load(); P.play(); }, 700 * lost); }, true);
      v.addEventListener("loadeddata", () => { lost = 0; });
    });
    const btns = boxes.map((b) => {
      const x = document.createElement("button"); x.type = "button"; x.className = "vplay"; x.hidden = true; x.setAttribute("aria-label", "Play the video");
      x.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>';
      x.addEventListener("click", (e) => { e.stopPropagation(); P.ask(); }); b.appendChild(x); return x;
    });
    const waits = () => hold && !asked;
    const show = () => { const s = P.ready && (P.paused || blocked || waits()); btns.forEach((x) => { x.hidden = !s; }); };
    P.play = () => {
      show();
      if (!P.ready || !P.on || P.paused || waits() || document.hidden) return;
      Promise.all(vids.map((v) => v.play())).then(() => { blocked = false; tries = 0; show(); }, (e) => {
        if (e.name === "NotAllowedError") { blocked = true; show(); }
        else if (e.name === "AbortError" && tries++ < 8) setTimeout(P.play, 250);
      });
    };
    P.ask = () => { asked = true; P.paused = false; P.on = true; P.play(); };
    P.stop = () => { P.paused = true; vids.forEach((v) => v.pause()); show(); };
    P.see = (on) => { P.on = on; if (on) { tries = 0; P.play(); } else vids.forEach((v) => v.pause()); };
    const again = () => { tries = 0; if (P.on && vids.some((v) => v.paused)) P.play(); };
    document.addEventListener("visibilitychange", again); window.addEventListener("pageshow", again);
    ["click", "touchend", "keydown"].forEach((t) => document.addEventListener(t, (e) => { if (blocked && !boxes.some((b) => b.contains(e.target))) again(); }, { passive: true }));
    return P;
  }
  function seg(el, cb) {
    $$("button", el).forEach((b) => b.addEventListener("click", () => {
      if (b.disabled) return;
      $$("button", el).forEach((o) => o.setAttribute("aria-pressed", String(o === b)));
      cb(b.dataset.v, b);
    }));
    return () => $("button[aria-pressed='true']", el).dataset.v;
  }
  /* responsive chart: draw(width, animate) is called on mount and on resize */
  function mount(el, draw) {
    let w = 0;
    const run = (animate) => { const nw = Math.round(el.clientWidth); if (nw && nw !== w) { w = nw; draw(w, animate); } };
    run(true);
    let t; new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => run(false), 120); }).observe(el);
    return () => { w = 0; run(false); };
  }
  function svg(el, w, h) {
    el.innerHTML = "";
    return d3.select(el).append("svg").attr("class", "chart").attr("viewBox", `0 0 ${w} ${h}`).attr("width", w).attr("height", h);
  }
  const small = () => innerWidth < 640;

  /* ------------------------------------------------------------ hero video + numbers */
  const hv = $("#heroVideo"); let heroP = null;
  if (hv) {
    const saveData = !!(navigator.connection && navigator.connection.saveData);
    heroP = player([hv], [$("#heroPlay")], reduce || saveData);
    hv.addEventListener("playing", () => { const p = $(".hero .poster"); if (p) p.style.opacity = 0; });
    const startHero = () => { if (heroP.ready) return; heroP.ready = true; if (!reduce && !saveData) hv.preload = "auto"; heroP.play(); };
    if (document.readyState === "complete") setTimeout(startHero, 200); else window.addEventListener("load", () => setTimeout(startHero, 200), { once: true });
    visibility(hv, heroP.see);
  }
  function countUp() {
    $$(".stat").forEach((s, i) => {
      const n = $("[data-count]", s), bar = $(".bar i", s);
      const target = parseFloat(n.dataset.count), dec = +n.dataset.dec;
      if (!reduce) {
        if (bar) { bar.style.width = "0%"; requestAnimationFrame(() => requestAnimationFrame(() => { bar.style.width = bar.dataset.w; })); }
        const t0 = performance.now() + i * 120, dur = 1300;
        const step = (t) => { const k = Math.min(1, Math.max(0, (t - t0) / dur)); const e = 1 - Math.pow(1 - k, 3); n.textContent = (target * e).toFixed(dec); if (k < 1) requestAnimationFrame(step); };
        requestAnimationFrame(step);
      }
    });
  }
  whenVisible($(".numbers"), countUp, 0.3);

  /* nav highlight */
  const navLinks = $$(".nav li a");
  const secs = [...navLinks.map((a) => $(a.getAttribute("href"))).filter(Boolean), ...$$("section[data-nav]")];
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (!e.isIntersecting) return; const id = e.target.dataset.nav || e.target.id;
        navLinks.forEach((a) => { const on = a.getAttribute("href") === "#" + id; a.setAttribute("aria-current", String(on)); const ul = a.parentElement.parentElement; if (on && ul.scrollWidth > ul.clientWidth) ul.scrollTo({ left: ul.scrollLeft + a.getBoundingClientRect().left - ul.getBoundingClientRect().left - 4, behavior: "smooth" }); }); });
    }, { rootMargin: "-40% 0px -55% 0px" });
    secs.forEach((s) => io.observe(s));
  }

  /* a link to a section keeps its target while late content (charts, images, captions) still changes the page height, until the visitor scrolls */
  if ("ResizeObserver" in window) {
    let goal = null, until = 0, t0 = 0;
    const aim = (hash) => { goal = hash && hash.length > 1 ? document.getElementById(hash.slice(1)) : null; t0 = performance.now(); until = t0 + 8000; };
    const hold = () => { if (!goal || performance.now() > until) return; const pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
      if (Math.abs(goal.getBoundingClientRect().top - pad) > 4) goal.scrollIntoView({ behavior: performance.now() - t0 < 1200 && !reduce ? "smooth" : "instant" }); };
    new ResizeObserver(hold).observe(document.body);
    document.addEventListener("click", (e) => { const l = e.target.closest && e.target.closest('a[href^="#"]'); if (l && !l.classList.contains("soon")) { aim(l.getAttribute("href")); setTimeout(hold, 1500); } else goal = null; });
    ["wheel", "touchmove", "keydown", "pointerdown"].forEach((t) => window.addEventListener(t, () => { goal = null; }, { passive: true }));
    if (location.hash) aim(location.hash);
  }

  $$(".btn.soon").forEach((b) => b.addEventListener("click", (e) => e.preventDefault()));

  /* lightbox */
  const lb = $("#lightbox");
  $("#openPipeline").addEventListener("click", () => { $("img", lb).src = "media/pipeline.webp"; lb.hidden = false; $("#lbClose").focus(); });
  $("#lbClose").addEventListener("click", () => { lb.hidden = true; });
  lb.addEventListener("click", (e) => { if (e.target === lb) lb.hidden = true; });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") lb.hidden = true; });

  /* copy BibTeX */
  $("#copyBib").addEventListener("click", async () => {
    const lab = $("#copyBib span");
    try { await navigator.clipboard.writeText($("#bib").textContent); lab.textContent = "Copied"; }
    catch (e) { const r = document.createRange(); r.selectNodeContents($("#bib")); const s = getSelection(); s.removeAllRanges(); s.addRange(r); lab.textContent = "Selected, press Ctrl+C"; }
    setTimeout(() => { lab.textContent = "Copy"; }, 2200);
  });

  /* ------------------------------------------------------------ method: pipeline */
  function pipeline() {
    // Top: the four stages, with the contributions marked. Bottom: what passes each step on PAL (data/pipeline.json, read from the
    // telemetry of the reported RTX 3090 run by tools/export_pipeline.py).
    const el = $("#pipe");
    const M = (v) => (v >= 1e7 ? (v / 1e6).toFixed(1) + " M" : v >= 1e5 ? (v / 1e6).toFixed(2) + " M" : fmtInt(v));
    const ord = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");
    fetch("data/pipeline.json").then((r) => r.json()).then((P) => mount(el, (w, animate) => draw(P, w, animate))).catch(() => {});
    function draw(P, w, animate) {
      const four = w >= 680, gap = four ? 26 : 0, vgap = 30, bw = four ? (w - 3 * gap) / 4 : w, bh = 176;
      const B = ["in", "ins", "opt", "res"].map((k, i) => ({ k, x: four ? i * (bw + gap) : 0, y: four ? 0 : i * (bh + vgap), w: bw, h: bh }));
      const flowH = four ? bh : 4 * bh + 3 * vgap;
      // ---- counts
      const groups = [
        { t: "Input: frames", rows: [["accepted", P.frames], [`keyframes (every ${ord(P.keyframe_interval)})`, P.keyframes]], note: `The other ${fmtInt(P.held_out)} are held out; only their scans are used.` },
        { t: "Insertion: LiDAR returns passing", rows: [["in view and in range", P.returns], ["detail sampling", P.sampled], ["normal test", P.normal_ok], [`contribution limit (${P.contributor_limit})`, P.contributor_ok], ["necessity criterion", P.need_ok]] },
        { t: "Map: Gaussians", rows: [["inserted", P.inserted], ["after pruning", P.final]] },
        { t: "Each iteration: Gaussians (mean)", rows: [["GPU-resident", P.resident], ["in the chunks in view", P.in_view], ["visible, updated", P.visible]] },
        { t: "GPU memory", rows: [["budget", P.gpu_budget_gib, P.gpu_budget_gib.toFixed(1) + " GiB"], ["peak use", P.gpu_peak_gib, P.gpu_peak_gib.toFixed(1) + " GiB"]], note: P.paged_out ? "" : "Nothing was paged to disk." },
      ];
      const fcols = four ? [[0, 1], [2, 3, 4]] : [[0, 1, 2, 3, 4]];
      const fgap = 40, fw = four ? (w - fgap) / 2 : w, LW = four ? 168 : 150, VW = 100, rowH = 23, headH = 28, noteH = 22;
      const gh = (g) => headH + g.rows.length * rowH + (g.note ? noteH : 0) + 14;
      const fTop = flowH + 34, fH = Math.max(...fcols.map((c) => c.reduce((s_, i) => s_ + gh(groups[i]), 0)));
      const s = svg(el, w, fTop + fH);
      // ---- stage boxes
      const title = { in: ["Input", "image, LiDAR scan, pose"], ins: ["Insertion", "at LiDAR returns"], opt: ["Optimization", "Gaussians in view"], res: ["Residency", "GPU memory budget"] };
      const foot = { in: `keyframe: every ${ord(P.keyframe_interval)}`, ins: "sample, test, shape", opt: "gather, backward, Adam", res: "LRU chunks to disk" };
      const badges = { ins: ["3"], opt: ["1", "2"] };
      B.forEach((b) => {
        s.append("rect").attr("x", b.x + 0.75).attr("y", b.y + 0.75).attr("width", b.w - 1.5).attr("height", b.h - 1.5).style("fill", "var(--paper)").style("stroke", "var(--ink)").attr("stroke-width", 1.5);
        s.append("text").attr("x", b.x + 12).attr("y", b.y + 23).text(title[b.k][0]).style("font", "700 15px var(--display)").style("font-stretch", "110%");
        s.append("text").attr("x", b.x + 12).attr("y", b.y + 41).text(title[b.k][1]).style("font", "500 11px var(--mono)");
        s.append("text").attr("x", b.x + 12).attr("y", b.y + b.h - 12).text(foot[b.k]).style("font", "600 11px var(--mono)");
        (badges[b.k] || []).forEach((n, j, all) => {
          const cx = b.x + b.w - 16 - (all.length - 1 - j) * 22, cy = b.y + 19;
          s.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 9).style("fill", "var(--ink)");
          s.append("text").attr("x", cx).attr("y", cy + 4).attr("text-anchor", "middle").text(n).style("font", "700 11.5px var(--mono)").style("fill", "var(--paper)");
        });
      });
      const area = (b) => ({ x: b.x + 12, y: b.y + 54, w: b.w - 24, h: b.h - 54 - 34 });
      const Bk = Object.fromEntries(B.map((b) => [b.k, b]));
      // input: frames (every Nth a keyframe, one rejected for a missing pose) and the scan buffer merging into the keyframe returns
      {
        const a = area(Bk.in), n = 8, fg = 4, fs = Math.min(17, (a.w - (n - 1) * fg) / n);
        for (let i = 0; i < n; i++) {
          const x = a.x + i * (fs + fg), key = i % P.keyframe_interval === 0, bad = i === 6;
          s.append("rect").attr("x", x).attr("y", a.y).attr("width", fs).attr("height", fs).style("fill", key ? "var(--jf-soft)" : "none").style("stroke", key ? "var(--ink)" : "var(--line-strong)").attr("stroke-width", key ? 1.5 : 1);
          if (bad) s.append("path").attr("d", `M${x + 3},${a.y + 3} L${x + fs - 3},${a.y + fs - 3} M${x + fs - 3},${a.y + 3} L${x + 3},${a.y + fs - 3}`).style("stroke", "var(--ink)").attr("stroke-width", 1.6);
        }
        const by = a.y + fs + 16, mx = a.x + a.w * 0.56;
        for (let r = 0; r < P.scan_buffer; r++) for (let j = 0; j < 9; j++) {
          s.append("circle").attr("cx", a.x + 2 + j * (a.w * 0.46 / 9) + r * 2.2).attr("cy", by + r * 7 + 2 * Math.sin(j / 1.7 + r)).attr("r", 1.5).style("fill", "var(--lidar)").style("opacity", 0.45 + 0.55 * (r + 1) / P.scan_buffer);
        }
        s.append("path").attr("d", `M${mx},${by - 2} L${mx + 8},${by + (P.scan_buffer - 1) * 3.5} L${mx},${by + (P.scan_buffer - 1) * 7 + 2}`).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.2);
        for (let j = 0; j < 22; j++) s.append("circle").attr("cx", mx + 16 + j * ((a.w * 0.44 - 18) / 22)).attr("cy", by + (P.scan_buffer - 1) * 3.5 + 2 * Math.sin(j / 1.3)).attr("r", 1.5).style("fill", "var(--lidar)");
      }
      // insertion: returns pass three tests; the survivors become Gaussians flat along the normal and stretched along the image edge
      {
        const a = area(Bk.ins), gx = [0.22, 0.4, 0.58, 0.76].map((f) => a.x + f * a.w), rng = d3.randomLcg(11);
        const lanes = [[a.x + 2, gx[0] - 6, 12], [gx[0] + 6, gx[1] - 6, 8], [gx[1] + 6, gx[2] - 6, 8], [gx[2] + 6, gx[3] - 6, 4], [gx[3] + 6, a.x + a.w * 0.8, 0]];
        lanes.forEach(([x0, x1, k]) => { for (let i = 0; i < k; i++) s.append("circle").attr("cx", x0 + rng() * (x1 - x0)).attr("cy", a.y + 4 + rng() * (a.h - 8)).attr("r", 1.8).style("fill", "var(--lidar)"); });
        gx.forEach((x) => s.append("line").attr("x1", x).attr("x2", x).attr("y1", a.y - 2).attr("y2", a.y + a.h + 2).style("stroke", "var(--ink)").attr("stroke-width", 1.4).attr("stroke-dasharray", "3 3"));
        [[0.25, -25], [0.55, 15], [0.82, -5]].forEach(([f, ang]) => {
          const cx = a.x + a.w * 0.9, cy = a.y + f * a.h;
          s.append("ellipse").attr("cx", cx).attr("cy", cy).attr("rx", 10).attr("ry", 3.4).attr("transform", `rotate(${ang} ${cx} ${cy})`).style("fill", "var(--jf)").style("fill-opacity", 0.8).style("stroke", "var(--jf)");
          const r = (ang - 90) * Math.PI / 180;
          s.append("line").attr("x1", cx).attr("y1", cy).attr("x2", cx + 8 * Math.cos(r)).attr("y2", cy + 8 * Math.sin(r)).style("stroke", "var(--ink)").attr("stroke-width", 1.2);
        });
      }
      // optimization: 10 m chunks, the chunks in view (blue) around a camera, and the optimizer loop (yellow)
      let orbit = null;
      {
        const a = area(Bk.opt), nx = 5, ny = 3, c = Math.min(a.w / nx, a.h / ny), ox = a.x + (a.w - nx * c) / 2, oy = a.y;
        const inView = new Set(["2,0", "3,0", "2,1", "3,1", "2,2", "3,2"]);
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
          const on = inView.has(`${i},${j}`), rng = d3.randomLcg(i * 7 + j * 13 + 1);
          s.append("rect").attr("x", ox + i * c).attr("y", oy + j * c).attr("width", c).attr("height", c).style("fill", on ? "var(--jf-soft)" : "none").style("stroke", on ? "var(--ink)" : "var(--line-strong)").attr("stroke-width", on ? 1.4 : 0.8);
          for (let q = 0; q < 3; q++) { const ex = ox + i * c + 5 + rng() * (c - 10), ey = oy + j * c + 5 + rng() * (c - 10); s.append("ellipse").attr("cx", ex).attr("cy", ey).attr("rx", 3.6).attr("ry", 1.5).attr("transform", `rotate(${rng() * 180} ${ex} ${ey})`).style("fill", on ? "var(--jf)" : "var(--line-strong)"); }
        }
        const cx = ox + 3 * c, cy = oy + ny * c;
        s.append("path").attr("d", `M${cx},${cy} L${cx - 1.05 * c},${oy} L${cx + 1.05 * c},${oy} Z`).style("fill", "var(--hl)").style("fill-opacity", 0.25).style("stroke", "var(--ink)").attr("stroke-dasharray", "3 3");
        s.append("rect").attr("x", cx - 7).attr("y", cy - 5).attr("width", 14).attr("height", 10).style("fill", "var(--ink)");
        orbit = { cx: cx, cy: oy + c * 1.2, r: c * 0.55, dot: s.append("circle").attr("r", 4).style("fill", "var(--hl)").style("stroke", "var(--ink)") };
        s.append("circle").attr("cx", orbit.cx).attr("cy", orbit.cy).attr("r", orbit.r).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-dasharray", "2 3");
        orbit.dot.attr("cx", orbit.cx + orbit.r).attr("cy", orbit.cy);
      }
      // residency: chunks on the GPU, least recently used ones paged to disk and back
      {
        const a = area(Bk.res), gw = a.w * 0.56, dx = a.x + gw + 22, dw = a.w - gw - 22, cyl = 6;
        s.append("rect").attr("x", a.x).attr("y", a.y).attr("width", gw).attr("height", a.h).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.2);
        s.append("text").attr("x", a.x + 5).attr("y", a.y + 13).text("GPU").style("font", "700 11px var(--mono)");
        const c = Math.min((gw - 12) / 3, (a.h - 22) / 2) - 3;
        [[0, 0, 1], [1, 0, 1], [2, 0, 0], [0, 1, 1], [1, 1, 0], [2, 1, 0]].forEach(([i, j, on]) => s.append("rect").attr("x", a.x + 6 + i * (c + 3)).attr("y", a.y + 19 + j * (c + 3)).attr("width", c).attr("height", c).style("fill", on ? "var(--jf-soft)" : "none").style("stroke", on ? "var(--ink)" : "var(--line-strong)").attr("stroke-width", on ? 1.3 : 1));
        s.append("path").attr("d", `M${dx},${a.y + cyl} v${a.h - 2 * cyl} a${dw / 2},${cyl} 0 0 0 ${dw},0 v${-(a.h - 2 * cyl)}`).style("fill", "var(--panel)").style("stroke", "var(--ink)").attr("stroke-width", 1.2);
        s.append("ellipse").attr("cx", dx + dw / 2).attr("cy", a.y + cyl).attr("rx", dw / 2).attr("ry", cyl).style("fill", "var(--panel)").style("stroke", "var(--ink)").attr("stroke-width", 1.2);
        s.append("text").attr("x", dx + dw / 2).attr("y", a.y + a.h / 2 + 8).attr("text-anchor", "middle").text("disk").style("font", "700 11px var(--mono)");
        const arrow = (y, dir) => { const x0 = a.x + gw + 3, x1 = dx - 3, [f, t] = dir > 0 ? [x0, x1] : [x1, x0]; s.append("line").attr("x1", f).attr("x2", t - 6 * dir).attr("y1", y).attr("y2", y).style("stroke", "var(--ink)").attr("stroke-width", 1.4); s.append("path").attr("d", `M${t},${y} l${-7 * dir},-4 v8 z`).style("fill", "var(--ink)"); };
        arrow(a.y + a.h * 0.32, 1); arrow(a.y + a.h * 0.68, -1);
      }
      // flows between the stages
      for (let i = 0; i < 3; i++) {
        const p = B[i], q = B[i + 1];
        if (four) { const y = p.y + p.h / 2, x0 = p.x + p.w + 3, x1 = q.x - 3; s.append("line").attr("x1", x0).attr("x2", x1 - 7).attr("y1", y).attr("y2", y).style("stroke", "var(--ink)").attr("stroke-width", 1.6); s.append("path").attr("d", `M${x1},${y} l-8,-5 v10 z`).style("fill", "var(--ink)"); }
        else { const x = p.x + p.w / 2, y0 = p.y + p.h + 3, y1 = q.y - 3; s.append("line").attr("x1", x).attr("x2", x).attr("y1", y0).attr("y2", y1 - 7).style("stroke", "var(--ink)").attr("stroke-width", 1.6); s.append("path").attr("d", `M${x},${y1} l-5,-8 h10 z`).style("fill", "var(--ink)"); }
      }
      // ---- counts: one bar per step, scaled to the first row of its group
      s.append("line").attr("x1", 0).attr("x2", w).attr("y1", flowH + 17).attr("y2", flowH + 17).style("stroke", "var(--line)");
      const bars = [];
      fcols.forEach((col, ci) => {
        let y = fTop; const cx = ci * (fw + fgap), bmax = fw - LW - VW;
        col.forEach((gi) => {
          const g = groups[gi], ref = g.rows[0][1];
          s.append("text").attr("x", cx).attr("y", y + 12).text(g.t).style("font", "700 13px var(--text)");
          y += headH;
          g.rows.forEach(([lab, v, txt], ri) => {
            s.append("text").attr("x", cx).attr("y", y + 4).text(lab).style("font", "500 12.5px var(--text)");
            const bwid = Math.max(1.5, bmax * v / ref);
            bars.push(s.append("rect").attr("x", cx + LW).attr("y", y - 6).attr("height", 11).attr("width", bwid).attr("data-w", bwid).style("fill", ri ? "var(--jf)" : "var(--line-strong)"));
            s.append("text").attr("x", cx + LW + bwid + 6).attr("y", y + 4).text((txt || M(v)) + (ri ? ` (${Math.round(100 * v / ref)} %)` : "")).style("font", "600 12px var(--mono)");
            y += rowH;
          });
          if (g.note) { s.append("text").attr("x", cx).attr("y", y + 4).text(g.note).style("font", "400 12.5px var(--text)"); y += noteH; }
          y += 14;
        });
      });
      if (animate && !reduce) whenVisible(el, () => bars.forEach((b, i) => b.attr("width", 0).transition().duration(700).delay(i * 60).attr("width", +b.attr("data-w"))), 0.1);
      if (!reduce && orbit) {
        let raf; const t0 = performance.now();
        const frame = (t) => { if (!orbit.dot.node().isConnected) return; const e = (t - t0) / 1000 * 2 * Math.PI * 0.8; orbit.dot.attr("cx", orbit.cx + orbit.r * Math.cos(e)).attr("cy", orbit.cy + orbit.r * Math.sin(e)); raf = requestAnimationFrame(frame); };
        visibility(el, (v) => { cancelAnimationFrame(raf); if (v) raf = requestAnimationFrame(frame); });
      }
    }
  }

  /* ------------------------------------------------------------ method: kernel */
  function kernel() {
    const el = $("#kernelPlot"), A = $("#kA"), Ao = $("#kAo");
    let tauG = 1 / 255; const tauE = 0.02, sigma = 6.5; // px, one standard deviation of the projected Gaussian
    const qG = (a, t) => (a > t ? 2 * Math.log(a / t) : 0), qE = (a, t) => (a > t ? 6 * (1 - t / a) : 0);
    let draw;
    const redraw = mount(el, (w) => {
      const narrow = w < 560, h = narrow ? 610 : 300;
      const s = svg(el, w, h);
      const P = narrow ? { x: 46, y: 18, w: w - 60, h: 220 } : { x: 46, y: 18, w: w * 0.5 - 70, h: 232 };
      const G = narrow ? { x: 10, y: 340, w: w - 20, h: 260 } : { x: w * 0.5 + 10, y: 14, w: w * 0.5 - 20, h: 270 };
      const x = d3.scaleLinear().domain([0, 13]).range([P.x, P.x + P.w]);
      const y = d3.scaleLinear().domain([0, 1]).range([P.y + P.h, P.y]);
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${P.y + P.h})`).call(d3.axisBottom(x).ticks(6).tickSizeOuter(0));
      s.append("g").attr("class", "axis tick").attr("transform", `translate(${P.x},0)`).call(d3.axisLeft(y).ticks(5).tickSizeOuter(0));
      s.append("text").attr("x", P.x + P.w).attr("y", P.y + P.h + 34).attr("text-anchor", "end").text("squared radius q (in σ²)").style("font", "500 12px var(--mono)");
      s.append("text").attr("x", P.x + 8).attr("y", P.y + 2).text("α").style("font", "600 13px var(--mono)");
      const gE = s.append("path").style("fill", "none").style("stroke", "var(--jf)").attr("stroke-width", 2.6);
      const gG = s.append("path").style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 2).attr("stroke-dasharray", "5 4");
      const cutE = s.append("line").style("stroke", "var(--jf)").attr("stroke-width", 1).attr("stroke-dasharray", "2 3");
      const cutG = s.append("line").style("stroke", "var(--ink)").attr("stroke-width", 1).attr("stroke-dasharray", "2 3");
      const vE = s.append("line").style("stroke", "var(--jf)").attr("stroke-width", 1.6);
      const vG = s.append("line").style("stroke", "var(--ink)").attr("stroke-width", 1.6);
      s.append("line").attr("x1", x(6)).attr("x2", x(6)).attr("y1", y(0)).attr("y2", y(1)).style("stroke", "var(--jf)").attr("stroke-width", 0.8).style("opacity", 0.5);
      s.append("text").attr("x", x(6) + 4).attr("y", y(1) + 4).text("q = 6").style("font", "500 11.5px var(--mono)");
      // footprint panel
      const cell = 16, n = Math.floor(Math.min(G.w - 10, G.h - 56) / 16) | 0, side = n * 16; // grid of n x n tiles of 16 px in drawing units
      const scale = side / (8 * 16);  // the drawing shows an 8 x 8 tile window (128 px)
      const ox = G.x + (G.w - side) / 2, oy = G.y + 4;
      const fp = s.append("g");
      for (let i = 0; i <= 8; i++) {
        fp.append("line").attr("x1", ox + i * 16 * scale).attr("x2", ox + i * 16 * scale).attr("y1", oy).attr("y2", oy + side).style("stroke", "var(--line)");
        fp.append("line").attr("y1", oy + i * 16 * scale).attr("y2", oy + i * 16 * scale).attr("x1", ox).attr("x2", ox + side).style("stroke", "var(--line)");
      }
      const tilesG = fp.append("g"), tilesE = fp.append("g");
      const cx = ox + side / 2 + 3 * scale, cy = oy + side / 2 - 2 * scale;
      const cG = fp.append("circle").attr("cx", cx).attr("cy", cy).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.8).attr("stroke-dasharray", "5 4");
      const cE = fp.append("circle").attr("cx", cx).attr("cy", cy).style("fill", "var(--jf)").style("fill-opacity", 0.18).style("stroke", "var(--jf)").attr("stroke-width", 2.4);
      fp.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 2.5).style("fill", "var(--ink)");
      const lab = s.append("g").attr("transform", `translate(${G.x + 4},${oy + side + 22})`);
      const lE = lab.append("text").style("font", "600 13px var(--mono)");
      const lG = lab.append("text").attr("y", 19).style("font", "600 13px var(--mono)");
      const legend = s.append("g").attr("transform", `translate(${narrow ? P.x - 30 : x(6.6)},${narrow ? P.y + P.h + 58 : P.y + 30})`);
      legend.append("line").attr("x2", 20).style("stroke", "var(--jf)").attr("stroke-width", 2.6); const tE = legend.append("text").attr("x", 26).attr("y", 4).style("font", "500 12px var(--text)");
      legend.append("line").attr("y1", 19).attr("y2", 19).attr("x2", 20).style("stroke", "var(--ink)").attr("stroke-width", 2).attr("stroke-dasharray", "5 4"); const tG = legend.append("text").attr("x", 26).attr("y", 23).style("font", "500 12px var(--text)");
      draw = (dur) => {
        const a = +A.value; Ao.textContent = a.toFixed(2);
        const qs = d3.range(0, 13.01, 0.05);
        const t = s.transition().duration(dur);
        gE.datum(qs).transition(t).attr("d", d3.line().x((q) => x(q)).y((q) => y(a * Math.max(0, 1 - q / 6))));
        gG.datum(qs).transition(t).attr("d", d3.line().x((q) => x(q)).y((q) => y(a * Math.exp(-q / 2))));
        const qe = qE(a, tauE), qg = Math.min(qG(a, tauG), 13);
        cutE.transition(t).attr("x1", P.x).attr("x2", P.x + P.w).attr("y1", y(tauE)).attr("y2", y(tauE));
        cutG.transition(t).attr("x1", P.x).attr("x2", P.x + P.w).attr("y1", y(tauG)).attr("y2", y(tauG)).style("opacity", Math.abs(tauG - tauE) < 1e-4 ? 0 : 1);
        vE.transition(t).attr("x1", x(qe)).attr("x2", x(qe)).attr("y1", y(0)).attr("y2", y(tauE));
        vG.transition(t).attr("x1", x(qg)).attr("x2", x(qg)).attr("y1", y(0)).attr("y2", y(tauG));
        tE.text(`Epanechnikov (JetFast): q ≤ ${qe.toFixed(1)}`);
        tG.text(`Gaussian (3DGS): q ≤ ${qG(a, tauG).toFixed(1)}`);
        const rE = Math.sqrt(qe) * sigma, rG = Math.sqrt(qG(a, tauG)) * sigma; // radii in px
        cE.transition(t).attr("r", rE * scale); cG.transition(t).attr("r", rG * scale);
        const cover = (r) => { const out = []; const px = (cx - ox) / scale, py = (cy - oy) / scale; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const nx_ = Math.max(i * 16, Math.min(px, i * 16 + 16)), ny_ = Math.max(j * 16, Math.min(py, j * 16 + 16)); if ((nx_ - px) ** 2 + (ny_ - py) ** 2 < r * r) out.push([i, j]); } return out; };
        const kE = cover(rE), kG = cover(rG);
        const tl = (g, d, sty) => { const sel = g.selectAll("rect").data(d, (q) => q.join()); sel.exit().remove(); sel.enter().append("rect").attr("x", (q) => ox + q[0] * 16 * scale).attr("y", (q) => oy + q[1] * 16 * scale).attr("width", 16 * scale).attr("height", 16 * scale).each(function () { sty(d3.select(this)); }); };
        tl(tilesG, kG, (r) => r.style("fill", "var(--ink)").style("fill-opacity", 0.07).style("stroke", "var(--ink)").attr("stroke-width", 0.8));
        tl(tilesE, kE, (r) => r.style("fill", "var(--jf)").style("fill-opacity", 0.22));
        lE.text(`Epanechnikov: ${kE.length} tiles, ${Math.round(rE)} px radius`).style("fill", "var(--jf)");
        lG.text(`Gaussian:     ${kG.length} tiles, ${Math.round(rG)} px radius`);
      };
      draw(0);
    });
    A.addEventListener("input", () => draw && draw(0));
    seg($("#kCut"), (v) => { tauG = +v; draw && draw(500); });
  }

  /* ------------------------------------------------------------ method: sub-tile canvas */
  function subtile() {
    const cv = $("#subtileCanvas"), ctx = cv.getContext("2d");
    let mode = 8, userSet = false, start = performance.now(), W = 0, H = 0, L = null, raf;
    const getMode = seg($("#stMode"), (v) => { mode = +v; userSet = true; start = performance.now(); });
    // footprints in tile pixels (16 x 16): A in the upper-left sub-tile, B spanning the right half
    const fpA = { x: 3.6, y: 3.4, rx: 2.6, ry: 2.2, a: 0 }, fpB = { x: 12.2, y: 9.2, rx: 2.8, ry: 5.4, a: 0.25 };
    const inside = (f, px, py) => { const dx = px + 0.5 - f.x, dy = py + 0.5 - f.y, c = Math.cos(f.a), s_ = Math.sin(f.a); const u = (dx * c + dy * s_) / f.rx, v = (-dx * s_ + dy * c) / f.ry; return u * u + v * v <= 1; };
    const order = (subs) => subs.flatMap(([sx, sy, n]) => { const o = []; for (let y = sy; y < sy + n; y++) for (let x = sx; x < sx + n; x++) o.push([x, y]); return o; });
    const plan = { 16: [{ g: "A", px: order([[0, 0, 16]]) }, { g: "B", px: order([[0, 0, 16]]) }], 8: [{ g: "A", px: order([[0, 0, 8]]) }, { g: "B", px: order([[8, 0, 8], [8, 8, 8]]) }] };
    const total = (m) => plan[m].reduce((s, p) => s + p.px.length, 0);
    function layout() {
      const r = cv.getBoundingClientRect(); const dpr = Math.min(2, devicePixelRatio || 1);
      W = Math.round(r.width); const wide = W >= 600;
      const cell = wide ? Math.min(24, (W * 0.5 - 40) / 16) : Math.min(22, (W - 40) / 16);
      H = Math.round(wide ? 16 * cell + 70 : 16 * cell + 320);
      cv.style.height = H + "px"; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      L = { wide, cell, ox: wide ? 24 : (W - 16 * cell) / 2, oy: 34, px: wide ? 24 + 16 * cell + 34 : 20, py: wide ? 34 : 34 + 16 * cell + 34 };
    }
    layout(); // final height from the start, so that the sections below do not move when the canvas comes into view
    function frame(t) {
      if (!L) layout();
      const col = { ink: css("--ink"), jf: css("--jf"), sky: css("--sky"), line: css("--line"), panel: css("--panel"), paper: css("--paper"), hl: css("--hl") };
      const speed = 190; // pixels per second of the animation
      const T = total(mode), el = (t - start) / 1000, done = Math.min(T, Math.floor(el * speed));
      if (!userSet && el * speed > T + speed * 1.6) { mode = mode === 8 ? 16 : 8; $$("#stMode button").forEach((b) => b.setAttribute("aria-pressed", String(+b.dataset.v === mode))); start = t; }
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = col.panel; ctx.fillRect(0, 0, W, H);
      const { cell, ox, oy } = L;
      ctx.font = "600 13px IBM Plex Mono, monospace"; ctx.fillStyle = col.ink; ctx.textBaseline = "alphabetic";
      ctx.fillText(mode === 16 ? "One 16×16 px tile" : "Four 8×8 px sub-tiles", ox, oy - 12);
      ctx.fillStyle = col.paper; ctx.fillRect(ox, oy, 16 * cell, 16 * cell);
      // traversed pixels
      let k = done;
      const tint = { A: col.jf, B: col.sky };
      for (const p of plan[mode]) {
        const n = Math.min(k, p.px.length); k -= n;
        ctx.globalAlpha = 0.28; ctx.fillStyle = tint[p.g];
        for (let i = 0; i < n; i++) { const [x, y] = p.px[i]; ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell); }
        ctx.globalAlpha = 1;
        if (n > 0 && n < p.px.length) { const [x, y] = p.px[n - 1]; ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.strokeRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2); }
      }
      // grid
      ctx.strokeStyle = col.line; ctx.lineWidth = 1;
      for (let i = 0; i <= 16; i++) { ctx.beginPath(); ctx.moveTo(ox + i * cell + .5, oy); ctx.lineTo(ox + i * cell + .5, oy + 16 * cell); ctx.stroke(); ctx.beginPath(); ctx.moveTo(ox, oy + i * cell + .5); ctx.lineTo(ox + 16 * cell, oy + i * cell + .5); ctx.stroke(); }
      ctx.strokeStyle = col.ink; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, 16 * cell, 16 * cell);
      if (mode === 8) { ctx.beginPath(); ctx.moveTo(ox + 8 * cell, oy); ctx.lineTo(ox + 8 * cell, oy + 16 * cell); ctx.moveTo(ox, oy + 8 * cell); ctx.lineTo(ox + 16 * cell, oy + 8 * cell); ctx.stroke(); }
      // footprints
      for (const [f, c, name] of [[fpA, col.jf, "A"], [fpB, col.sky, "B"]]) {
        ctx.save(); ctx.translate(ox + f.x * cell, oy + f.y * cell); ctx.rotate(f.a);
        ctx.beginPath(); ctx.ellipse(0, 0, f.rx * cell, f.ry * cell, 0, 0, 2 * Math.PI); ctx.fillStyle = c; ctx.globalAlpha = 0.55; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = col.ink; ctx.lineWidth = 1.5; ctx.stroke(); ctx.restore();
        ctx.fillStyle = col.ink; ctx.font = "700 15px Archivo, sans-serif"; ctx.fillText(name, ox + f.x * cell - 5, oy + f.y * cell + 5);
      }
      // right / lower panel: lists and counters
      const { px, py } = L; let y = py;
      ctx.fillStyle = col.ink; ctx.font = "600 13px IBM Plex Mono, monospace";
      ctx.fillText("Binning", px, y); y += 22; ctx.font = "500 14px IBM Plex Mono, monospace";
      if (mode === 16) ctx.fillText("tile: [A, B]   1 list, 2 entries", px, y);
      else { ctx.fillText("[A]  [B]", px, y); ctx.fillText("[ ]  [B]   4 lists, 3 entries", px, y + 20); y += 20; }
      y += 40; ctx.font = "600 13px IBM Plex Mono, monospace"; ctx.fillText("Pixels visited by the backward pass", px, y); y += 16;
      const bw = Math.max(120, W - px - 24), sc = bw / 512;
      for (const m of [16, 8]) {
        const v = m === mode ? done : total(m), full = total(m);
        ctx.fillStyle = col.paper; ctx.fillRect(px, y, bw, 22);
        ctx.fillStyle = m === 8 ? col.jf : col.ink; ctx.globalAlpha = m === mode ? 1 : 0.35; ctx.fillRect(px, y, full * sc * (m === mode ? v / full : 1), 22); ctx.globalAlpha = 1;
        ctx.fillStyle = col.ink; ctx.font = "600 13px IBM Plex Mono, monospace";
        ctx.fillText(`${m}×${m}: ${m === mode ? v : full} px`, px + 6, y + 37); y += 52;
      }
      ctx.font = "500 13px IBM Plex Sans, sans-serif"; ctx.fillStyle = col.ink;
      ctx.fillText("Shaded: pixels visited, per Gaussian.", px, y + 4);
      raf = requestAnimationFrame(frame);
    }
    new ResizeObserver(() => { L = null; }).observe(cv);
    visibility(cv, (v) => { cancelAnimationFrame(raf); if (v) { start = performance.now(); raf = requestAnimationFrame(frame); } else if (reduce) frame(performance.now() + 1e6); });
    if (reduce) { start = -1e9; userSet = true; }
  }

  /* ------------------------------------------------------------ results: every evaluation, every metric */
  function dots(D) {
    const el = $("#dots"), cap = $("#dotsCap");
    const E = D.evaluations;
    const spec = {
      lpips: { lab: "LPIPS", log: false, dec: 3, get: (e, m) => e.means[m].lpips, best: "min" },
      depth_l1: { lab: "Depth L1 (m, log scale)", log: true, dec: 3, get: (e, m) => e.means[m].depth_l1, best: "min" },
      psnr: { lab: "PSNR (dB)", log: false, dec: 2, get: (e, m) => e.means[m].psnr, best: "max" },
      ssim: { lab: "SSIM", log: false, dec: 3, get: (e, m) => e.means[m].ssim, best: "max" },
      rtf: { lab: "Mapping time / sensor time (log scale)", log: true, dec: 2, get: (e, m) => e.rtf[m], best: "min" },
      gaussians: { lab: "Gaussians in the final map (log scale)", log: true, dec: 0, get: (e, m) => e.gaussians[m], best: "min" },
      memory: { lab: "Peak GPU + host memory (GiB, log scale)", log: true, dec: 1, get: (e, m) => (e.memory_gib || {})[m], best: "min" },
    };
    const caps = {
      lpips: () => `JetFast has the lowest LPIPS on all ${E.length} evaluations.`,
      depth_l1: () => `JetFast has the lowest depth error on all ${E.length} evaluations; Gaussian-LIC2's error is ${D.totals.depth_ratio_geomean.toFixed(1)} times as large on average (geometric mean).`,
      psnr: () => `JetFast and Gaussian-LIC2 are on par: JetFast has the higher PSNR on ${D.best_counts.psnr.jf}, Gaussian-LIC2 on ${D.best_counts.psnr.gl} evaluations; the median difference is ${D.totals.psnr_median_difference_jf_minus_gl.toFixed(2)} dB.`,
      ssim: () => { const r = (v) => +v.toFixed(3), j = E.filter((e) => r(e.means.jf.ssim) > r(e.means.gl.ssim)).length, g = E.filter((e) => r(e.means.gl.ssim) > r(e.means.jf.ssim)).length, t = E.filter((e) => r(e.means.gl.ssim) === r(e.means.jf.ssim));
        return `JetFast has the higher SSIM on ${j} evaluations, Gaussian-LIC2 on ${g}${t.length ? `; tied on ${t.map((e) => e.code).join(" and ")}` : ""}.`; },
      rtf: () => `A factor of 1 means the map is final when the recording ends. JetFast finishes at the end of every recording (factor ${d3.max(E, (e) => e.rtf.jf).toFixed(3)} at most). GS-LIVO and GS-LIVM factors include their playback harness.`,
      gaussians: () => { const r = E.map((e) => e.gaussians.gl / e.gaussians.jf), nlo = E.filter((e) => d3.least(METHODS.filter((m) => e.gaussians[m]), (m) => e.gaussians[m]) === "lo").length;
        return `Gaussians in the final map. GS-LIVO keeps the smallest map on ${nlo} of the ${E.length} evaluations, at a far higher depth error; Gaussian-LIC2 keeps ${d3.min(r).toFixed(1)} to ${d3.max(r).toFixed(1)} times as many Gaussians as JetFast.`; },
      memory: () => { const j = E.map((e) => e.memory_gib.jf), g = E.map((e) => e.memory_gib.gl);
        return `Peak GPU memory plus peak host memory of the mapping process: JetFast ${d3.min(j).toFixed(1)} to ${d3.max(j).toFixed(1)} GiB, Gaussian-LIC2 ${d3.min(g).toFixed(1)} to ${d3.max(g).toFixed(1)} GiB. Both GPU peaks are memory reserved by the PyTorch allocator, not the memory strictly required.`; },
    };
    let metric = "lpips", api = null;
    const draw = (w, animate) => {
      const narrow = w < 560, rowH = narrow ? 24 : 27, top = 26, left = narrow ? 58 : 76, right = 18;
      const h = top + E.length * rowH + 40;
      const s = svg(el, w, h);
      const x = d3.scaleLinear(), y = (i) => top + i * rowH + rowH / 2;
      const gGrid = s.append("g").attr("class", "grid"), gAxis = s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${top + E.length * rowH + 4})`);
      const xlab = s.append("text").attr("x", w - right).attr("y", h - 2).attr("text-anchor", "end").style("font", "500 12px var(--mono)");
      E.forEach((e, i) => {
        if (e.kind !== "mapped" && (i === 0 || E[i - 1].kind === "mapped")) s.append("line").attr("x1", 0).attr("x2", w).attr("y1", top + i * rowH).attr("y2", top + i * rowH).style("stroke", "var(--ink)").attr("stroke-dasharray", "3 3");
        if (i % 2 === 1) s.append("rect").attr("x", left - 6).attr("width", w - left + 6 - right + 12).attr("y", top + i * rowH).attr("height", rowH).style("fill", "var(--panel)").style("opacity", 0.7);
        s.append("text").attr("x", 0).attr("y", y(i) + 4.5).text(e.code + (e.kind === "mapped" ? "" : " †")).style("font", "600 12.5px var(--mono)");
      });
      const gLinks = s.append("g"), gDots = s.append("g");
      const update = (dur) => {
        const sp = spec[metric];
        const vals = E.flatMap((e) => METHODS.map((m) => sp.get(e, m))).filter((v) => v != null && isFinite(v) && v > 0);
        let lo = d3.min(vals), hi = d3.max(vals);
        if (sp.log) { x.domain([lo / 1.15, hi * 1.15]); } else { const pad = (hi - lo) * 0.06; x.domain([Math.max(0, lo - pad), hi + pad]); }
        const xs = sp.log ? d3.scaleLog().domain(x.domain()).range([left, w - right]) : d3.scaleLinear().domain(x.domain()).range([left, w - right]).nice();
        const ax = d3.axisBottom(xs).ticks(narrow ? 4 : 7, sp.log ? (metric === "gaussians" ? "~s" : "~g") : undefined).tickSizeOuter(0);
        const t = s.transition().duration(dur);
        gAxis.transition(t).call(ax);
        gGrid.transition(t).call(d3.axisBottom(xs).ticks(narrow ? 4 : 7).tickSize(E.length * rowH).tickFormat("")).attr("transform", `translate(0,${top})`);
        gGrid.select(".domain").remove();
        xlab.text(sp.lab);
        const pts = E.flatMap((e, i) => METHODS.map((m) => ({ e, i, m, v: sp.get(e, m) }))).filter((d) => d.v != null && isFinite(d.v) && d.v > 0);
        const links = E.map((e, i) => { const v = METHODS.map((m) => sp.get(e, m)).filter((q) => q != null && q > 0); return { i, a: d3.min(v), b: d3.max(v) }; });
        gLinks.selectAll("line").data(links).join("line").attr("y1", (d) => y(d.i)).attr("y2", (d) => y(d.i)).style("stroke", "var(--line-strong)").attr("stroke-width", 1.2)
          .transition(t).attr("x1", (d) => xs(d.a)).attr("x2", (d) => xs(d.b));
        const sel = gDots.selectAll("circle").data(pts, (d) => d.e.key + d.m);
        sel.join((en) => en.append("circle").attr("cy", (d) => y(d.i)).attr("cx", (d) => (animate ? left : xs(d.v))).attr("r", (d) => (d.m === "jf" ? 7 : 5.6))
          .style("fill", (d) => C[d.m]).style("stroke", "var(--paper)").attr("stroke-width", 1.5)
          .on("pointermove", (ev, d) => showTip(`<b>${d.e.code}</b> ${NAME[d.m]}<br>${sp_lab()}: <b>${fmtv(d)}</b>`, ev)).on("pointerleave", hideTip))
          .transition(t).delay((d) => (animate ? d.i * 30 : 0)).attr("cx", (d) => xs(d.v));
        gDots.selectAll("circle").filter((d) => d.m === "jf").raise();
        cap.textContent = caps[metric]();
      };
      const sp_lab = () => spec[metric].lab.replace(/ \(.*\)/, "").replace(" (m, log scale)", "");
      const fmtv = (d) => (metric === "gaussians" ? fmtInt(d.v) : metric === "depth_l1" ? d.v.toFixed(3) + " m" : metric === "rtf" ? d.v.toFixed(2) : metric === "memory" ? d.v.toFixed(1) + " GiB" : d.v.toFixed(spec[metric].dec));
      update(0);
      if (animate && !reduce) whenVisible(el, () => { gDots.selectAll("circle").attr("cx", left); update(900); }, 0.2);
      api = update;
    };
    mount(el, draw);
    seg($("#metricSeg"), (v) => { metric = v; api && api(700); });
  }

  /* ------------------------------------------------------------ results: table */
  function table(D) {
    const E = D.evaluations, el = $("#resTable");
    {   // run counts of the means (9 Dec 2026: every method three runs on the RTX 3090)
      const words = ["", "one", "two", "three"], ms = [["jf", "JetFast"], ["gl", "Gaussian-LIC2"], ["lo", "GS-LIVO"], ["lm", "GS-LIVM"]];
      const n = ms.map(([m]) => d3.min(E.map((e) => (e.n_runs || {})[m] || 1)));
      $("#runNote").textContent = n.every((v) => v === n[0]) ? `, each the mean of ${words[n[0]]} runs`
        : "; " + ms.map(([, name], i) => `${name}: mean of ${words[n[i]]} runs`).join(", ");
    }
    const cols = [
      { g: "LPIPS ↓", k: "lpips", dec: 3, best: "min", ms: METHODS },
      { g: "Depth L1 (m) ↓", k: "depth_l1", dec: 3, best: "min", ms: METHODS },
      { g: "PSNR (dB) ↑", k: "psnr", dec: 2, best: "max", ms: METHODS },
      { g: "SSIM ↑", k: "ssim", dec: 3, best: "max", ms: METHODS },
      { g: "Mapping time / sensor time ↓", k: "rtf", dec: 2, best: "min", ms: ["jf", "gl"] },
      { g: "Memory (GiB) ↓", k: "memory", dec: 1, best: "min", ms: ["jf", "gl"] },
    ];
    const val = (e, c, m) => (c.k === "rtf" ? e.rtf[m] : c.k === "memory" ? e.memory_gib[m] : e.means[m][c.k]);
    let sortKey = null, asc = true;
    const render = () => {
      let rows = E.slice();
      if (sortKey) { const [ci, m] = sortKey; rows.sort((a, b) => (val(a, cols[ci], m) - val(b, cols[ci], m)) * (asc ? 1 : -1)); }
      let h = `<thead><tr><th></th>${cols.map((c) => `<th class="grp" colspan="${c.ms.length}">${c.g}</th>`).join("")}</tr><tr><th><button data-reset="1">Sequence</button></th>`;
      cols.forEach((c, ci) => c.ms.forEach((m, j) => { h += `<th class="${j === 0 ? "grp" : ""}"><button data-c="${ci}" data-m="${m}" aria-label="Sort by ${c.g} of ${NAME[m]}">${SHORT[m]}${sortKey && sortKey[0] === ci && sortKey[1] === m ? (asc ? " ▲" : " ▼") : ""}</button></th>`; }));
      h += "</tr></thead><tbody>";
      rows.forEach((e) => {
        h += `<tr class="${e.kind === "mapped" ? "" : "off"}"><td>${e.code}</td>`;
        cols.forEach((c) => {
          const v = c.ms.map((m) => val(e, c, m));
          const order = c.best === "none" ? [] : v.map((q, j) => [q, j]).filter((q) => q[0] != null).sort((a, b) => (c.best === "min" ? a[0] - b[0] : b[0] - a[0]));
          const r1 = order.length ? +order[0][0].toFixed(c.dec) : null, r2v = order.find((q) => +q[0].toFixed(c.dec) !== r1);
          const r2 = r2v ? +r2v[0].toFixed(c.dec) : null;
          v.forEach((q, j) => { const f = q == null ? null : +q.toFixed(c.dec); const cls = [j === 0 ? "grp" : "", c.ms[j] === "jf" ? "jfc" : "", f === r1 && c.best !== "none" ? "b" : "", f === r2 && c.best !== "none" ? "u" : ""].join(" "); h += `<td class="${cls}">${fmt(q, c.dec)}</td>`; });
        });
        h += "</tr>";
      });
      el.innerHTML = h + "</tbody>";
      $$("button[data-c]", el).forEach((b) => b.addEventListener("click", () => { const k = [+b.dataset.c, b.dataset.m]; if (sortKey && sortKey[0] === k[0] && sortKey[1] === k[1]) asc = !asc; else { sortKey = k; asc = true; } render(); }));
      $("button[data-reset]", el).addEventListener("click", () => { sortKey = null; render(); });
    };
    render();
  }

  /* ------------------------------------------------------------ results: comparison viewer */
  function compare(V, GAL, D) {
    const stage = $("#cmpStage"), A = $("#cmpA"), Bi = $("#cmpB"), tl = $("#cmpTagL"), tr = $("#cmpTagR"), sc = $("#cmpScores"), bar = $("#cmpBar"), note = $("#cmpNote");
    const byCode = Object.fromEntries(D.evaluations.map((e) => [e.code, e]));
    // one list of views per recording: the gallery views, then the views shown in the paper (with GS-LIVO and GS-LIVM)
    const S = GAL.map((g) => ({ ...g, views: g.views.map((v) => ({ ...v })) }));
    V.forEach((v) => { const g = S.find((x) => x.code === v.label); if (g) g.views.push({ ...v, type: "paper", thumb: v.reference.rgb }); });
    S.forEach((g) => { const ps = g.views.filter((v) => v.type === "paper"); ps.forEach((v, i) => { v.label = ps.length > 1 ? `Paper view ${i + 1}` : "Paper view"; }); });
    let si = Math.max(0, S.findIndex((g) => g.code === "PAL")), vi = 0, layer = "rgb", other = "gl";
    const firstPaper = S[si].views.findIndex((v) => v.type === "paper"); if (firstPaper >= 0) vi = firstPaper;
    const otherBtns = $$("#cmpOther button"), layerBtns = $$("#cmpLayer button");
    const turbo = "linear-gradient(90deg," + d3.range(0, 1.01, 0.1).map((t) => d3.interpolateTurbo(t)).join(",") + ")";
    const inferno = "linear-gradient(90deg," + d3.range(0, 1.01, 0.1).map((t) => d3.interpolateInferno(t)).join(",") + ")";
    const press = (btns, v) => btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
    const describe = (g, v) => {
      const glNote = g.gl_same_config_run && v.type !== "paper" ? " Gaussian-LIC2: map of a second run with the same configuration." : "";
      if (v.type === "test") return (g.kind === "mapped" ? `Held-out view ${v.seq_idx} of ${g.code}: neither JetFast nor Gaussian-LIC2 trained on this image.` : `View ${v.seq_idx} of ${g.code}, a recording that neither method mapped: ${g.code === "BLE" ? "the maps come from Blenheim Palace 05" : "the maps come from the other part of Keble College 04"}.`) + glNote;
      if (v.type === "train") return `Training view ${v.seq_idx} of ${g.code}: JetFast trained on this image, ${v.gl_split === "train" ? "and so did Gaussian-LIC2" : "Gaussian-LIC2 did not (it trains on other frames of this recording)"}.` + glNote;
      if (v.type === "interp") return `Interpolated view of ${g.code}: midway between training views ${v.between[0]} and ${v.between[1]}, 0.5 m to the side. No camera image exists here.` + glNote;
      if (v.type === "raised") return `Raised view of ${g.code}: 1 m behind and 0.5 m above training view ${v.near}, looking the same way. No camera image exists here.` + glNote;
      return `A view of ${g.code} shown in the paper, held out from training, with GS-LIVO (final map) and GS-LIVM.`;
    };
    const render = () => {
      const g = S[si], v = g.views[vi], hasRef = !!v.reference;
      const avail = { gl: !!v.methods.gl, lm: !!v.methods.lm, lo: !!v.methods.lo, ref: hasRef };
      if (!avail[other]) { other = "gl"; press(otherBtns, other); }
      if (layer === "error" && (!hasRef || other === "ref")) { layer = "rgb"; press(layerBtns, layer); }
      otherBtns.forEach((b) => { b.hidden = !avail[b.dataset.v]; b.disabled = !avail[b.dataset.v] || (layer === "error" && b.dataset.v === "ref"); b.style.opacity = b.disabled ? 0.4 : 1; });
      layerBtns.forEach((b) => { b.disabled = b.dataset.v === "error" && (!hasRef || other === "ref"); b.style.opacity = b.disabled ? 0.4 : 1; });
      const jf = v.methods.jf, ot = other === "ref" ? null : v.methods[other];
      A.src = jf[layer]; A.alt = `JetFast ${layer} on ${g.code}`;
      Bi.src = other === "ref" ? (layer === "depth" ? v.reference.depth : v.reference.rgb) : ot[layer];
      Bi.alt = other === "ref" ? `Reference on ${g.code}` : `${NAME[other]} ${layer} on ${g.code}`;
      const lName = { rgb: "", depth: " depth", error: " depth error" }[layer];
      tl.innerHTML = `<i style="background:var(--jf)"></i>JetFast${lName}`;
      tr.innerHTML = other === "ref" ? `Reference${layer === "depth" ? " depth" : " image"}` : `<i style="background:${C[other]}"></i>${NAME[other]}${lName}`;
      note.textContent = describe(g, v);
      bar.innerHTML = layer === "rgb" ? "" : layer === "depth" ? `<span>${v.depth_range_m[0].toFixed(1)} m</span><i style="background:${turbo}"></i><span>${v.depth_range_m[1].toFixed(1)} m (log)</span>` : `<span>0 m</span><i style="background:${inferno}"></i><span>1 m or more</span>`;
      const M = [["LPIPS", "lpips", 3, "min"], ["Depth L1", "depth_l1", 3, "min"], ["PSNR", "psnr", 2, "max"], ["SSIM", "ssim", 3, "max"]];
      const col = (m, mm) => `<div><span class="m"><i class="sw ${m}"></i>${NAME[m]}, this view</span>${M.map(([l, k, d, b]) => { const a = mm.metrics[k], o = ot && ot.metrics ? ot.metrics[k] : null; const win = o != null && (b === "min" ? a < o : a > o); return `<dl><dt>${l}${k === "depth_l1" ? " (m)" : k === "psnr" ? " (dB)" : ""}</dt><dd class="${m === "jf" && win ? "win" : ""}">${a.toFixed(d)}</dd></dl>`; }).join("")}</div>`;
      if (!jf.metrics) sc.innerHTML = `<div><span class="none">No camera image exists at this pose, so the view has no scores. Compare the two maps by their render and depth.</span></div>`;
      else sc.innerHTML = col("jf", jf) + (ot ? col(other, ot) : `<div><span class="m">Reference</span><dl style="grid-column:1/-1"><dd style="font:500 14px var(--text)">${layer === "depth" ? "LiDAR reference depth (laser scan on Oxford Spires)" : "Camera image"}</dd></dl></div>`);
      $$("#galSeq button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === si)));
      $("#galType").innerHTML = g.views.map((x, i) => `<button type="button" aria-pressed="${i === vi}" data-i="${i}">${x.label}</button>`).join("");
      $$("#galType button").forEach((b) => b.addEventListener("click", () => { vi = +b.dataset.i; render(); }));
      $("#cmpThumbs").innerHTML = g.views.map((x, i) => `<button type="button" aria-pressed="${i === vi}" aria-label="${x.label} view of ${g.code}"><img src="${x.thumb}" alt="" loading="lazy"><span>${x.label}</span></button>`).join("");
      $$("#cmpThumbs button").forEach((b, i) => b.addEventListener("click", () => { vi = i; render(); }));
    };
    $("#galSeq").innerHTML = S.map((g) => `<button type="button" aria-pressed="false" title="${byCode[g.code] ? byCode[g.code].name : g.code}">${g.code}${g.kind === "mapped" ? "" : " †"}</button>`).join("");
    $$("#galSeq button").forEach((b, i) => b.addEventListener("click", () => { const t = S[si].views[vi].type; si = i; const j = S[si].views.findIndex((x) => x.type === t); vi = j >= 0 ? j : 0; render(); }));
    seg($("#cmpLayer"), (v) => { layer = v; render(); });
    seg($("#cmpOther"), (v) => { other = v; render(); });
    const setX = (p) => { p = Math.max(0, Math.min(100, p)); stage.style.setProperty("--x", p + "%"); stage.setAttribute("aria-valuenow", Math.round(p)); };
    let drag = false;
    const pos = (ev) => { const r = stage.getBoundingClientRect(); setX(((ev.clientX - r.left) / r.width) * 100); };
    stage.addEventListener("pointerdown", (ev) => { drag = true; stage.setPointerCapture(ev.pointerId); pos(ev); });
    stage.addEventListener("pointermove", (ev) => { if (drag) pos(ev); });
    stage.addEventListener("pointerup", () => { drag = false; });
    stage.addEventListener("keydown", (ev) => { const p = parseFloat(stage.getAttribute("aria-valuenow")); if (ev.key === "ArrowLeft") setX(p - 4); if (ev.key === "ArrowRight") setX(p + 4); });
    render();
    // a short sweep when the viewer first appears shows that it can be dragged
    if (!reduce) whenVisible(stage, () => { const t0 = performance.now(); const f = (t) => { const k = (t - t0) / 1600; if (k > 1 || drag) return; setX(50 + 28 * Math.sin(k * 2 * Math.PI) * (1 - k)); requestAnimationFrame(f); }; requestAnimationFrame(f); }, 0.5);
  }

  /* ------------------------------------------------------------ clock race */
  function race(D) {
    const el = $("#race"), clock = $("#raceClock");
    const E = D.evaluations.map((e) => ({ code: e.code, off: e.kind !== "mapped", s: e.span_s / 60, jf: (e.rtf.jf * e.span_s) / 60, gl: (e.rtf.gl * e.span_s) / 60 }));
    const tmax = d3.max(E, (e) => e.gl);
    let set = null, timer = null;
    mount(el, (w) => {
      const narrow = w < 560, left = narrow ? 56 : 70, right = narrow ? 64 : 84, rowH = narrow ? 25 : 28, top = 8;
      const h = top + E.length * rowH + (narrow ? 82 : 64);
      const s = svg(el, w, h);
      const x = d3.scaleLinear().domain([0, tmax]).range([left, w - right]);
      s.append("g").attr("class", "grid").attr("transform", `translate(0,${top})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickSize(E.length * rowH).tickFormat("")).select(".domain").remove();
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${top + E.length * rowH + 2})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 8).tickFormat((d) => d + " min").tickSizeOuter(0));
      const rows = s.selectAll(null).data(E).enter().append("g").attr("transform", (d, i) => `translate(0,${top + i * rowH})`);
      rows.append("text").attr("x", 0).attr("y", rowH / 2 + 4.5).text((d) => d.code + (d.off ? " †" : "")).style("font", "600 12.5px var(--mono)");
      const bh = narrow ? 7 : 8;
      const bJ = rows.append("rect").attr("x", left).attr("y", rowH / 2 - bh - 1).attr("height", bh).style("fill", "var(--jf)");
      const bG = rows.append("rect").attr("x", left).attr("y", rowH / 2 + 1).attr("height", bh).style("fill", "var(--gl)");
      rows.append("line").attr("x1", (d) => x(d.s)).attr("x2", (d) => x(d.s)).attr("y1", 3).attr("y2", rowH - 3).style("stroke", "var(--ink)").attr("stroke-width", 2.5);
      const lJ = rows.append("text").attr("y", rowH / 2 - 2).style("font", "500 11px var(--mono)");
      const lG = rows.append("text").attr("y", rowH / 2 + 9.5).style("font", "500 11px var(--mono)");
      const play = s.append("line").attr("y1", top).attr("y2", top + E.length * rowH).style("stroke", "var(--ink)").attr("stroke-width", 1).attr("stroke-dasharray", "2 2");
      const tot = D.totals;
      const sumA = `All 14 together: ${Math.round(tot.sensor_s / 60)} min of recordings.`, sumB = `JetFast ${Math.round(tot.jetfast_s / 60)} min, Gaussian-LIC2 ${(tot.glic2_s / 3600).toFixed(1)} h (${tot.time_ratio_gl_over_jf.toFixed(1)}× as long).`;
      if (narrow) { s.append("text").attr("x", 0).attr("y", h - 26).style("font", "600 13px var(--text)").text(sumA); s.append("text").attr("x", 0).attr("y", h - 8).style("font", "600 13px var(--text)").text(sumB); }
      else s.append("text").attr("x", 0).attr("y", h - 8).style("font", "600 13px var(--text)").text(sumA + " " + sumB);
      set = (tau) => {
        bJ.attr("width", (d) => Math.max(0, x(Math.min(tau, d.jf)) - left));
        bG.attr("width", (d) => Math.max(0, x(Math.min(tau, d.gl)) - left));
        lJ.attr("x", (d) => Math.max(x(Math.min(tau, d.jf)), x(d.s)) + 6).text((d) => (tau >= d.jf && !narrow ? fmtMin(d.jf) : ""));
        lG.attr("x", (d) => x(Math.min(tau, d.gl)) + 5).attr("y", narrow ? rowH / 2 + 4 : rowH / 2 + 9.5).text((d) => (tau >= d.gl ? (narrow ? `${(d.gl / d.jf).toFixed(1)}×` : fmtMin(d.gl) + `  ${(d.gl / d.jf).toFixed(1)}×`) : ""));
        play.attr("x1", x(Math.min(tau, tmax))).attr("x2", x(Math.min(tau, tmax))).style("opacity", tau > 0 && tau < tmax ? 1 : 0);
        clock.textContent = `t = ${fmtMin(Math.min(tau, tmax))}`;
      };
      set(tmax);
    });
    const go = () => {
      if (timer) timer.stop();
      if (reduce) { set(tmax); return; }
      const dur = (tmax * 60 / 600) * 1000; // 600x speed
      timer = d3.timer((el_) => { const tau = Math.min(tmax, (el_ / dur) * tmax); set(tau); if (tau >= tmax) timer.stop(); });
    };
    $("#racePlay").addEventListener("click", go);
    whenVisible(el, go, 0.35);
  }

  /* ------------------------------------------------------------ growth control plot */
  function growth(D) {
    const el = $("#growthPlot"), Lo = D.loss;
    const nm = [["nmax05", 5], ["nmax08", 8], ["full", 11], ["nmax15", 15]].map(([k, n]) => ({ k, lab: `${n}`, g: Lo[k].gaussians, v: Lo[k].lpips, full: k === "full" }));
    const op = [["opa050", "0.5"], ["opa090", "0.9"], ["opa099", "0.99"], ["opa0999", "0.999"]].map(([k, n]) => ({ k, lab: n, g: Lo[k].gaussians, v: Lo[k].lpips }));
    mount(el, (w, animate) => {
      const narrow = w < 560, h = narrow ? 380 : 330, m = { l: 52, r: 14, t: 26, b: narrow ? 94 : 44 };
      const s = svg(el, w, h);
      const x = d3.scaleLog().domain([18000, 420000]).range([m.l, w - m.r]);
      const y = d3.scaleLinear().domain([0.24, 0.100]).range([h - m.b, m.t]);
      s.append("g").attr("class", "grid").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSize(-(w - m.l - m.r)).tickFormat("")).select(".domain").remove();
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).tickValues([20000, 50000, 100000, 200000, 400000]).tickFormat(d3.format("~s")).tickSizeOuter(0));
      s.append("g").attr("class", "axis tick").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSizeOuter(0));
      s.append("text").attr("x", w - m.r).attr("y", h - m.b + 38).attr("text-anchor", "end").text("Gaussians in the final map (log)").style("font", "500 12px var(--mono)");
      s.append("text").attr("x", m.l - 40).attr("y", 12).text("LPIPS ↓ (better toward the top)").style("font", "500 12px var(--mono)");
      const line = d3.line().x((d) => x(d.g)).y((d) => y(d.v));
      const draw = (data, col, dash) => {
        const p = s.append("path").datum(data).attr("d", line).style("fill", "none").style("stroke", col).attr("stroke-width", 2.2).attr("stroke-dasharray", dash || null);
        if (animate && !reduce && !dash) whenVisible(el, () => { const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().duration(1400).attr("stroke-dashoffset", 0); }, 0.15);
        s.selectAll(null).data(data).enter().append(dash ? "rect" : "circle")
          .attr(dash ? "x" : "cx", (d) => x(d.g) - (dash ? 5 : 0)).attr(dash ? "y" : "cy", (d) => y(d.v) - (dash ? 5 : 0))
          .attr("r", (d) => (d.full ? 7 : 5)).attr("width", 10).attr("height", 10)
          .style("fill", (d) => (dash ? "var(--paper)" : col)).style("stroke", dash ? "var(--ink)" : d3.color("white")).attr("stroke-width", dash ? 2 : 1.5)
          .on("pointermove", (ev, d) => showTip(`<b>${dash ? "Opacity threshold " : "Contribution limit "}${d.lab}</b><br>${fmtInt(d.g)} Gaussians<br>LPIPS ${d.v.toFixed(4)}`, ev)).on("pointerleave", hideTip);
        s.selectAll(null).data(data).enter().append("text").attr("x", (d) => x(d.g) + (dash ? 9 : 0)).attr("y", (d) => y(d.v) + (dash ? 16 : -13)).attr("text-anchor", dash ? "start" : "middle")
          .text((d) => d.lab).style("font", `${dash ? 500 : 600} 12px var(--mono)`);
      };
      draw(op, "var(--ink)", "5 4");
      draw(nm, "var(--jf)");
      const lg = s.append("g").attr("transform", narrow ? `translate(${m.l - 40},${h - 30})` : `translate(${w - m.r - 236},${h - m.b - 46})`);
      lg.append("circle").attr("r", 5).attr("cx", 6).style("fill", "var(--jf)"); const lt = lg.append("text").attr("x", 18).attr("y", 4).style("font", "500 12px var(--text)");
      lt.append("tspan").text("Contribution limit n"); lt.append("tspan").attr("dy", 3).style("font-size", "9px").text("max"); lt.append("tspan").attr("dy", -3).text(" (JetFast: 11)");
      lg.append("rect").attr("x", 1).attr("y", 13).attr("width", 10).attr("height", 10).style("fill", "var(--paper)").style("stroke", "var(--ink)").attr("stroke-width", 2); lg.append("text").attr("x", 18).attr("y", 22).text("Accumulated-opacity threshold").style("font", "500 12px var(--text)");
    });
  }

  /* ------------------------------------------------------------ hit-interval ray */
  function ray(D) {
    const el = $("#rayPlot");
    let on = 1, upd = null;
    // schematic weights along a ray (fractions of the compositing weight); the depth loss sees only their weighted mean
    const z0 = 4.0, band = 0.15;
    const off = [[2.15, 0.08], [2.9, 0.10], [3.55, 0.08], [3.92, 0.18], [4.05, 0.20], [4.6, 0.16], [5.2, 0.20]];
    const onn = [[2.15, 0.01], [2.9, 0.01], [3.55, 0.02], [3.92, 0.44], [4.05, 0.46], [4.6, 0.03], [5.2, 0.03]];
    const mean = (W) => W.reduce((s, [z, w]) => s + z * w, 0) / W.reduce((s, [, w]) => s + w, 0);
    mount(el, (w) => {
      const h = 300, m = { l: 46, r: 16, t: 66, b: 42 };
      const s = svg(el, w, h);
      const x = d3.scaleLinear().domain([1.6, 5.6]).range([m.l, w - m.r]);
      const y = d3.scaleLinear().domain([0, 0.62]).range([h - m.b, m.t]);
      s.append("rect").attr("x", x(z0 - band)).attr("width", x(z0 + band) - x(z0 - band)).attr("y", m.t - 6).attr("height", h - m.b - m.t + 6).style("fill", "var(--hl)").style("opacity", 0.55);
      s.append("line").attr("x1", x(z0)).attr("x2", x(z0)).attr("y1", m.t - 6).attr("y2", h - m.b).style("stroke", "var(--lidar)").attr("stroke-width", 2);
      s.append("text").attr("x", x(z0 + band) + 5).attr("y", m.t + 4).text(x(z0 + band) + 122 > w ? "LiDAR ± δ" : "LiDAR return ± δ").style("font", "600 12px var(--mono)");
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${h - m.b})`).call(d3.axisBottom(x).ticks(w < 480 ? 4 : 6).tickFormat((d) => d + " m").tickSizeOuter(0));
      s.append("g").attr("class", "axis tick").attr("transform", `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5).tickSizeOuter(0));
      s.append("text").attr("x", m.l - 8).attr("y", m.t - 8).attr("text-anchor", "end").text("w").style("font", "600 13px var(--mono)");
      s.append("text").attr("x", w - m.r).attr("y", h - 6).attr("text-anchor", "end").text("depth along the camera ray").style("font", "500 12px var(--mono)");
      // camera at the left
      s.append("path").attr("d", `M${m.l + 4},${h - m.b - 12} l14,-8 v16 z`).style("fill", "var(--ink)");
      const bars = s.selectAll("rect.b").data(off).enter().append("rect").attr("class", "b").attr("x", (d) => x(d[0]) - 7).attr("width", 14).style("fill", "var(--jf)").attr("y", (d) => y(d[1])).attr("height", (d) => y(0) - y(d[1]));
      const t1 = s.append("text").attr("x", 0).attr("y", 16).style("font", "600 13px var(--mono)");
      const t2 = s.append("text").attr("x", 0).attr("y", 36).style("font", "600 13px var(--mono)");
      upd = (dur) => {
        const W = on ? onn : off, mu = mean(W), front = W.filter((d) => d[0] < z0 - band).reduce((s_, d) => s_ + d[1], 0) / W.reduce((s_, d) => s_ + d[1], 0);
        bars.data(W).transition().duration(dur).attr("y", (d) => y(d[1])).attr("height", (d) => y(0) - y(d[1]));
        t1.text(`rendered depth: ${mu.toFixed(2)} m (LiDAR ${z0.toFixed(2)} m)`);
        t2.text(`weight in front of the interval: ${Math.round(front * 100)} %`);
      };
      upd(0);
    });
    seg($("#rayMode"), (v) => { on = +v; upd && upd(700); });
  }

  /* ------------------------------------------------------------ view-local map */
  function mapAnim(M) {
    const cv = $("#mapCanvas"), ctx = cv.getContext("2d"), stat = $("#mapStat");
    const bin = (b64, T) => { const s = atob(b64); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new T(u.buffer); };
    const xyz = bin(M.xyz_cm_i16, Int16Array), rgb = bin(M.rgb_u8, Uint8Array), n = M.n;
    const X = new Float32Array(n), Y = new Float32Array(n);
    for (let i = 0; i < n; i++) { X[i] = xyz[3 * i] / 100; Y[i] = xyz[3 * i + 1] / 100; }
    const cam = M.cam; let paused = false, tStart = performance.now(), tPause = 0, raf, base = null, L = null;
    const FOV = 80 * Math.PI / 180, RANGE = 20, DUR = 36; // s of animation for the whole path
    // view window: the camera path plus the range of the camera (20 m), clipped to the 0.5-99.5 % extent of the map
    const q = (a, f) => { const b = Float32Array.from(a).sort(); return b[Math.floor(f * (b.length - 1))]; };
    const px0 = q(X, 0.005), px1 = q(X, 0.995), py0 = q(Y, 0.005), py1 = q(Y, 0.995);
    const cxs = cam.map((c) => c[0]), cys = cam.map((c) => c[1]);
    let xmin = Math.max(px0, d3.min(cxs) - 14), xmax = Math.min(px1, d3.max(cxs) + 14), ymin = Math.max(py0, d3.min(cys) - 14), ymax = Math.min(py1, d3.max(cys) + 14);
    function layout() {
      const r = cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      const W = Math.round(r.width), H = Math.round(Math.max(300, W * (W > 600 ? 0.56 : 0.72)));
      cv.style.height = H + "px"; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const pad = 14, s = Math.min((W - 2 * pad) / (xmax - xmin), (H - 2 * pad - 20) / (ymax - ymin));
      L = { W, H, s, ox: (W - s * (xmax - xmin)) / 2 - s * xmin, oy: (H + s * (ymax - ymin)) / 2 + s * ymin + 8, dpr };
      // pre-render the map once (dimmed), the highlighted points are drawn per frame
      base = document.createElement("canvas"); base.width = cv.width; base.height = cv.height;
      const b = base.getContext("2d"); b.setTransform(dpr, 0, 0, dpr, 0, 0);
      b.fillStyle = css("--panel"); b.fillRect(0, 0, W, H);
      const ps = Math.max(1.2, s * 0.14);
      for (let i = 0; i < n; i++) { b.fillStyle = `rgb(${rgb[3 * i]},${rgb[3 * i + 1]},${rgb[3 * i + 2]})`; b.fillRect(L.ox + s * X[i] - ps / 2, L.oy - s * Y[i] - ps / 2, ps, ps); }
      b.fillStyle = css("--panel"); b.globalAlpha = 0.45; b.fillRect(0, 0, W, H); b.globalAlpha = 1;
      // 10 m chunk grid
      b.strokeStyle = css("--line"); b.lineWidth = 1;
      for (let gx = Math.floor(xmin / 10) * 10; gx <= xmax; gx += 10) { const p = L.ox + s * gx; b.beginPath(); b.moveTo(p, 0); b.lineTo(p, H); b.stroke(); }
      for (let gy = Math.floor(ymin / 10) * 10; gy <= ymax; gy += 10) { const p = L.oy - s * gy; b.beginPath(); b.moveTo(0, p); b.lineTo(W, p); b.stroke(); }
      // full path
      b.strokeStyle = css("--ink"); b.globalAlpha = 0.35; b.lineWidth = 1.2; b.beginPath(); cam.forEach((c, i) => (i ? b.lineTo : b.moveTo).call(b, L.ox + s * c[0], L.oy - s * c[1])); b.stroke(); b.globalAlpha = 1;
    }
    onTheme(() => { L = null; });
    new ResizeObserver(() => { L = null; }).observe(cv);
    const frame = (t) => {
      if (!L) layout();
      const { W, H, s, ox, oy, dpr } = L;
      const tt = ((paused ? tPause : t) - tStart) / 1000;
      const T = cam[cam.length - 1][3], tr = (tt / DUR * T) % T;
      let i = d3.bisector((c) => c[3]).left(cam, tr); i = Math.min(Math.max(1, i), cam.length - 1);
      const c0 = cam[i - 1], c1 = cam[i], k = (tr - c0[3]) / Math.max(1e-6, c1[3] - c0[3]);
      const cx = c0[0] + k * (c1[0] - c0[0]), cy = c0[1] + k * (c1[1] - c0[1]);
      let dh = c1[2] - c0[2]; if (dh > Math.PI) dh -= 2 * Math.PI; if (dh < -Math.PI) dh += 2 * Math.PI; const hd = c0[2] + k * dh;
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(base, 0, 0); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      // frustum (fill under the points)
      const half0 = FOV / 2;
      ctx.fillStyle = css("--hl"); ctx.globalAlpha = 0.22; ctx.beginPath(); ctx.moveTo(ox + s * cx, oy - s * cy);
      for (let a = -half0; a <= half0 + 1e-6; a += half0 / 8) ctx.lineTo(ox + s * (cx + RANGE * Math.cos(hd + a)), oy - s * (cy + RANGE * Math.sin(hd + a)));
      ctx.closePath(); ctx.fill(); ctx.globalAlpha = 1;
      const fr = new Path2D(); fr.moveTo(ox + s * cx, oy - s * cy);
      for (let a = -half0; a <= half0 + 1e-6; a += half0 / 8) fr.lineTo(ox + s * (cx + RANGE * Math.cos(hd + a)), oy - s * (cy + RANGE * Math.sin(hd + a)));
      fr.closePath();
      // chunks in view
      const chunks = new Set();
      const ps = Math.max(1.8, s * 0.2);
      ctx.fillStyle = css("--jf"); let inView = 0;
      const ch = Math.cos(hd), sh = Math.sin(hd), half = FOV / 2, cosHalf = Math.cos(half);
      for (let j = 0; j < n; j++) {
        const dx = X[j] - cx, dy = Y[j] - cy, d2 = dx * dx + dy * dy;
        if (d2 > RANGE * RANGE || d2 < 0.04) continue;
        const d = Math.sqrt(d2); if ((dx * ch + dy * sh) / d < cosHalf) continue;
        inView++; chunks.add(Math.floor(X[j] / 10) + "," + Math.floor(Y[j] / 10));
        ctx.fillRect(ox + s * X[j] - ps / 2, oy - s * Y[j] - ps / 2, ps, ps);
      }
      ctx.strokeStyle = css("--ink"); ctx.lineWidth = 2;
      chunks.forEach((key) => { const [a, b] = key.split(",").map(Number); ctx.strokeRect(ox + s * a * 10, oy - s * (b + 1) * 10, s * 10, s * 10); });
      // frustum and robot
      ctx.strokeStyle = css("--ink"); ctx.lineWidth = 1.2; ctx.setLineDash([4, 3]); ctx.stroke(fr); ctx.setLineDash([]);
      // driven path
      ctx.strokeStyle = css("--lidar"); ctx.lineWidth = 2.4; ctx.beginPath();
      for (let j = 0; j < i; j++) (j ? ctx.lineTo : ctx.moveTo).call(ctx, ox + s * cam[j][0], oy - s * cam[j][1]);
      ctx.lineTo(ox + s * cx, oy - s * cy); ctx.stroke();
      ctx.fillStyle = css("--ink"); ctx.beginPath(); ctx.arc(ox + s * cx, oy - s * cy, 6, 0, 2 * Math.PI); ctx.fill();
      ctx.strokeStyle = css("--paper"); ctx.lineWidth = 2; ctx.stroke();
      // scale bar
      ctx.fillStyle = css("--ink"); ctx.fillRect(W - 14 - s * 10, H - 18, s * 10, 3); ctx.font = "600 12px IBM Plex Mono, monospace"; ctx.textAlign = "right"; ctx.fillText("10 m", W - 14, H - 24); ctx.textAlign = "left";
      const tl = `t = ${tr.toFixed(0)} s of ${T.toFixed(0)} s`; ctx.fillStyle = css("--panel"); ctx.fillRect(6, 6, ctx.measureText(tl).width + 12, 21); ctx.fillStyle = css("--ink"); ctx.fillText(tl, 12, 21);
      stat.textContent = `In view: ${Math.round(100 * inView / n)} % of the map, ${chunks.size} chunk${chunks.size === 1 ? "" : "s"}`;
      raf = requestAnimationFrame(frame);
    };
    $("#mapPause").addEventListener("click", (e) => { paused = !paused; if (paused) tPause = performance.now(); else tStart += performance.now() - tPause; e.currentTarget.textContent = paused ? "Play" : "Pause"; });
    if (reduce) { paused = true; tPause = tStart + 9000; $("#mapPause").textContent = "Play"; }
    visibility(cv, (v) => { cancelAnimationFrame(raf); if (v) raf = requestAnimationFrame(frame); });
  }

  /* ------------------------------------------------------------ deployment videos */
  function robot(D) {
    // the map video is rendered for exactly the 18 s of the robot clip (same start, 30 fps, 1x): it follows the robot clip's clock
    const rv = $("#robotVid"), fv = $("#flyVid"), facts = $("#robotFacts");
    const byKey = Object.fromEntries(D.evaluations.map((e) => [e.key, e]));
    const K = { pal: "pallets", tanks: "tanks", truck: "truck" };
    let cur = "pal", visible = false, raf = 0;
    const P = player([rv, fv], [rv.parentElement, fv.parentElement], reduce);
    const lock = () => {
      if (fv.readyState >= 2 && rv.readyState >= 2) {
        const d = fv.currentTime - rv.currentTime;
        if (Math.abs(d) > 0.25) { fv.currentTime = rv.currentTime; fv.playbackRate = 1; }
        else fv.playbackRate = Math.min(1.1, Math.max(0.9, 1 - 0.8 * d));
        if (rv.paused !== fv.paused) { if (rv.paused) fv.pause(); else fv.play().catch(() => {}); }
      }
      raf = visible ? requestAnimationFrame(lock) : 0;
    };
    const load = (k) => {
      rv.src = `media/robot_${k}.mp4`; rv.poster = `media/robot_${k}_poster.webp`;
      fv.src = `media/map_${k}.mp4`; fv.poster = `media/map_${k}_poster.webp`;
      rv.currentTime = 0; fv.currentTime = 0;
      P.ready = true; P.play();
    };
    const text = (k) => {
      const e = byKey[K[k]];
      $("#robotCap").textContent = `${e.code}: 18 s of the recording, filmed by a person walking along.`;
      $("#flyCap").textContent = `The same 18 s in the final map of JetFast (${((MM[K[k]] || e.gaussians.jf) / 1e6).toFixed(2)} M Gaussians), seen from 3.5 m behind and 1.5 m above the robot. Yellow: the path driven so far.`;
      facts.innerHTML = [[fmtMin(e.span_s / 60), "recording"], [`${Math.round(e.length_m)} m`, "path length"], [`${e.rtf.jf.toFixed(2)} vs ${e.rtf.gl.toFixed(2)}`, "mapping time / sensor time, JetFast vs Gaussian-LIC2"], [`${e.means.jf.depth_l1.toFixed(2)} vs ${e.means.gl.depth_l1.toFixed(2)} m`, "depth L1, JetFast vs Gaussian-LIC2"]]
        .map(([a, b]) => `<div><strong>${a}</strong><span>${b}</span></div>`).join("");
    };
    text(cur);
    const flyFig = fv.closest("figure");
    const note = document.createElement("p"); note.className = "cap"; note.hidden = true; note.textContent = "This video could not be loaded. Reload the page to try again."; flyFig.appendChild(note);
    fv.addEventListener("error", () => { note.hidden = false; });
    fv.addEventListener("loadeddata", () => { note.hidden = true; });
    [rv, fv].forEach((v) => v.addEventListener("click", () => { if (rv.paused) P.ask(); else P.stop(); }));
    seg($("#robotSeg"), (v) => { cur = v; note.hidden = true; P.paused = false; text(v); load(v); });
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); load(cur); } }, { rootMargin: "900px 0px" }); io.observe(rv); } else load(cur);
    visibility($("#robot .pair"), (v) => { visible = v; P.see(v); if (v && !raf) raf = requestAnimationFrame(lock); });
  }

  /* ------------------------------------------------------------ onboard highlight (paper Figure 14, as two groups of framed panels) */
  function onboard(D) {
    const E = D.evaluations, M = E.filter((e) => e.kind === "mapped"), S = ["rtx", "fast", "ultrafast"];
    const sty = { rtx: { c: "var(--jf)", sym: d3.symbolCircle }, fast: { c: "var(--orin-fast)", sym: d3.symbolSquare }, ultrafast: { c: "var(--orin-ultra)", sym: d3.symbolTriangle } };
    const PAN = {
      gpu: { t: "GPU utilization", sub: "%, AGX Orin only", nsub: "%, AGX Orin only", series: ["fast", "ultrafast"], dom: [0, 100], ticks: [0, 25, 50, 75, 100], f: (v) => v.toFixed(0) + " %" },
      updates: { t: "Training iterations", sub: "thousands, log scale", nsub: "thousands, log", log: true, scale: 1e-3, dom: [8, 300], ticks: [10, 30, 100, 300], f: (v) => (v / 1e3).toFixed(1) + " k" },
      gaussians: { t: "Gaussians in the map", sub: "millions, log scale", nsub: "millions, log", log: true, scale: 1e-6, dom: [0.06, 8], ticks: [0.1, 0.3, 1, 3], f: (v) => (v / 1e6).toFixed(2) + " M" },
      lpips: { t: "LPIPS", sub: "lower is better", f: (v) => v.toFixed(3) },
      depth_l1: { t: "Depth L1 error", sub: "m, log scale, lower is better", nsub: "m, lower is better", log: true, ticks: [0.05, 0.1, 0.2, 0.5, 1, 2], f: (v) => v.toFixed(3) + " m" },
      psnr: { t: "PSNR", sub: "dB, higher is better", f: (v) => v.toFixed(2) + " dB" },
    };
    const GROUPS = [{ name: "Compute", keys: ["gpu", "updates", "gaussians"] }, { name: "Map quality", keys: ["lpips", "depth_l1", "psnr"] }];
    const val = (e, p, k) => e.orin[p][k];
    const meanRow = { code: "Mean", key: "mean", kind: "mean", orin: Object.fromEntries(S.map((p) => [p, Object.fromEntries(Object.entries(PAN).map(([k, q]) => [k, (q.series || S).includes(p) ? d3.mean(M, (e) => e.orin[p][k]) : null]))])) };
    const R = [...E, meanRow];
    const el = $("#orinPlot");
    mount(el, (w, animate) => {
      const narrow = w < 700, per = narrow ? 2 : 3, lw = narrow ? 58 : 76, gap = narrow ? 16 : 36, rowH = narrow ? 22 : 24, sep = narrow ? 12 : 16, meanH = rowH + (narrow ? 10 : 14);
      const lines = []; GROUPS.forEach((g) => { for (let i = 0; i < g.keys.length; i += per) lines.push({ head: i === 0 ? g.name : null, keys: g.keys.slice(i, i + per) }); });
      const ry = (i) => i * rowH + (i === E.length ? sep : 0), rh = (i) => (i === E.length ? meanH : rowH), rc = (i) => ry(i) + rh(i) / 2, boxH = ry(E.length) + meanH;
      let y = 0; lines.forEach((L) => { L.y = y; y += (L.head ? 46 : 0) + 46 + boxH + 38 + 26; }); const h = y - 26;
      const s = svg(el, w, h), pts = [];
      lines.forEach((L, li) => {
        const g = s.append("g").attr("transform", `translate(0,${L.y})`);
        let top = 0;
        if (L.head) {
          g.append("text").attr("x", 0).attr("y", 22).text(L.head).style("font", `750 ${narrow ? 19 : 22}px var(--display)`).style("font-stretch", "110%");
          g.append("line").attr("x1", 0).attr("x2", w).attr("y1", 32.5).attr("y2", 32.5).style("stroke", "var(--ink)").attr("stroke-width", 1.5);
          top = 46;
        }
        const by = top + 46;   // top of the panel boxes
        // sequence labels, with their own bands
        R.forEach((e, i) => {
          if (i % 2 === 1 && i < E.length) g.append("rect").attr("x", 0).attr("width", lw - 10).attr("y", by + ry(i)).attr("height", rowH).style("fill", "var(--panel)");
          g.append("text").attr("x", 4).attr("y", by + rc(i) + 4.5).text(e.code + (e.kind === "heldout" ? " †" : "")).style("font", `${i === E.length ? 700 : 600} ${narrow ? 11.5 : 12.5}px var(--mono)`);
        });
        g.append("line").attr("x1", 0).attr("x2", lw - 10).attr("y1", by + ry(E.length) - sep / 2).attr("y2", by + ry(E.length) - sep / 2).style("stroke", "var(--ink)");
        const lpw = (w - lw - gap * (L.keys.length - 1)) / L.keys.length;   // a lone panel on a phone spans the row
        L.keys.forEach((k, j) => {
          const q = PAN[k], pw = lpw, x0 = lw + j * (pw + gap), x1 = x0 + pw;
          const vals = R.flatMap((e) => (q.series || S).map((p) => val(e, p, k))).filter((v) => v != null);
          let dom = q.dom ? q.dom.map((d) => d / (q.scale || 1)) : null;
          if (dom) dom = [Math.min(dom[0], d3.min(vals)), Math.max(dom[1], d3.max(vals))];   // a fixed axis never leaves a value outside its box
          if (!dom) { const [a, b] = d3.extent(vals); dom = q.log ? [a / 1.25, b * 1.25] : [a - (b - a) * 0.1, b + (b - a) * 0.1]; }
          const x = (q.log ? d3.scaleLog() : d3.scaleLinear()).domain(dom).range([x0 + 10, x1 - 10]);
          const tickv = q.ticks ? q.ticks.map((t) => t / (q.scale || 1)).filter((t) => t >= dom[0] && t <= dom[1]) : x.ticks(narrow ? 3 : 4);
          g.append("text").attr("x", x0).attr("y", top + 17).text(q.t).style("font", `700 ${narrow ? 13.5 : 15}px var(--text)`);
          g.append("text").attr("x", x0).attr("y", top + 35).text(narrow && q.nsub ? q.nsub : q.sub).style("font", `500 ${narrow ? 11 : 12}px var(--mono)`);
          R.forEach((e, i) => { if (i % 2 === 1 && i < E.length) g.append("rect").attr("x", x0).attr("width", pw).attr("y", by + ry(i)).attr("height", rowH).style("fill", "var(--panel)"); });
          g.append("g").attr("class", "grid").attr("transform", `translate(0,${by})`).call(d3.axisBottom(x).tickValues(tickv).tickSize(boxH).tickFormat("")).select(".domain").remove();
          g.append("line").attr("x1", x0).attr("x2", x1).attr("y1", by + ry(E.length) - sep / 2).attr("y2", by + ry(E.length) - sep / 2).style("stroke", "var(--ink)");
          g.append("rect").attr("x", x0).attr("y", by).attr("width", pw).attr("height", boxH).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.2);
          g.append("g").attr("class", "axis tick").attr("transform", `translate(0,${by + boxH})`)
            .call(d3.axisBottom(x).tickValues(tickv).tickFormat((t) => d3.format("~g")(q.scale ? t * q.scale : t)).tickSize(4).tickPadding(7).tickSizeOuter(0)).select(".domain").remove();
          R.forEach((e, i) => (q.series || S).forEach((p) => {
            const v = val(e, p, k); if (v == null) return;
            const node = g.append("path").attr("d", d3.symbol(sty[p].sym, i === E.length ? 110 : narrow ? 58 : 74)()).style("fill", sty[p].c).style("stroke", "var(--paper)").attr("stroke-width", 1.1)
              .attr("transform", `translate(${x(v)},${by + rc(i)})`);
            pts.push({ node, x: x(v), x0: x0 + 10, y: by + rc(i), k: li * per + j, i });
          }));
        });
        const hl = g.append("g").style("pointer-events", "none").style("opacity", 0);
        hl.append("rect").attr("class", "lab").attr("x", 0).attr("width", lw - 10).attr("height", rowH);
        L.keys.forEach((k, j) => hl.append("rect").attr("x", lw + j * (lpw + gap)).attr("width", lpw).attr("height", rowH));
        hl.selectAll("rect").style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.6);
        R.forEach((e, i) => {
          g.append("rect").attr("x", 0).attr("width", w).attr("y", by + ry(i)).attr("height", rh(i)).style("fill", "transparent")
            .on("pointermove", (ev) => {
              hl.style("opacity", 1).selectAll("rect").attr("y", by + ry(i)).attr("height", rh(i));
              const lines2 = Object.entries(PAN).map(([kk, q]) => `${q.t}: ${(q.series || S).map((p) => `<b>${q.f(val(e, p, kk))}</b>`).join(" / ")}`);
              showTip(`<b>${e.code}</b>${e.kind === "mean" ? " (12 mapped sequences)" : ""}<br>RTX 3090 / AGX Orin / AGX Orin ultrafast<br>${lines2.join("<br>").replace("GPU utilization: ", "GPU utilization, AGX Orin / ultrafast: ")}`, ev);
            }).on("pointerleave", () => { hl.style("opacity", 0); hideTip(); });
        });
      });
      if (animate && !reduce) {
        pts.forEach((p) => p.node.attr("transform", `translate(${p.x0},${p.y})`).style("opacity", 0));
        whenVisible(el, () => pts.forEach((p) => p.node.transition().duration(850).delay((p.k % per) * 160 + Math.floor(p.k / per) * 120 + p.i * 24).ease(d3.easeCubicOut)
          .attr("transform", `translate(${p.x},${p.y})`).style("opacity", 1)), 0.1);
      }
    });
  }

  function backlog(D) {
    const el = $("#backlog"), E = D.evaluations;
    mount(el, (w, animate) => {
      const narrow = w < 560, rowH = narrow ? 22 : 24, left = narrow ? 58 : 76, right = 60, top = 44, h = top + E.length * rowH + 34;
      const s = svg(el, w, h);
      const x = d3.scaleLinear().domain([0, d3.max(E, (e) => e.orin.lo.queued) * 1.05]).range([left, w - right]);
      s.append("g").attr("class", "grid").attr("transform", `translate(0,${top})`).call(d3.axisBottom(x).ticks(5).tickSize(E.length * rowH).tickFormat("")).select(".domain").remove();
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${top + E.length * rowH + 2})`).call(d3.axisBottom(x).ticks(5).tickSizeOuter(0));
      const g = s.selectAll(null).data(E).enter().append("g").attr("transform", (d, i) => `translate(0,${top + i * rowH})`);
      g.append("text").attr("y", rowH / 2 + 4.5).text((d) => d.code + (d.kind === "mapped" ? "" : " †")).style("font", "600 12.5px var(--mono)");
      const b = g.append("rect").attr("x", left).attr("y", 4).attr("height", rowH - 8).style("fill", "var(--lo)").attr("width", (d) => x(d.orin.lo.queued) - left);
      g.append("text").attr("x", (d) => x(d.orin.lo.queued) + 6).attr("y", rowH / 2 + 4.5).text((d) => (d.orin.lo.queued ? fmtInt(d.orin.lo.queued) : "0, no backlog")).style("font", "500 12px var(--mono)");
      g.append("path").attr("d", d3.symbol(d3.symbolCircle, 50)()).attr("transform", `translate(${left},${rowH / 2})`).style("fill", "var(--jf)").style("stroke", "var(--paper)");
      const lg = s.append("g").attr("transform", `translate(0,6)`);
      lg.append("rect").attr("width", 12).attr("height", 12).style("fill", "var(--lo)"); lg.append("text").attr("x", 18).attr("y", 10).text("GS-LIVO, frames queued").style("font", "500 12px var(--text)");
      lg.append("circle").attr("cx", 6).attr("cy", 25).attr("r", 5).style("fill", "var(--jf)"); lg.append("text").attr("x", 18).attr("y", 29).text("JetFast, done within 0.1 s of the last frame").style("font", "500 12px var(--text)");
      if (animate && !reduce) whenVisible(el, () => b.attr("width", 0).transition().duration(1100).delay((d, i) => i * 40).attr("width", (d) => x(d.orin.lo.queued) - left), 0.15);
    });
  }

  function stages(D) {
    const el = $("#stages"), R = D.runtime;
    const ST = ["Gather", "Forward", "Backward", "Adam"], tint = ["#cfe6f4", "#7fbde2", "#0072B2", "#00466e"], ink = ["#000", "#000", "#fff", "#fff"];
    mount(el, (w, animate) => {
      const narrow = w < 560, left = narrow ? 78 : 96, right = narrow ? 70 : 150, h = 176;
      const s = svg(el, w, h);
      const x = d3.scaleLinear().domain([0, R.orin.ms_per_iteration * 1.02]).range([left, w - right]);
      s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${h - 56})`).call(d3.axisBottom(x).ticks(narrow ? 4 : 7).tickFormat((d) => d + " ms").tickSizeOuter(0));
      { let lx = 0; ST.forEach((q, i) => { const g = s.append("g").attr("transform", `translate(${lx},${h - 8})`); g.append("rect").attr("y", -10).attr("width", 11).attr("height", 11).style("fill", tint[i]).style("stroke", "var(--ink)").attr("stroke-width", 0.6);
        const t = g.append("text").attr("x", 16).text(q).style("font", "500 12px var(--text)"); lx += 16 + t.node().getComputedTextLength() + 18; }); }
      [["rtx3090", "RTX 3090"], ["orin", "AGX Orin"]].forEach(([k, n], j) => {
        const y0 = 8 + j * 52, r = R[k]; let acc = 0;
        s.append("text").attr("x", 0).attr("y", y0 + 22).text(n).style("font", "600 13px var(--mono)");
        const tot = r.ms_per_iteration, sum = ST.reduce((a, q) => a + r.stage_gpu_ms[q], 0);
        ST.forEach((q, i) => {
          const v = r.stage_gpu_ms[q] * tot / sum; // stage shares of the measured time per iteration
          const rx = x(acc), rw = x(acc + v) - x(acc); acc += v;
          const rect = s.append("rect").attr("x", rx).attr("y", y0).attr("height", 34).attr("width", rw).style("fill", tint[i]).style("stroke", "var(--paper)");
          rect.on("pointermove", (ev) => showTip(`<b>${n}</b> ${q}<br>${r.stage_gpu_ms[q].toFixed(2)} ms GPU time (${Math.round(100 * r.stage_share[q])} %)`, ev)).on("pointerleave", hideTip);
          if (animate && !reduce) whenVisible(el, () => rect.attr("width", 0).transition().duration(700).delay(i * 160 + j * 400).attr("width", rw), 0.15);
          if (rw > q.length * 7.6 + 12) s.append("text").attr("x", rx + 6).attr("y", y0 + 21).text(q).style("font", "600 12px var(--mono)").style("fill", ink[i]).style("pointer-events", "none");
        });
        s.append("text").attr("x", x(tot) + 8).attr("y", y0 + 15).text(`${tot.toFixed(1)} ms`).style("font", "600 13px var(--mono)");
        s.append("text").attr("x", x(tot) + 8).attr("y", y0 + 31).text(`${Math.round(r.iterations_per_s)} it/s`).style("font", "500 12px var(--mono)");
      });
    });
  }

  /* ------------------------------------------------------------ ablations */
  function ablations(D) {
    // One frame for all six charts: row labels left of AB.left, the plot right of it, equal heights within a grid row (so the x axes of
    // the two charts of a row sit on one line), and one legend line at the bottom of every chart.
    const AB = { left: 104, axis: 28, leg: 26 }, H1 = 236, H2 = 300, H3 = 196;
    const plotH = (H) => H - AB.axis - AB.leg;
    const label = (s, y, t, bold) => s.append("text").attr("y", y + 4.5).text(t).style("font", `${bold ? 800 : 400} 12.5px var(--mono)`);
    const xAxis = (s, x, P, f) => s.append("g").attr("class", "axis tick").attr("transform", `translate(0,${P + 4})`).call(f(d3.axisBottom(x)).tickSizeOuter(0));
    const vgrid = (s, x, P, f) => s.append("g").attr("class", "grid").call(f(d3.axisBottom(x)).tickSize(P).tickFormat("")).select(".domain").remove();
    const legend = (s, H, items) => {   // items: [glyph or null, text, x or undefined]
      let lx = 0;
      items.forEach(([glyph, text, at]) => {
        if (at != null) lx = at;
        const g = s.append("g").attr("transform", `translate(${lx},${H - 7})`);
        if (glyph) glyph(g);
        const t = g.append("text").attr("x", glyph ? 16 : 0).text(text).style("font", "500 12px var(--text)");
        lx += (glyph ? 16 : 0) + t.node().getComputedTextLength() + 18;
      });
    };
    const gDot = (c) => (g) => g.append("circle").attr("cx", 5).attr("cy", -4).attr("r", 5).style("fill", c);
    const gRing = (c) => (g) => g.append("circle").attr("cx", 5).attr("cy", -4).attr("r", 4.5).style("fill", "var(--paper)").style("stroke", c).attr("stroke-width", 2);
    const gBig = (g) => g.append("circle").attr("cx", 6).attr("cy", -4).attr("r", 6).style("fill", "var(--jf)").style("stroke", "var(--ink)").attr("stroke-width", 2);
    const gSq = (c) => (g) => g.append("rect").attr("y", -9).attr("width", 10).attr("height", 10).style("fill", c);
    const gDash = (g) => g.append("line").attr("x2", 12).attr("y1", -4).attr("y2", -4).style("stroke", "var(--ink)").attr("stroke-width", 1.5).attr("stroke-dasharray", "4 3");
    const ms = (w) => (a) => a.ticks(w < 440 ? 3 : 5).tickFormat((d) => d + " ms");

    // kernel: time per iteration, Epanechnikov against Gaussian
    const K = D.kernel;
    mount($("#abKernel"), (w, animate) => {
      const H = H1, P = plotH(H), rowH = P / K.length, right = 58;
      const s = svg($("#abKernel"), w, H);
      const x = d3.scaleLinear().domain([0, 9.5]).range([AB.left, w - right]);
      vgrid(s, x, P, (a) => a.tickValues(w < 440 ? [0, 4, 8] : [0, 2, 4, 6, 8])); xAxis(s, x, P, (a) => a.tickValues(w < 440 ? [0, 4, 8] : [0, 2, 4, 6, 8]).tickFormat((d) => d + " ms"));
      const g = s.selectAll(null).data(K).enter().append("g").attr("transform", (d, i) => `translate(0,${i * rowH + rowH / 2})`);
      g.append("text").attr("y", 4.5).text((d) => d.code).style("font", "600 12.5px var(--mono)");
      const ln = g.append("line").attr("x1", (d) => x(d.iteration_ms[0])).attr("x2", (d) => x(d.iteration_ms[1])).style("stroke", "var(--ink)").attr("stroke-width", 1.5);
      const ringG = g.append("circle").attr("cx", (d) => x(d.iteration_ms[1])).attr("r", 6).style("fill", "var(--paper)").style("stroke", "var(--ink)").attr("stroke-width", 2);
      g.append("circle").attr("cx", (d) => x(d.iteration_ms[0])).attr("r", 6.5).style("fill", "var(--jf)");
      const tx = g.append("text").attr("x", (d) => x(d.iteration_ms[1]) + 12).attr("y", 4.5).text((d) => `−${Math.round(100 * (1 - d.iteration_ms[0] / d.iteration_ms[1]))} %`).style("font", "600 12px var(--mono)");
      legend(s, H, [[gDot("var(--jf)"), "Epanechnikov (JetFast)"], [gRing("var(--ink)"), "Gaussian (3DGS)"]]);
      if (animate && !reduce) whenVisible($("#abKernel"), () => { ln.attr("x2", (d) => x(d.iteration_ms[0])); ringG.attr("cx", (d) => x(d.iteration_ms[0])); tx.style("opacity", 0); const t = s.transition().duration(900); ln.transition(t).attr("x2", (d) => x(d.iteration_ms[1])); ringG.transition(t).attr("cx", (d) => x(d.iteration_ms[1])); tx.transition().delay(900).duration(400).style("opacity", 1); }, 0.15);
    });

    // sub-tile size: GPU time per iteration by stage
    const SS = D.subtile_size.kernel_ms_per_iteration;
    const parts = [["binning", "Binning", "#cfe6f4"], ["forward", "Forward", "#7fbde2"], ["backward", "Backward", "#0072B2"], ["other", "Other", "#d6d6d6"]];
    mount($("#abSubtile"), (w, animate) => {
      const H = H1, P = plotH(H), rowH = P / 3, right = 58, bh = 30;
      const s = svg($("#abSubtile"), w, H);
      const x = d3.scaleLinear().domain([0, 21]).range([AB.left, w - right]);
      vgrid(s, x, P, (a) => a.ticks(w < 440 ? 3 : 5)); xAxis(s, x, P, ms(w));
      ["16", "8", "4"].forEach((k, j) => {
        let acc = 0; const yc = j * rowH + rowH / 2;
        label(s, yc, `${k}×${k} px`, k === "8");
        parts.forEach(([p, , c], i) => {
          const v = SS[k][p], rx = x(acc), rw = x(acc + v) - x(acc); acc += v;
          const r = s.append("rect").attr("x", rx).attr("y", yc - bh / 2).attr("height", bh).attr("width", rw).style("fill", c).style("stroke", "var(--paper)");
          if (animate && !reduce) whenVisible($("#abSubtile"), () => r.attr("width", 0).transition().duration(600).delay(i * 150 + j * 250).attr("width", rw), 0.15);
        });
        s.append("text").attr("x", x(acc) + 6).attr("y", yc + 4.5).text(`${acc.toFixed(1)} ms`).style("font", "600 12px var(--mono)");
      });
      legend(s, H, parts.map(([, n, c]) => [gSq(c), n]));
    });

    // view-local against dense updates: time per iteration relative to view-local
    const VL = D.view_local, groups = [];
    [["rtx3090", "RTX"], ["orin", "Orin"]].forEach(([p, pn]) => ["cbd1", "obs"].forEach((k) => { const md = VL[p][k].modes; groups.push({ lab: `${pn} ${k === "cbd1" ? "CBD01" : "OBS01"}`, v: ["0", "1", "2"].map((q) => md[q].mean.ms_iter) }); }));
    const cs = ["var(--jf)", "var(--ink)", "var(--line-strong)"], names = ["view-local", "dense gradients", "dense Adam"];
    mount($("#abView"), (w, animate) => {
      const H = H2, P = plotH(H), right = 58, gh = P / groups.length, bh = 12, gap = 3;
      const s = svg($("#abView"), w, H);
      const x = d3.scaleLinear().domain([0, 1.32]).range([AB.left, w - right]);
      vgrid(s, x, P, (a) => a.tickValues([1])); xAxis(s, x, P, (a) => a.tickValues([0, 0.5, 1]).tickFormat((d) => d.toFixed(1) + "×"));
      groups.forEach((g, j) => {
        const yc = j * gh + gh / 2, y0 = yc - (3 * bh + 2 * gap) / 2;
        label(s, yc, g.lab);
        g.v.forEach((v, i) => {
          const rw = x(v / g.v[0]) - AB.left;
          const r = s.append("rect").attr("x", AB.left).attr("y", y0 + i * (bh + gap)).attr("height", bh).attr("width", rw).style("fill", cs[i])
            .on("pointermove", (ev) => showTip(`<b>${g.lab}</b> ${names[i]}<br>${v.toFixed(2)} ms per iteration`, ev)).on("pointerleave", hideTip);
          if (animate && !reduce) whenVisible($("#abView"), () => r.attr("width", 0).transition().duration(700).delay(j * 120 + i * 80).attr("width", rw), 0.15);
          if (i) s.append("text").attr("x", AB.left + rw + 5).attr("y", y0 + i * (bh + gap) + 10).text(`+${Math.round(100 * (v / g.v[0] - 1))} %`).style("font", "500 11.5px var(--mono)");
        });
      });
      legend(s, H, names.map((n, i) => [gSq(cs[i]), n]));
    });

  }

  /* ------------------------------------------------------------ datasets */
  function tracks(D) {
    const el = $("#tracks");
    el.innerHTML = D.evaluations.map((e, i) => `<div class="track"><h4>${e.code}${e.kind === "mapped" ? "" : " †"}<span>${e.dataset.replace(" (in-house)", "")}</span></h4><svg viewBox="0 0 100 100" id="tr${i}" role="img" aria-label="Camera path of ${e.name}"></svg><p class="${e.carrier.includes("robot") ? "rob" : ""}">${e.carrier}</p><p>${e.lidar}</p><p class="num">${fmtMin(e.span_s / 60)}, ${Math.round(e.length_m)} m, ${fmtInt(e.opt)} / ${fmtInt(e.test)}</p></div>`).join("");
    D.evaluations.forEach((e, i) => {
      const s = d3.select("#tr" + i), P = e.traj.map, H = e.traj.held || [];
      const all = P.concat(H), xs = all.map((p) => p[0]), ys = all.map((p) => p[1]);
      const cx = (d3.min(xs) + d3.max(xs)) / 2, cy = (d3.min(ys) + d3.max(ys)) / 2, half = Math.max(d3.max(xs) - d3.min(xs), d3.max(ys) - d3.min(ys)) / 2 * 1.15 + 1;
      const sx = (x) => 50 + (x - cx) / half * 46, sy = (y) => 48 - (y - cy) / half * 46;
      const line = d3.line().x((p) => sx(p[0])).y((p) => sy(p[1]));
      const p = s.append("path").attr("d", line(P)).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.5).attr("stroke-linejoin", "round");
      if (H.length) s.append("path").attr("d", line(H)).style("fill", "none").style("stroke", "var(--ink)").attr("stroke-width", 1.4).attr("stroke-dasharray", "3 2");
      s.append("rect").attr("x", sx(P[P.length - 1][0]) - 3).attr("y", sy(P[P.length - 1][1]) - 3).attr("width", 6).attr("height", 6).style("fill", "var(--paper)").style("stroke", "var(--ink)").attr("stroke-width", 1.1);
      s.append("circle").attr("cx", sx(P[0][0])).attr("cy", sy(P[0][1])).attr("r", 2.4).style("fill", "var(--ink)");
      const bar = [1, 2, 5, 10, 20, 50, 100].filter((b) => b <= 0.4 * 2 * half).pop() || 1;
      s.append("line").attr("x1", 96 - bar / half * 46).attr("x2", 96).attr("y1", 97).attr("y2", 97).style("stroke", "var(--ink)").attr("stroke-width", 1.4);
      s.append("text").attr("x", 96 - bar / half * 46 - 2).attr("y", 98.5).attr("text-anchor", "end").text(bar + " m").style("font", "500 8.5px var(--mono)");
      if (!reduce) whenVisible(el, () => { const L = p.node().getTotalLength(); p.attr("stroke-dasharray", `${L} ${L}`).attr("stroke-dashoffset", L).transition().delay(i * 70).duration(1600).ease(d3.easeCubicOut).attr("stroke-dashoffset", 0); }, 0.1);
    });
  }

  /* ------------------------------------------------------------ hero reel: which recording is on screen */
  // Gaussians of the maps the hero reel and the deployment videos show (rep 1 of the reported runs; data/media_maps.json)
  let MM = {};
  fetch("data/media_maps.json").then((r) => r.json()).then((m) => { MM = m; }).catch(() => {});
  function heroReel(D) {
    const v = $("#heroVideo"), bar = $("#heroReel"), chips = $("#heroHud .chips");
    if (!v || !bar) return;
    fetch("data/hero.json").then((r) => r.json()).then((H) => {
      const ev = Object.fromEntries(D.evaluations.map((e) => [e.key, e]));
      const cues = H.cues.map((c) => ({ ...c, e: ev[c.key] }));
      const segs = cues.map((c, i) => {
        const b = document.createElement("button");
        b.type = "button"; b.setAttribute("aria-label", `Show ${c.e.name}`); b.innerHTML = "<i><b></b></i>";
        b.addEventListener("click", () => { v.currentTime = c.t0 + (i ? 0.5 : 0) + 0.01; if (v.paused) heroP.ask(); tick(true); });
        bar.appendChild(b); return $("b", b);
      });
      const fmt = (n) => (n / 1e6).toFixed(2) + " M";
      let cur = 0;
      const show = (i) => {
        const e = cues[i].e;
        $("#heroSeq").innerHTML = `<b>${e.code}</b> ${e.name}, ${e.carrier.toLowerCase()}`;
        $("#heroGs").innerHTML = `<b class="num">${fmt(MM[e.key] || e.gaussians.jf)}</b> Gaussians`;
      };
      const tick = (force) => {
        const t = v.currentTime;
        let i = cues.findIndex((c, k) => t < (k + 1 < cues.length ? cues[k + 1].t0 + 0.25 : Infinity));
        if (i < 0) i = cues.length - 1;
        segs.forEach((s, k) => { const c = cues[k]; const f = k < i ? 1 : k > i ? 0 : Math.min(1, Math.max(0, (t - c.t0) / (c.t1 - c.t0))); s.style.transform = `scaleX(${f})`; });
        if (i !== cur || force === true) {
          cur = i;
          if (reduce || force === true) show(i);
          else { chips.classList.add("swap"); setTimeout(() => { show(cur); chips.classList.remove("swap"); }, 220); }
        }
      };
      show(0); tick();
      let running = false;
      const loop = () => { tick(); if (v.paused) running = false; else requestAnimationFrame(loop); };
      const start = () => { if (!running) { running = true; requestAnimationFrame(loop); } };
      v.addEventListener("play", start); v.addEventListener("seeked", () => tick()); v.addEventListener("timeupdate", () => tick());
      if (!v.paused) start();
    }).catch((e) => errors.push("hero: " + e.message));
  }

  /* ------------------------------------------------------------ boot */
  pipeline(); kernel(); subtile();
  Promise.all([fetch("data/site.json").then((r) => r.json()), fetch("data/views.json").then((r) => r.json()), fetch("data/gallery.json").then((r) => r.json())]).then(([D, V, GAL]) => {
    heroReel(D); race(D); dots(D); table(D); compare(V, GAL, D); robot(D); onboard(D); backlog(D); stages(D); ablations(D); tracks(D); growth(D); ray(D);
    const loadMap = () => fetch("data/pal_map.json").then((r) => r.json()).then(mapAnim).catch((e) => errors.push("map: " + e.message));
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); loadMap(); } }, { rootMargin: "1200px 0px" }); io.observe($("#mapCanvas")); } else loadMap();
    document.documentElement.setAttribute("data-ready", "1");
  }).catch((e) => { errors.push("data: " + e.message); document.documentElement.setAttribute("data-errors", errors.join(" | ")); });
})();
