/* studio-line.js — the studio's vertical menu, the line, the same in every studio app (and_hub, and_projects,
 * and_atlas, and_codes). It is the menu of andhitektura.com (src/components/Rail.astro, src/scripts/app.ts there)
 * made into a component: the line is drawn as SVG with an arm and a dot at each end, every group has its icon left
 * of the line, its dot on it and its name right of it; the open group rises to the top with its items hanging from
 * the line, the others gather, smaller, at the foot; a + rides along the line to where you are.
 * Change it in one place and copy it to the other apps (as studio-bar.js).
 *
 *   const line = studioLine.mount(el, { home: '#/', homeLabel: 'Home', groups })
 *   line.setGroups(groups)                  replace the content
 *   line.set({ active, current })           the open group (null: the app's start, every group shown in full) and
 *                                           the current item's id in it (null: the group itself)
 *   line.top                                an element in the top row, right of the house, for the app's own buttons
 *   line.refresh()                          after the line's box changed size outside a window resize
 *   studioLine.drawer({ openClass, panel }) on a phone: a blurred backdrop behind the menu; a tap on it closes the menu
 *
 * A group: { id, label, accent, icon (svg markup) | num ('01'), href?, title?, foot?, items: [item] }
 *   foot: true stands the group at the line's foot on the start view (the others at its head), not spread evenly.
 *   With href its name is a link (the app routes and calls set); without, a click opens it here, a second closes it.
 * An item: { id, label, href, tag?, title?, cls?, target?, after? (markup after the name, e.g. a count) } or a heading between items: { head: 'Laws' }
 *
 * Sizes: the app can set on its own element --sl-fs (the group name, 7mm as on the website), --sl-sub-fs (items),
 * --sl-big (how much larger the open group's name is) and the columns --sl-ico-x, --sl-line-c, --sl-label-x.
 */
