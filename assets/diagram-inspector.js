(() => {
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const theme = () => document.documentElement.dataset.theme || (dark.matches ? 'dark' : 'light');
  const frames = [];

  function mount(figure) {
    const card = figure.querySelector('.diagram-frame');
    if (!card || card.dataset.mounted) return;
    card.dataset.mounted = '1';

    const src = card.dataset.embedSrc || figure.querySelector('figcaption a')?.href;
    if (!src) return;

    const frame = document.createElement('iframe');
    const url = new URL(src, location.href);
    url.searchParams.set('embed', '1');
    url.searchParams.set('theme', theme());

    frame.className = 'diagram-viewer';
    frame.title = card.querySelector('img')?.alt || '';
    frame.setAttribute('scrolling', 'no');

    frame.addEventListener('load', () => {
      const doc = frame.contentDocument;
      const page = doc?.querySelector('.sc-page');
      const api = frame.contentWindow?.diagramInspector;
      if (!page || !api) return;

      function fit() {
        const h = Math.ceil(page.getBoundingClientRect().height);
        if (h > 0) frame.style.height = h + 'px';
      }

      api.setTheme(theme(), false);
      fit();
      new ResizeObserver(fit).observe(page);
      figure.classList.add('diagram-ready');
      frames.push(frame);
    }, { once: true });

    frame.src = url.href;
    card.append(frame);
  }

  const figures = document.querySelectorAll('.e-content .diagram-figure');
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        mount(entry.target);
      }
    }, { rootMargin: '420px' });
    figures.forEach(figure => observer.observe(figure));
  } else {
    figures.forEach(mount);
  }

  function syncTheme() {
    const next = theme();
    const animate = document.documentElement.classList.contains('theme-switching');
    for (const frame of frames) {
      const api = frame.contentWindow?.diagramInspector;
      if (api?.setTheme) api.setTheme(next, animate);
      else if (frame.contentDocument) frame.contentDocument.documentElement.dataset.theme = next;
    }
  }

  new MutationObserver(syncTheme).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme']
  });
  dark.addEventListener('change', syncTheme);

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      frames.forEach(frame => frame.contentWindow?.diagramInspector?.clear());
    }
  });
})();
