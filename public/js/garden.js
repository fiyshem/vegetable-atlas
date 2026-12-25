(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const dialog = (className, label) => {
    const d = el('dialog', { className });
    d.setAttribute('aria-label', label);
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    document.body.append(d);
    return d;
  };

  // Ctrl/Cmd+K palette
  const palette = dialog('palette', 'Search vegetables');
  const input = el('input', { type: 'search', placeholder: 'Search vegetables', autocomplete: 'off' });
  input.setAttribute('aria-label', 'Search vegetables');
  const list = el('div');
  list.setAttribute('aria-live', 'polite');
  palette.append(input, list);
  let timer, request = 0;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const id = ++request;
    timer = setTimeout(async () => {
      const q = input.value.trim();
      if (q.length < 2) return list.replaceChildren();
      try {
        const res = await fetch(`/api/vegetables?q=${encodeURIComponent(q)}&limit=8`);
        if (!res.ok) throw new Error('failed');
        const { results } = await res.json();
        if (id !== request) return;
        list.replaceChildren(...results.map(r => el('a', { href: r.url, textContent: `${r.name} (${r.scientificName || r.group})` })));
        if (!results.length) list.textContent = 'No matching vegetable. Try a shorter name.';
      } catch (_) { list.textContent = 'Search is unavailable. Try again.'; }
    }, 160);
  });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); location.href = $('a', list)?.href || `/search?q=${encodeURIComponent(input.value)}`; } });
  const openPalette = () => { if (!palette.open) palette.showModal(); input.select(); };
  $$('[data-open-palette]').forEach(b => b.addEventListener('click', openPalette));
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openPalette(); } });

  // Side-drawer quick preview
  const drawer = dialog('drawer-preview', 'Quick preview');
  $$('.fruit-card').forEach(card => {
    const img = $('img', card), link = $('h3 a', card);
    if (!img || !link) return;
    const b = el('button', { type: 'button', className: 'preview-button', textContent: 'Quick preview' });
    b.setAttribute('aria-label', `Quick preview of ${link.textContent}`);
    b.addEventListener('click', () => {
      const close = el('button', { type: 'button', className: 'preview-button', textContent: 'Close' });
      close.addEventListener('click', () => drawer.close());
      drawer.replaceChildren(close, el('img', { src: img.currentSrc || img.src, alt: img.alt }), el('h2', { textContent: link.textContent }),
        ...$$('.card-meta, .scientific-name, .card-parent, .card-summary', card).map(n => el('p', { textContent: n.textContent })),
        el('a', { href: link.href, textContent: 'Open full profile' }));
      drawer.showModal();
    });
    card.append(b);
  });

  const photo = $('.profile-image-frame img');
  if (photo) {
    const zoom = () => {
      const close = el('button', { type: 'button', className: 'preview-button', textContent: 'Close' });
      close.addEventListener('click', () => drawer.close());
      drawer.replaceChildren(close, el('img', { src: photo.currentSrc || photo.src, alt: photo.alt }));
      drawer.showModal();
    };
    photo.tabIndex = 0;
    photo.setAttribute('role', 'button');
    photo.addEventListener('click', zoom);
    photo.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); zoom(); } });
  }

  // Profile contents tabs and reading progress
  const article = $('.profile-article');
  if (article) {
    const nav = el('nav', { className: 'profile-toc' });
    nav.setAttribute('aria-label', 'On this page');
    $$('.profile-section h2', article).forEach((h, i) => {
      const s = h.closest('section');
      s.id ||= `part-${i + 1}`;
      nav.append(el('a', { href: `#${s.id}`, textContent: h.textContent }));
    });
    article.prepend(nav);
  }
  if (/^\/(vegetable|guide)\//.test(location.pathname)) {
    const bar = el('div', { className: 'read-progress' });
    document.body.append(bar);
    addEventListener('scroll', () => { const max = document.documentElement.scrollHeight - innerHeight; bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`; }, { passive: true });
  }

  // Catalogue: grid/list and mobile filters
  const grid = $('.directory-grid');
  if (grid) {
    const b = el('button', { type: 'button', className: 'preview-button', textContent: 'Show as list' });
    b.addEventListener('click', () => { b.textContent = grid.classList.toggle('list-view') ? 'Show as grid' : 'Show as list'; });
    grid.before(b);
  }
  const panel = $('.filter-panel');
  if (panel) {
    const b = el('button', { type: 'button', className: 'filter-open', textContent: 'Filters and sorting' });
    panel.classList.add('collapsed');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', () => b.setAttribute('aria-expanded', String(!panel.classList.toggle('collapsed'))));
    panel.before(b);
  }

  // Glossary instant filter
  const gloss = $('.glossary-hero input[type=search]');
  if (gloss) gloss.addEventListener('input', () => {
    const q = gloss.value.trim().toLowerCase();
    $$('.glossary-row').forEach(r => { r.hidden = !r.textContent.toLowerCase().includes(q); });
  });

  // Regions: continent chips
  const regions = $('.region-grid');
  if (regions) {
    const areas = [['All origins', /./], ['Americas', /america|mexic|andes|caribbean|peru/i], ['Europe', /europe|mediterranean|caucasus/i], ['Africa', /africa|mediterranean|ethiopia/i], ['Asia', /asia|china|india|japan|middle east|himalay|persia/i], ['Oceania', /oceania|australia|zealand|pacific|guinea/i]];
    const cards = $$('.region-card', regions), bar = el('div', { className: 'chips' });
    areas.forEach(([name, test], i) => {
      const b = el('button', { type: 'button', textContent: name });
      b.setAttribute('aria-pressed', String(!i));
      b.addEventListener('click', () => {
        $$('button', bar).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        cards.forEach(c => { c.hidden = i > 0 && !test.test($('h3', c).textContent); });
      });
      bar.append(b);
    });
    regions.before(bar);
  }

  // Signature diagram: which part of the plant do you eat?
  const anchor = location.pathname === '/' ? $('.featured-section') : location.pathname === '/vegetable-science' ? $('#mainContent .section-block') : null;
  if (anchor) {
    const parts = [['Root', 'Stores food below ground.', ['Carrot', 'Radish', 'Beetroot']], ['Stem', 'Carries water and sugars.', ['Asparagus', 'Kohlrabi', 'Potato']], ['Leaf', 'Where most photosynthesis happens.', ['Spinach', 'Lettuce', 'Kale']], ['Flower', 'Eaten as buds, before they open.', ['Broccoli', 'Cauliflower', 'Artichoke']], ['Fruit', 'Botanically a fruit because it holds the seeds.', ['Tomato', 'Pumpkin', 'Okra']]];
    const s = el('section', { className: 'section-block' });
    s.innerHTML = '<div class="section-heading-row"><h2>Which part are you eating?</h2></div><div class="plant"><svg viewBox="0 0 300 360" role="img" aria-label="Simplified plant with root, stem, leaf, flower and fruit"><path data-part="0" d="M135 250H165L150 345Z" fill="#d9590f"/><rect data-part="1" x="144" y="90" width="12" height="160" fill="#5d7c2f"/><path data-part="2" d="M145 190Q60 200 45 130Q125 120 145 190ZM155 215Q240 225 260 160Q180 145 155 215Z" fill="#12433f"/><circle data-part="3" cx="150" cy="66" r="34" fill="#d9a400"/><circle data-part="4" cx="200" cy="128" r="24" fill="#8e1f4b"/><path d="M20 250H280" stroke="#241c17" stroke-width="3"/></svg><div><div class="chips"></div><p aria-live="polite"></p><p class="examples"></p></div></div>';
    const choose = i => {
      $$('[data-part]', s).forEach(p => p.classList.toggle('on', Number(p.dataset.part) === i));
      $$('.chips button', s).forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
      $('p[aria-live]', s).textContent = parts[i][1];
      $('.examples', s).replaceChildren(...parts[i][2].flatMap(n => [el('a', { href: `/search?q=${encodeURIComponent(n)}`, textContent: n }), ' \u00a0 ']));
    };
    parts.forEach(([name], i) => { const b = el('button', { type: 'button', textContent: name }); b.addEventListener('click', () => choose(i)); $('.chips', s).append(b); });
    $$('[data-part]', s).forEach(p => p.addEventListener('click', () => choose(Number(p.dataset.part))));
    anchor.before(s);
    choose(0);
  }
})();
