// The route: hero track, page trail, odometer and the detail drawer (ported from prototype v6).
// Without JS the page is complete: cards link to /work/<id>/ and nothing is hidden.
const $ = (id) => document.getElementById(id);
const main = $("main"), hero = $("hero"), stops = $("stops");
const mobile = () => matchMedia("(max-width: 820px)").matches;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let started = false; // set by "Follow the route", cleared when you scroll back to the hero

const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("in")), { rootMargin: "0px 0px -10% 0px" });
document.querySelectorAll(".reveal").forEach((el) => (reduce ? el.classList.add("in") : io.observe(el)));

// ---------- drawer: every card has a shareable #work/<id> ----------
let lastFocus = null;
const isOpen = () => document.body.classList.contains("open");
function open(id, push = true) {
  const tpl = $("detail-" + id);
  if (!tpl) return;
  if (!isOpen()) lastFocus = document.activeElement;
  $("d-when").textContent = tpl.dataset.when;
  $("d-body").replaceChildren(tpl.content.cloneNode(true));
  const title = $("d-body").querySelector("h2");
  title.id = "d-title";
  $("drawer").scrollTop = 0;
  document.body.classList.add("open");
  modal(true);
  title.focus({ preventScroll: true });
  if (push) history.pushState(null, "", "#work/" + id);
}
// the page behind the drawer is inert while it is open: focus can't leave, screen readers skip it
function modal(on) {
  $("drawer").inert = !on;
  [$("bar"), main, document.querySelector("footer"), document.querySelector(".skip")].forEach((el) => el && (el.inert = on));
}
function close(push = true) {
  if (!isOpen()) return;
  document.body.classList.remove("open");
  modal(false);
  document.querySelectorAll(".card.picked").forEach((c) => c.classList.remove("picked"));
  if (push && location.hash.startsWith("#work/")) history.pushState(null, "", "#work");
  lastFocus && lastFocus.focus({ preventScroll: true });
}

// CSS-style cubic-bezier timing function (bisection on x)
function bezier(x1, y1, x2, y2) {
  const f = (a, b, t) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x) => { let lo = 0, hi = 1, t = x; for (let i = 0; i < 24; i++) { t = (lo + hi) / 2; f(x1, x2, t) < x ? (lo = t) : (hi = t); } return f(y1, y2, t); };
}
const ease = (t) => (t < 0.5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2), easeOut = bezier(0.4, 0, 0.1, 1);
const clampY = (y) => Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
// eased page glide; a wheel, touch or key hands control back to the reader
function glide(y, curve = ease, dur) {
  y = clampY(y);
  const y0 = scrollY, dist = Math.abs(y - y0);
  if (reduce || dist < 8) return scrollTo(0, y);
  dur ??= Math.min(1100, 520 + dist * 0.35);
  const t0 = performance.now(), root = document.documentElement;
  let stop = false;
  const quit = () => (stop = true);
  root.style.scrollBehavior = "auto";
  const evs = ["wheel", "touchstart", "keydown"];
  evs.forEach((ev) => addEventListener(ev, quit, { once: true, passive: true }));
  (function step(now) {
    const t = Math.min(1, (now - t0) / dur);
    if (!stop) scrollTo(0, y0 + (y - y0) * curve(t));
    if (t < 1 && !stop) requestAnimationFrame(step);
    else { root.style.scrollBehavior = ""; evs.forEach((ev) => removeEventListener(ev, quit)); }
  })(t0);
}
// one motion on one curve: the page carries the card to the middle, the drawer follows a beat behind
function reveal(card, then) {
  const r = card.getBoundingClientRect(), bar = $("bar").offsetHeight, room = innerHeight - bar;
  const y = clampY(scrollY + r.top - bar - (r.height < room - 48 ? (room - r.height) / 2 : 24)), dist = Math.abs(y - scrollY);
  const dur = Math.round(Math.min(950, 650 + dist * 0.25)), delay = dist < 8 ? 0 : 140;
  document.documentElement.style.setProperty("--open", dur + "ms");
  document.documentElement.style.setProperty("--open-delay", delay + "ms");
  card.classList.add("picked");
  then();
  glide(y, easeOut, dur);
}
// plain clicks open the drawer in place; modified clicks (new tab, etc.) follow the link to /work/<id>/
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[data-open]");
  if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const card = document.querySelector(`.card[data-id="${a.dataset.open}"]`);
  if (!card) return;
  e.preventDefault();
  reveal(card, () => open(card.dataset.id));
});
$("close").onclick = () => close();
$("scrim").onclick = () => close();
addEventListener("keydown", (e) => { if (e.key === "Escape" && isOpen()) close(); });
const fromHash = () => {
  const m = location.hash.match(/^#work\/(.+)$/), c = m && document.querySelector(`.card[data-id="${CSS.escape(m[1])}"]`);
  c ? reveal(c, () => open(m[1], false)) : close(false);
};
addEventListener("popstate", fromHash);

// smooth vertical-tangent curve through points with increasing y
const curve = (pts) => pts.slice(1).reduce((d, [x, y], i) => { const [px, py] = pts[i], k = (y - py) / 2; return d + ` C ${px} ${py + k}, ${x} ${y - k}, ${x} ${y}`; }, `M ${pts[0][0]} ${pts[0][1]}`);
// position inside <main>, ignoring reveal transforms
const pos = (el) => { let x = 0, y = 0, n = el; while (n && n !== main) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x + el.offsetWidth / 2, y + el.offsetHeight / 2]; };

