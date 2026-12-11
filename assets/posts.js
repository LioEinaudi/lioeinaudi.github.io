(() => {
  const archive = document.querySelector('[data-posts-archive]');
  if (!archive) return;

  const buttons = Array.from(archive.querySelectorAll('[data-filter]'));
  const yearSections = Array.from(archive.querySelectorAll('.archive-year'));
  const statusEl = archive.querySelector('[data-filter-status]');
  const statusTextEl = archive.querySelector('[data-filter-status-text]');
  const resetBtn = archive.querySelector('[data-filter-reset]');
  const emptyEl = archive.querySelector('[data-archive-empty]');
  const yearNavItems = new Map();

  for (const navItem of document.querySelectorAll('[data-year-nav]')) {
    yearNavItems.set(navItem.dataset.yearNav, navItem);
  }

  const tocToggle = document.querySelector('.archive-side-nav .toc-toggle');
  if (tocToggle) {
    tocToggle.addEventListener('click', () => {
      tocToggle.setAttribute('aria-expanded', tocToggle.getAttribute('aria-expanded') === 'false' ? 'true' : 'false');
    });
  }

  const singular = archive.dataset.singular || 'post';
  const plural = archive.dataset.plural || 'posts';
  const statusTemplate = archive.dataset.statusTemplate || 'Showing {count} {unit} in {topic}';
  const langSwitch = document.querySelector('.site-nav .lang-switch');
  const baseLangHref = langSwitch ? langSwitch.getAttribute('href') : null;

  function formatUnit(count) {
    return count === 1 ? singular : plural;
  }

  function revealNode(node) {
    if (!node || !node.hasAttribute('data-reveal')) return;
    node.style.removeProperty('--reveal-delay');
    node.dataset.reveal = 'visible';
  }

  function updateLangSwitch(slug) {
    if (!langSwitch || !baseLangHref) return;
    try {
      const url = new URL(baseLangHref, location.origin);
      if (slug && slug !== 'all') {
        url.searchParams.set('topic', slug);
      } else {
        url.searchParams.delete('topic');
      }
      langSwitch.setAttribute('href', url.pathname + url.search + url.hash);
    } catch (error) {}
  }

  function applyFilter(requestedSlug, options) {
    const { updateUrl = false, revealImmediately = false } = options || {};
    const matchedButton = buttons.find(btn => btn.dataset.filter === requestedSlug);
    const activeSlug = matchedButton ? matchedButton.dataset.filter : 'all';

    for (const btn of buttons) {
      const active = btn.dataset.filter === activeSlug;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    }

    let totalVisible = 0;
    let visibleYearCount = 0;

    for (const section of yearSections) {
      const items = Array.from(section.querySelectorAll('.post-list > li'));
      const visibleItems = [];

      for (const item of items) {
        const matches = activeSlug === 'all' || item.dataset.topic === activeSlug;
        item.hidden = !matches;
        item.classList.remove('is-last-visible');
        if (matches) {
          visibleItems.push(item);
          if (revealImmediately) revealNode(item);
        }
      }

      const hasVisible = visibleItems.length > 0;
      section.hidden = !hasVisible;
      section.classList.remove('is-first-visible');

      const navItem = yearNavItems.get(section.dataset.year);
      if (navItem) {
        navItem.hidden = !hasVisible;
        if (!hasVisible) {
          const navLink = navItem.querySelector('a');
          if (navLink) {
            navLink.classList.remove('active');
            navLink.removeAttribute('aria-current');
          }
        }
      }

      if (hasVisible) {
        visibleYearCount += 1;
        totalVisible += visibleItems.length;
        if (visibleYearCount === 1) section.classList.add('is-first-visible');
        visibleItems[visibleItems.length - 1].classList.add('is-last-visible');
        if (revealImmediately) revealNode(section);

        const countEl = section.querySelector('[data-year-count]');
        if (countEl) {
          countEl.textContent = `${visibleItems.length} ${formatUnit(visibleItems.length)}`;
        }
      }
    }

    if (emptyEl) {
      emptyEl.hidden = totalVisible > 0;
    }

    if (statusEl && statusTextEl) {
      if (activeSlug === 'all') {
        statusEl.hidden = true;
      } else {
        const activeBtn = buttons.find(btn => btn.dataset.filter === activeSlug);
        const label = activeBtn ? (activeBtn.dataset.label || activeSlug) : activeSlug;
        statusTextEl.textContent = statusTemplate
          .replace('{count}', String(totalVisible))
          .replace('{unit}', formatUnit(totalVisible))
          .replace('{topic}', label);
        statusEl.hidden = false;
      }
    }

    updateLangSwitch(activeSlug);

    if (updateUrl && history.replaceState) {
      const url = new URL(location.href);
      if (activeSlug === 'all') {
        url.searchParams.delete('topic');
      } else {
        url.searchParams.set('topic', activeSlug);
      }
      if (url.hash && url.hash.startsWith('#year-')) {
        const target = document.getElementById(url.hash.slice(1));
        if (!target || target.hidden) url.hash = '';
      }
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    if (window.refreshScrollspy) {
      window.refreshScrollspy();
    }
  }

  for (const btn of buttons) {
    btn.addEventListener('click', () => {
      applyFilter(btn.dataset.filter, { updateUrl: true, revealImmediately: true });
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      applyFilter('all', { updateUrl: true, revealImmediately: true });
    });
  }

  const initialTopic = new URLSearchParams(location.search).get('topic');
  if (initialTopic) {
    applyFilter(initialTopic, { updateUrl: false, revealImmediately: true });
  }
})();