(() => {
  if (window.studioLine) return;
  const MM = 96 / 25.4;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const HOUSE = '<svg viewBox="2.6 3.3 18.8 18.8" aria-hidden="true"><path d="M4.5 21V10.5L12 4l7.5 6.5V21Z"/></svg>';

  const css = `
.sl { --sl-fs: 7mm; --sl-sub-fs: 6mm; --sl-big: 1.5; --sl-ico-w: 8mm; --sl-ico-x: 4mm; --sl-line-c: 19mm; --sl-line-w: 1.5mm;
  --sl-label-x: 24mm; --sl-arm: 5.4mm; --sl-pin: 2mm; --sl-gap: 2.4mm; --sl-top: 9mm;
  --sl-line-x: calc(var(--sl-line-c) - var(--sl-line-w) / 2);
  position: relative; height: 100%; min-height: 60mm; display: flex; flex-direction: column;
  padding: calc(var(--sl-arm) + var(--sl-gap) - var(--sl-top) / 2 + 3mm) 0 calc(var(--sl-arm) + var(--sl-gap) + 3mm);
  font-family: var(--font, 'and_Lubrifont', system-ui, sans-serif); color: var(--ink, #e1e1e1); box-sizing: border-box; }
.sl *, .sl *::before, .sl *::after { box-sizing: border-box; }
.sl-ln { position: absolute; left: var(--sl-line-x); width: var(--sl-line-w); visibility: hidden;
  top: calc(var(--sl-arm) + var(--sl-gap) + 3mm + var(--sl-gap)); bottom: calc(var(--sl-arm) + var(--sl-gap) * 2 + 3mm); }
.sl-arm { position: absolute; left: calc(var(--sl-line-c) - var(--sl-pin) / 2); width: var(--sl-pin); height: var(--sl-arm); visibility: hidden; }
.sl-arm-top { top: 3mm; transition: opacity .35s; }
.sl-arm-bottom { bottom: 3mm; }
.sl-end { position: absolute; z-index: 2; left: var(--sl-line-c); width: 2mm; height: 2mm; border-radius: 50%; background: var(--ink, #e1e1e1); translate: -50% -50%; --cut-h: 2mm; transition: opacity .35s, visibility 0s; }
.sl-end-top { top: calc(3mm + var(--sl-arm) + var(--sl-gap)); }
.sl-end-bottom { bottom: calc(3mm + var(--sl-arm) + var(--sl-gap)); translate: -50% 50%; }
.sl-draw { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; pointer-events: none; shape-rendering: geometricPrecision; }
.sl-draw, .sl-draw * { stroke: none; }
.sl-draw .sl-d-line { fill: var(--mute, #afafaf); }
.sl-draw .sl-d-arm { fill: var(--line, #555); }
.sl.is-intro .sl-draw { animation: sl-line-in 1s var(--ease, ease) backwards; transform-origin: 50% 0; }
.sl.is-intro .sl-grp { animation: sl-grp-in .6s var(--ease, ease) backwards; animation-delay: calc(.25s + var(--g, 0) * 45ms); }
@keyframes sl-line-in { from { transform: scaleY(0); } }
@keyframes sl-grp-in { from { opacity: 0; transform: translateX(-5mm); } }

/* the top row: the house sits on the line's top end (away from the app's start), the app's own buttons right of it */
.sl-toprow { position: relative; z-index: 4; flex: none; height: var(--sl-top); }
.sl-home { position: absolute; left: var(--sl-line-c); top: 50%; translate: -50% -50%; display: grid; place-items: center;
  width: 8mm; height: 8mm; color: var(--ink, #e1e1e1); --cut-h: 9mm; transition: opacity .35s, scale .45s var(--ease, ease), visibility 0s; }
.sl-home svg { width: 7mm; height: 7mm; fill: none; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; vertical-align: 0; }
.sl-home:hover, .sl-home:focus-visible { scale: 1.12; }
.sl-extra { position: absolute; left: calc(var(--sl-line-c) + 6mm); top: 50%; translate: 0 -50%; display: flex; gap: 2mm; align-items: center; }
.sl:not(.is-in) .sl-home { opacity: 0; visibility: hidden; scale: .5; }
.sl.is-in .sl-arm-top, .sl.is-in .sl-end-top { opacity: 0; visibility: hidden; }

.sl-groups { position: relative; flex: 1; margin: 0; padding: 0; list-style: none; min-height: 0; }
.sl-grp { position: absolute; left: 0; right: 0; top: 0; margin: 0; padding: 0; list-style: none; --accent: var(--ink, #e1e1e1); }
.sl-gh, .sl-sub a, .sl-sh { display: grid; align-items: center; padding-left: var(--sl-ico-x); text-decoration: none; color: inherit;
  grid-template-columns: var(--sl-ico-w) calc(var(--sl-line-x) - var(--sl-ico-x) - var(--sl-ico-w)) var(--sl-line-w) calc(var(--sl-label-x) - var(--sl-line-x) - var(--sl-line-w)) minmax(0, 1fr); }
.sl-gh { width: 100%; margin: 0; border: 0; background: none; font: inherit; cursor: pointer; text-align: left;
  font-size: var(--sl-fs); line-height: 1; letter-spacing: .02em; min-height: calc(var(--sl-fs) * 1.43 * var(--ls, 1)); }
.sl-ico { grid-column: 1; justify-self: center; display: grid; place-items: center; width: var(--sl-ico-w); height: var(--sl-ico-w);
  color: var(--accent); scale: var(--is, 1); transition: transform .4s var(--ease, ease); }
.sl-ico svg { width: 100%; height: 100%; vertical-align: 0; }
.sl-num { font-size: calc(var(--sl-fs) * .62); font-weight: 700; letter-spacing: .04em; color: var(--accent); }
.sl-dot { grid-column: 3; justify-self: center; position: relative; width: 2mm; height: 2mm; --cut-h: 2mm; transition: transform .3s var(--ease, ease); }
.sl-dot::after { content: ''; position: absolute; inset: 0; border-radius: 50%; background: var(--accent); transition: opacity .2s; }
.sl-lbl { grid-column: 5; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; padding: .4mm 0;
  font-size: calc(1em * var(--ls, 1)); transition: color .3s, translate .35s var(--ease, ease); }
.sl-gh:hover .sl-lbl, .sl-gh:focus-visible .sl-lbl { translate: 1mm 0; }
.sl-gh:hover .sl-ico { transform: translateX(-3px) rotate(-6deg); }
.sl-gh:hover .sl-dot { transform: scale(1.4); }
.sl-grp.is-open > .sl-gh .sl-lbl { color: var(--accent); white-space: normal; overflow: visible; line-height: 1.05; }
.sl-grp.is-open:not(:has(.sl-sub a[aria-current])) > .sl-gh .sl-dot::after { opacity: 0; }
.sl-grp.is-open:not(:has(.sl-sub a[aria-current])) > .sl-gh .sl-lbl { translate: 2.5mm 0; }

.sl-sub { list-style: none; margin: 0; padding: 2.5mm 0 0; height: 0; overflow: hidden; visibility: hidden; scrollbar-width: thin; scrollbar-color: var(--line, #555) transparent; }
.sl-sub.is-scroll { overflow-y: auto; overflow-x: hidden; }
.sl-sub li { margin: 0; padding-top: 0; padding-bottom: 0; padding-right: 0; }
.sl-sub a { font-size: var(--sl-sub-fs); line-height: 1.1; padding-top: .45em; padding-bottom: .45em; color: var(--dim, #7d7d7d); transition: color .25s; }
.sl-dash { grid-column: 3; justify-self: center; position: relative; width: 4mm; height: 1mm; --cut-h: 1mm; }
.sl-dash::after { content: ''; position: absolute; inset: 0; border-radius: 1px; background: var(--accent); transform: scaleX(.6); transition: transform .3s var(--ease, ease); }
.sl-sl { grid-column: 5; justify-self: start; max-width: 100%; margin-left: -1.6mm; padding: .1em 1.6mm .2em; border-radius: 1mm;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: background-color .35s, translate .45s var(--ease, ease); }
.sl-tag { font-size: .72em; font-weight: 700; letter-spacing: .04em; margin-right: 1.5mm; color: var(--accent); opacity: .9; }
.sl-sub a > :last-child:not(.sl-sl) { grid-column: 5; grid-row: 1; justify-self: end; }
.sl-sub a:hover { color: var(--ink, #e1e1e1); }
.sl-sub a:hover .sl-dash::after { transform: scaleX(1.3); }
.sl-sub a[aria-current] { color: var(--ink, #e1e1e1); }
.sl-sub a[aria-current] .sl-sl { translate: 2mm 0; font-weight: 700; background: color-mix(in srgb, var(--accent) 22%, transparent); }
.sl-sub a[aria-current] .sl-dash { opacity: 0; }
.sl-sub li.sl-sh { padding-top: .9em; padding-bottom: .2em; font-size: calc(var(--sl-sub-fs) * .62); font-weight: 700; letter-spacing: .14em; text-transform: uppercase; color: var(--mute, #afafaf); }
.sl-sub li.sl-sh:first-child { padding-top: 0; }
.sl-sh .sl-dot { width: 1.4mm; height: 1.4mm; --cut-h: 1.4mm; }
.sl-sh .sl-dot::after { background: var(--ink, #e1e1e1); }
.sl-sh span:last-child { grid-column: 5; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.sl-knob { position: absolute; z-index: 3; left: calc(var(--sl-line-c) - 2.75mm); top: -2.75mm; width: 5.5mm; height: 5.5mm; --cut-h: 5mm;
  opacity: 0; scale: .3; rotate: -90deg; pointer-events: none; transition: opacity .3s, scale .45s var(--ease, ease), rotate .45s var(--ease, ease); }
.sl-knob.is-shown { opacity: 1; scale: 1; rotate: 0deg; }
.sl-knob svg { display: block; width: 100%; height: 100%; overflow: visible; fill: none; stroke-linecap: round; vertical-align: 0; }
.sl-knob path { stroke: var(--accent, var(--ink, #e1e1e1)); stroke-width: 4; transition: stroke .4s; }
@media (prefers-reduced-motion: reduce) { .sl * { transition: none !important; animation: none !important; } }
`;

  function mount(root, opts = {}) {
    if (!document.getElementById('studio-line-css')) {
      const st = document.createElement('style');
      st.id = 'studio-line-css';
      st.textContent = css;
      document.head.prepend(st); // first, so the app's own stylesheet can set the sizes
    }
    root.classList.add('sl');
    root.innerHTML = `
      <span class="sl-arm sl-arm-top" aria-hidden="true"></span><div class="sl-ln" aria-hidden="true"></div>
      <span class="sl-arm sl-arm-bottom" aria-hidden="true"></span>
      <span class="sl-end sl-end-top" aria-hidden="true"></span><span class="sl-end sl-end-bottom" aria-hidden="true"></span>
      <svg class="sl-draw" aria-hidden="true"><g class="sl-d-arm"></g><g class="sl-d-line"></g></svg>
      <div class="sl-toprow"><a class="sl-home" href="${esc(opts.home || '#/')}" title="${esc(opts.homeLabel || 'Home')}" aria-label="${esc(opts.homeLabel || 'Home')}">${HOUSE}</a><div class="sl-extra"></div></div>
      <ul class="sl-groups"></ul>
      <span class="sl-knob" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18"/></svg></span>`;
    const box = root.querySelector('.sl-groups');
    const knob = root.querySelector('.sl-knob');
    const draw = root.querySelector('.sl-draw');
    const lineBox = root.querySelector('.sl-ln');
    const arms = [...root.querySelectorAll('.sl-arm')];
    let groups = [];
    let els = [];
    let active = null;
    let current = null;
    const poses = new Map();
    let laid = false;

    function itemHtml(it) {
      if (it.head != null) return `<li class="sl-sh" aria-hidden="false"><span></span><span></span><span class="sl-dot" aria-hidden="true"></span><span></span><span>${esc(it.head)}</span></li>`;
      return `<li${it.cls ? ` class="${esc(it.cls)}"` : ''}><a href="${esc(it.href || '#')}" data-sl-item="${esc(it.id)}"${it.target ? ` target="${esc(it.target)}" rel="noopener"` : ''} title="${esc(it.title || it.label)}">
        <span class="sl-dash" aria-hidden="true"></span><span class="sl-sl">${it.tag ? `<span class="sl-tag">${esc(it.tag)}</span>` : ''}${esc(it.label)}</span>${it.after || ''}</a></li>`;
    }
    function render() {
      box.innerHTML = groups.map((g, gi) => {
        const ico = g.icon ? `<span class="sl-ico" aria-hidden="true">${g.icon}</span>` : `<span class="sl-ico sl-num" aria-hidden="true">${esc(g.num || '')}</span>`;
        const inner = `${ico}<span class="sl-dot" aria-hidden="true"></span><span class="sl-lbl">${esc(g.label)}</span>`;
        const head = g.href
          ? `<a class="sl-gh" href="${esc(g.href)}" title="${esc(g.title || g.label)}"${g.target ? ` target="${esc(g.target)}" rel="noopener"` : ''}>${inner}</a>`
          : `<button class="sl-gh" type="button" title="${esc(g.title || g.label)}" aria-expanded="false">${inner}</button>`;
        return `<li class="sl-grp${g.foot ? ' is-foot' : ''}" data-sl-group="${esc(g.id)}" style="--accent:${esc(g.accent || 'var(--ink)')}; --g:${gi}">${head}${g.items?.length ? `<ul class="sl-sub">${g.items.map(itemHtml).join('')}</ul>` : ''}</li>`;
      }).join('');
      els = [...box.children];
      poses.clear();
      laid = false;
      mark();
    }

    // the open group and the current item
    function mark() {
      root.classList.toggle('is-in', active != null);
      for (const el of els) {
        const open = el.dataset.slGroup === String(active);
        el.classList.toggle('is-open', open);
        el.querySelector('button.sl-gh')?.setAttribute('aria-expanded', open);
        const a = el.querySelector('a.sl-gh');
        if (a) { if (open && current == null) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }
        for (const it of el.querySelectorAll('a[data-sl-item]')) {
          if (open && current != null && it.dataset.slItem === String(current)) it.setAttribute('aria-current', 'page');
          else it.removeAttribute('aria-current');
        }
      }
      revealCurrent = true;
      kick(1200);
    }
    let revealCurrent = false;

    // ── the arrangements (as on the website, in units of a group's head row) ──
    let unit = 0;
    const probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;height:calc(var(--sl-fs) * 1.43);width:calc(var(--sl-fs));pointer-events:none';
    root.appendChild(probe);
    const openEl = () => els.find((e) => e.classList.contains('is-open')) || null;

    function homePoses(h) {
      const H = unit, n = els.length;
      const need = n * H + (n - 1) * H * 0.5;
      const f = Math.min(1, h / need);
      const step = H * f * 1.5;
      const pose = (y) => ({ y, ls: f, is: Math.max(0.6, f), o: 0 });
      const foot = els.filter((g) => g.classList.contains('is-foot'));
      if (!foot.length) {
        const start = Math.max(0, (h - (n * H * f + (n - 1) * H * f * 0.5)) / 2);
        return new Map(els.map((g, i) => [g, pose(start + i * step)]));
      }
      // groups marked foot stand at the line's foot, the rest at its head, with the open space between them
      const head = els.filter((g) => !g.classList.contains('is-foot'));
      const last = Math.max(0, h - H * f - 3 * MM);
      return new Map([...head.map((g, i) => [g, pose(i * step)]), ...foot.map((g, i) => [g, pose(Math.max(head.length * step, last - (foot.length - 1 - i) * step))])]);
    }
    function innerPoses(h, open) {
      const H = unit;
      const rest = els.filter((g) => g !== open);
      const pitch = rest.length ? Math.min(0.8 * H, (h * 0.45) / rest.length) : 0;
      const k = Math.min(1, pitch / (0.8 * H));
      const small = { ls: (5 / 7) * k, is: 0.62 * Math.max(0.75, k), o: 0 };
      const footY = h - H * small.ls - 3 * MM; // clear of the line's bottom end
      const out = new Map();
      rest.forEach((g, i) => out.set(g, { y: footY - (rest.length - 1 - i) * pitch, ...small }));
      out.set(open, { y: 0, ls: Number(getComputedStyle(root).getPropertyValue('--sl-big')) || 1.5, is: 1, o: 1 });
      return { poses: out, room: (rest.length ? footY - (rest.length - 1) * pitch : h) - H * 0.6 };
    }
    let room = 0;
    function targets() {
      const h = box.clientHeight;
      const open = openEl();
      if (!open) { room = 0; return homePoses(h); }
      const r = innerPoses(h, open);
      room = r.room;
      return r.poses;
    }
    const mix = (a, b, t) => ({ y: a.y + (b.y - a.y) * t, ls: a.ls + (b.ls - a.ls) * t, is: a.is + (b.is - a.is) * t, o: a.o + (b.o - a.o) * t });
    const written = new WeakMap();
    const setStyle = (el, p, v) => {
      let m = written.get(el);
      if (!m) written.set(el, (m = new Map()));
      if (m.get(p) === v) return;
      m.set(p, v);
      el.style.setProperty(p, v);
    };
    function apply(g, p) {
      const dpr = devicePixelRatio || 1;
      setStyle(g, 'translate', `0 ${Math.round(p.y * dpr) / dpr}px`);
      setStyle(g, '--ls', p.ls.toFixed(4));
      setStyle(g, '--is', p.is.toFixed(4));
      g.style.zIndex = p.o > 0.5 ? 2 : 1;
      const sub = g.querySelector('.sl-sub');
      if (!sub) return;
      const head = g.querySelector('.sl-gh').offsetHeight;
      const max = Math.max(0, room - head);
      const full = sub.scrollHeight;
      const hgt = p.o * Math.min(full, max);
      setStyle(sub, 'height', `${hgt.toFixed(2)}px`);
      setStyle(sub, 'opacity', p.o.toFixed(3));
      setStyle(sub, 'visibility', p.o < 0.02 ? 'hidden' : 'visible');
      sub.classList.toggle('is-scroll', p.o > 0.98 && full > max + 1);
    }
    function layout() {
      unit = probe.offsetHeight || 10 * MM;
      const target = targets();
      const k = reduce || !laid ? 1 : 0.12;
      let moving = false;
      for (const g of els) {
        const to = target.get(g);
        if (!to) continue;
        const cur = poses.get(g) || to;
        let next = mix(cur, to, k);
        const near = Math.abs(to.y - next.y) <= 0.3 && Math.abs(to.o - next.o) <= 0.003 && Math.abs(to.ls - next.ls) <= 0.002;
        if (near) next = to;
        poses.set(g, next);
        apply(g, next);
        moving ||= !near;
      }
      if (!laid && els.length) laid = true;
      if (!moving && revealCurrent) {
        revealCurrent = false;
        const cur = root.querySelector('.sl-sub a[aria-current]');
        const sub = cur?.closest('.sl-sub');
        if (cur && sub.classList.contains('is-scroll')) {
          const r = cur.getBoundingClientRect(), s = sub.getBoundingClientRect();
          if (r.top < s.top || r.bottom > s.bottom) sub.scrollTop += r.top - s.top - s.height / 3;
        }
      }
      return moving;
    }

    // ── the + on the line ──
    let knobY = 0, knobShown = false;
    function drawKnob() {
      const top = root.getBoundingClientRect().top;
      const g = openEl();
      let t = g && (g.querySelector('.sl-sub a[aria-current]') || g.querySelector('.sl-gh'));
      let ty = 0;
      if (t) {
        const r = t.getBoundingClientRect();
        ty = r.top + r.height / 2 - top;
        const sub = t.closest('.sl-sub');
        if (sub) { // scrolled out of the open list: the + waits at its edge
          const s = sub.getBoundingClientRect();
          if (r.top + r.height / 2 < s.top || r.top + r.height / 2 > s.bottom) t = g.querySelector('.sl-gh'), ty = t.getBoundingClientRect().top + t.offsetHeight / 2 - top;
        }
      }
      let moving = false;
      if (t) {
        if (!knobShown) knobY = ty;
        knobY += (ty - knobY) * (reduce ? 1 : 0.18);
        if (Math.abs(ty - knobY) <= 0.3) knobY = ty;
        knob.style.setProperty('--accent', getComputedStyle(g).getPropertyValue('--accent'));
        const dpr = devicePixelRatio || 1;
        knob.style.transform = `translateY(${(Math.round(knobY * dpr) / dpr).toFixed(2)}px)`;
        moving = Math.abs(ty - knobY) > 0.3;
      }
      knobShown = !!t;
      knob.classList.toggle('is-shown', knobShown);
      return moving;
    }

    // ── the line, drawn: cut straight across wherever a dot, a dash, the + or the house sits ──
    const CUT_GAP = 1.3 * MM, RADIUS = 0.55 * MM;
    let drawnArms = '', drawnLine = '';
    function drawLine() {
      const dpr = devicePixelRatio || 1;
      const snap = (v) => Math.round(v * dpr) / dpr;
      const b = root.getBoundingClientRect();
      if (!b.height) return;
      const lr = lineBox.getBoundingClientRect();
      const x = snap(lr.left - b.left);
      const w = Math.max(1 / dpr, snap(lr.width));
      const rect = (rx, y0, y1, rw, extra = '') => {
        const a = snap(y0), c = snap(y1);
        if (c - a < 1 / dpr) return '';
        return `<rect x="${rx}" y="${a}" width="${rw}" height="${c - a}" rx="${Math.min(RADIUS, rw / 2, (c - a) / 2)}"${extra}/>`;
      };
      const cuts = [];
      root.querySelectorAll('.sl-dot, .sl-dash, .sl-knob.is-shown, .sl-end, .sl-home').forEach((el) => {
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') return;
        const r = el.getBoundingClientRect();
        if (!r.height || !el.offsetHeight) return;
        const sub = el.closest('.sl-sub');
        const mid = r.top + r.height / 2;
        if (sub) {
          const s = sub.getBoundingClientRect();
          if (mid < s.top || mid > s.bottom || !s.height) return;
        }
        const k = el === knob ? r.height / el.offsetHeight : 1;
        const h = (parseFloat(cs.getPropertyValue('--cut-h')) || el.offsetHeight / MM) * MM * k;
        if (Number(cs.opacity) < 0.05) return;
        const half = h / 2 + CUT_GAP;
        cuts.push([mid - b.top - half, mid - b.top + half]);
      });
      cuts.sort((p, q) => p[0] - q[0]);
      let from = lr.top - b.top;
      const end = lr.bottom - b.top;
      let line = '';
      for (const [c0, c1] of cuts) {
        if (c1 <= from) continue;
        if (c0 >= end) break;
        if (c0 > from) line += rect(x, from, c0, w);
        from = Math.max(from, c1);
      }
      if (from < end) line += rect(x, from, end, w);
      let a = '';
      for (const arm of arms) {
        const r = arm.getBoundingClientRect();
        a += rect(snap(r.left - b.left), r.top - b.top, r.bottom - b.top, Math.max(1 / dpr, snap(r.width)), ` fill-opacity="${getComputedStyle(arm).opacity}"`);
      }
      const [gArm, gLine] = draw.children;
      if (a !== drawnArms) gArm.innerHTML = drawnArms = a;
      if (line !== drawnLine) gLine.innerHTML = drawnLine = line;
    }

    let until = 0, running = false;
    function kick(ms = 900) {
      until = performance.now() + ms;
      if (running) return;
      running = true;
      const tick = (now) => {
        const m1 = layout();
        const m2 = drawKnob();
        drawLine();
        if (m1 || m2 || now < until) requestAnimationFrame(tick);
        else { running = false; setTimeout(() => !running && (drawKnob(), drawLine()), 250); }
      };
      requestAnimationFrame(tick);
    }

    box.addEventListener('click', (e) => {
      const btn = e.target.closest('button.sl-gh');
      if (!btn) return;
      const id = btn.parentElement.dataset.slGroup;
      const was = active;
      active = String(active) === id ? null : id;
      if (String(was) !== String(active)) current = null;
      mark();
      opts.onToggle?.(active);
    });
    // the house: back to the app's start, every group shown in full again
    root.querySelector('.sl-home').addEventListener('click', () => { active = null; current = null; mark(); opts.onToggle?.(null); });
    box.addEventListener('scroll', () => kick(100), true);
    addEventListener('resize', () => kick(300));
    root.addEventListener('transitionend', () => kick(60));
    new ResizeObserver(() => kick(200)).observe(root);
    document.fonts?.ready.then(() => kick(300));

    const api = {
      el: root,
      top: root.querySelector('.sl-extra'),
      setGroups(g) { groups = g || []; render(); },
      set({ active: a, current: c } = {}) {
        const na = a == null ? null : String(a), nc = c == null ? null : String(c);
        if (na === active && nc === current) return;
        active = na;
        current = nc;
        mark();
      },
      get active() { return active; },
      refresh() { kick(400); },
      intro() { root.classList.add('is-intro'); setTimeout(() => root.classList.remove('is-intro'), 2000); kick(1600); },
    };
    if (opts.groups) api.setGroups(opts.groups);
    return api;
  }

  /* The menu as a drawer on a phone: the app shows it by putting a class on <body> (openClass). Behind it the page is
   * dimmed and blurred; a tap there, Escape, or following a link closes it.
   *   studioLine.drawer({ openClass: 'show-left', panel: el })                                                   */
  function drawer({ openClass, panel }) {
    if (!document.getElementById('studio-line-scrim-css')) {
      const st = document.createElement('style');
      st.id = 'studio-line-scrim-css';
      st.textContent = `.sl-scrim { position: fixed; inset: 0; z-index: 29; background: rgb(20 20 20 / .45); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px);
  opacity: 0; visibility: hidden; transition: opacity .3s, visibility 0s .3s; cursor: pointer; }
.sl-scrim.is-on { opacity: 1; visibility: visible; transition: opacity .3s; }`;
      document.head.appendChild(st);
    }
    const scrim = document.createElement('div');
    scrim.className = 'sl-scrim';
    scrim.setAttribute('aria-hidden', 'true');
    panel.before(scrim);
    const body = document.body;
    const close = () => body.classList.remove(openClass);
    const sync = () => scrim.classList.toggle('is-on', body.classList.contains(openClass) && getComputedStyle(panel).position === 'fixed');
    new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['class'] });
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && body.classList.contains(openClass)) close(); });
    addEventListener('resize', sync);
    sync();
    return { close };
  }

  window.studioLine = { mount, drawer };
})();