// ---------- hero: an athletics bend; lane 1 leaves the screen and becomes the trail ----------
let drawn = false, exit = [0, 0];
function track(W, H, m) {
  const tab = m && W >= 600; // portrait tablets get a bigger, more visible bend
  const n = tab ? 5 : m ? 4 : 6, lw = tab ? 26 : m ? 19 : 34, r0 = tab ? 0.09 * H : m ? (W < 380 ? 52 : 60) : 0.17 * H;
  const cx = tab ? W + 20 : m ? W + (W < 380 ? 48 : 40) : 0.84 * W, cy = tab ? 0.3 * H : m ? 0.36 * H : 0.6 * H;
  const sx = m ? W + 2 : cx + (W - cx) * 0.45, ro = r0 + n * lw, rr = r0 + lw / 2;
  const lane = (r, from = W + 2) => `M ${from} ${cy - r} L ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx - r} ${cy} L ${cx - r} ${H + 2}`;
  let g = `<path class="surface" d="${lane(r0 + (n * lw) / 2)}" stroke-width="${n * lw}"></path>`;
  for (let i = 0; i <= n; i++) g += `<path class="lane" d="${lane(r0 + i * lw)}"></path>`;
  if (!m) {
    g += `<line class="startline" x1="${sx}" y1="${cy - r0}" x2="${sx}" y2="${cy - ro}"></line>`;
    for (let i = 0; i < n; i++) g += `<text x="${sx + 16}" y="${cy - r0 - (i + 0.5) * lw + 4}">${i + 1}</text>`;
    g += `<text x="${sx - 4}" y="${cy - ro - 12}" text-anchor="end">START</text>`;
  }
  $("track").innerHTML = g; // generated geometry only, no content
  const fr = $("fade-r");
  fr.setAttribute("width", W + 80);
  fr.setAttribute("height", H + 4);
  $("track").querySelectorAll(".lane").forEach((l, i) => {
    const len = l.getTotalLength();
    l.style.strokeDasharray = len;
    if (!drawn && !reduce) { l.style.transition = "none"; l.style.strokeDashoffset = len; l.getBBox(); l.style.transition = ""; l.style.transitionDelay = i * 90 + "ms"; }
    requestAnimationFrame(() => (l.style.strokeDashoffset = 0));
  });
  return [lane(rr, sx), [cx - rr, H]];
}
function course() {
  const [d, ex] = track(hero.clientWidth, hero.clientHeight, mobile());
  exit = ex;
  const run = $("c-run");
  run.setAttribute("d", d);
  const len = run.getTotalLength();
  run.style.strokeDasharray = len;
  if (!drawn && !reduce) { run.style.transition = "none"; run.style.strokeDashoffset = len; run.getBBox(); run.style.transition = ""; run.style.transitionDelay = ".9s"; }
  requestAnimationFrame(() => (run.style.strokeDashoffset = 0));
  drawn = true;
}

// ---------- the trail: hero exit -> every stop, drawn as you scroll ----------
const T = { len: 0, L: [], X: [], Y: [], stops: [] };
// a stop's anchor is its sign; on mobile dot signs are hidden, so fall back to the card
const anchor = (st) => { const sg = st.querySelector(".sign"); return sg.offsetParent ? sg : st.querySelector(".card"); };
function trail() {
  const W = main.clientWidth, m = mobile(), pts = [exit], lane = m ? exit[0] : W * 0.5;
  // stay in the lane until past the "Work" heading, then swing to the first sign
  const head = $("work").querySelector(".head");
  pts.push([lane, $("work").offsetTop + head.offsetTop + head.offsetHeight + 24]);
  [...stops.children].forEach((st) => { const [x, y] = pos(anchor(st)); pts.push([m ? W - 12 : x, y]); });
  const d = curve(pts), run = $("t-run");
  $("t-base").setAttribute("d", d);
  run.setAttribute("d", d);
  T.len = run.getTotalLength();
  run.style.strokeDasharray = T.len;
  T.L = [0]; T.X = [pts[0][0]]; T.Y = [pts[0][1]];
  pts.slice(1).forEach(([x, y], i) => {
    const [px, py] = pts[i], k = (y - py) / 2, c = [[px, py], [px, py + k], [x, y - k], [x, y]];
    for (let j = 1; j <= 40; j++) {
      const t = j / 40, u = 1 - t, b = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
      const X = b.reduce((a, w, q) => a + w * c[q][0], 0), Y = b.reduce((a, w, q) => a + w * c[q][1], 0);
      T.L.push(T.L[T.L.length - 1] + Math.hypot(X - T.X[T.X.length - 1], Y - T.Y[T.Y.length - 1]));
      T.X.push(X); T.Y.push(Y);
    }
  });
  const scale = T.len / T.L[T.L.length - 1];
  T.L = T.L.map((l) => l * scale);
  T.stops = [...stops.children].map((st) => { const c = st.querySelector(".card"); return [st, pos(anchor(st))[1], pos(c)[1] - c.offsetHeight / 2]; });
  tick();
}
const layoutAll = () => { course(); loop.len = undefined; trail(); };

// ---------- scroll: parallax hero, trail progress, odometer, nav ----------
let travelled = 0, lastY = scrollY, prevY = scrollY, rest;
// "Follow the route" lands on the route head with the Start stop already reached, fitted in view when it fits
function startRoute(e) {
  e.preventDefault();
  started = true;
  const head = document.querySelector("#work .head"), first = stops.firstElementChild;
  const top = pos(head)[1] - head.offsetHeight / 2 + main.offsetTop, bottom = pos(first)[1] + first.offsetHeight / 2 + main.offsetTop;
  const bar = $("bar").offsetHeight, room = innerHeight - bar, gap = Math.max(16, Math.min(48, (room - (bottom - top)) / 2));
  glide(top - bar - gap);
  history.replaceState(null, "", "#work");
}
[$("go"), document.querySelector("#nav a[href='#work']")].forEach((a) => a.addEventListener("click", startRoute));
const navLinks = [...document.querySelectorAll("#nav a[href^='#']")];
const heroText = [hero.querySelector("h1"), hero.querySelector(".line")];
const footer = document.querySelector("footer");
function tick() {
  travelled += Math.abs(scrollY - lastY);
  lastY = scrollY;
  $("km").textContent = (travelled / 1000).toFixed(1);
  // odometer: only while you're moving; it rests (fades) when you stop, and hides near the footer
  $("odo").classList.toggle("show", scrollY > innerHeight * 0.6 && footer.getBoundingClientRect().top > innerHeight - 8);
  clearTimeout(rest);
  rest = setTimeout(() => $("odo").classList.remove("show"), 1600);
  $("bar").classList.toggle("solid", scrollY > innerHeight * 0.5);
  // parallax: the track stays on the ground, the name and sentence lift away faster
  const f = Math.min(1, scrollY / (innerHeight * 0.8));
  if (!reduce) heroText.forEach((el) => { el.style.transform = `translateY(${-scrollY * 0.35}px)`; el.style.opacity = 1 - f * 1.1; });
  // trail: draw up to 60% of the viewport, the runner rides its head
  if (T.len) {
    if (started && scrollY < innerHeight * 0.3 && scrollY < prevY) started = false; // only when heading back up
    prevY = scrollY;
    let target = scrollY + innerHeight * 0.6 - main.offsetTop, lo = 0, hi = T.Y.length - 1;
    if (started && T.stops.length) target = Math.max(target, T.stops[0][1] + 12); // past one path sample
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; T.Y[mid] <= target ? (lo = mid) : (hi = mid - 1); }
    const done = T.Y[0] > target ? 0 : T.L[lo];
    $("t-run").style.strokeDashoffset = T.len - done;
    const reachedY = T.Y[0] > target ? -1 : T.Y[lo];
    const edge = scrollY + innerHeight * 0.97 - main.offsetTop; // fade + slide in as soon as the top edge is on screen
    T.stops.forEach(([st, y, top]) => { st.classList.toggle("reached", reduce || reachedY >= y - 2 || done >= T.len - 2); st.classList.toggle("near", top <= edge); });
    const h = $("t-head");
    h.setAttribute("cx", T.X[lo]);
    h.setAttribute("cy", T.Y[lo]);
    h.style.opacity = done > 2 && done < T.len - 2 ? 1 : 0;
  }
  navLinks.forEach((a) => { const b = document.querySelector(a.getAttribute("href")).getBoundingClientRect(); a.classList.toggle("on", b.top < innerHeight * 0.4 && b.bottom > innerHeight * 0.4); });
}
// hero runner loops along lane 1 until you start moving; then the trail head takes over
let heroOn = true, looping = false;
function loop(t) {
  if (!heroOn) { looping = false; return; }
  looping = true;
  const run = $("c-run"), r = $("runner"), len = (loop.len ??= run.getTotalLength());
  if (len && scrollY < innerHeight * 0.15) {
    const f = ((t - 2600) / 6500) % 1;
    if (f > 0) { const p = run.getPointAtLength(f * len); r.setAttribute("cx", p.x); r.setAttribute("cy", p.y); r.style.opacity = Math.min(1, f * 8, (1 - f) * 8); }
  } else r.style.opacity = 0;
  requestAnimationFrame(loop);
}
if (!reduce) new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; if (heroOn && !looping) requestAnimationFrame(loop); }).observe(hero);
let ticking = false;
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; tick(); }); } }, { passive: true });
let size = [innerWidth, innerHeight], resizeT;
addEventListener("resize", () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => {
    if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 100) return; // mobile URL bar show/hide
    size = [innerWidth, innerHeight];
    layoutAll();
  }, 150);
});
addEventListener("load", layoutAll);
document.fonts.ready.then(() => { layoutAll(); fromHash(); });
