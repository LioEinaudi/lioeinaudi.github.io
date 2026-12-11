(() => {
  const root = document.documentElement;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // 1. Staggered block-by-block reveal
  const revealNodes = Array.from(document.querySelectorAll('[data-reveal]'));

  function showNode(node, delayMs) {
    if (node.dataset.reveal === 'visible') return;
    if (delayMs > 0) {
      node.style.setProperty('--reveal-delay', delayMs + 'ms');
    } else {
      node.style.removeProperty('--reveal-delay');
    }
    node.dataset.reveal = 'visible';
  }

  function revealAllImmediately() {
    for (const node of revealNodes) showNode(node, 0);
  }

  function revealThrough(target, staggerTarget) {
    if (!target) return;
    const targetTop = target.getBoundingClientRect().top + window.scrollY;
    let targetIndex = 0;
    for (const node of revealNodes) {
      const insideTarget = node === target || target.contains(node);
      if (insideTarget) {
        showNode(node, staggerTarget ? Math.min(120 + targetIndex * 70, 360) : 0);
        targetIndex += 1;
        continue;
      }
      const nodeTop = node.getBoundingClientRect().top + window.scrollY;
      if (nodeTop < targetTop) {
        showNode(node, 0);
      }
    }
  }

  if (revealNodes.length > 0) {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) {
      revealAllImmediately();
    } else {
      if (location.hash.length > 1) {
        try {
          const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (target) revealThrough(target, false);
        } catch (error) {}
      }

      const initialNodes = [];
      const deferredNodes = [];
      const fold = window.innerHeight * 0.96;

      for (const node of revealNodes) {
        if (node.dataset.reveal === 'visible') continue;
        const rect = node.getBoundingClientRect();
        if (rect.top < fold) {
          initialNodes.push(node);
        } else {
          deferredNodes.push(node);
        }
      }

      requestAnimationFrame(() => {
        initialNodes.forEach((node, index) => {
          showNode(node, Math.min(index * 75, 420));
        });
      });

      if (deferredNodes.length > 0) {
        const observer = new IntersectionObserver(
          entries => {
            const entering = entries
              .filter(entry => entry.isIntersecting)
              .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);

            entering.forEach((entry, idx) => {
              showNode(entry.target, Math.min(idx * 70, 280));
              observer.unobserve(entry.target);
            });
          },
          { threshold: 0.06, rootMargin: '0px 0px -36px 0px' }
        );

        for (const node of deferredNodes) observer.observe(node);

        window.addEventListener(
          'scroll',
          () => {
            for (const node of deferredNodes) {
              if (node.dataset.reveal !== 'visible' && node.getBoundingClientRect().top < window.innerHeight) {
                showNode(node, 0);
                observer.unobserve(node);
              }
            }
          },
          { passive: true }
        );
      }

      window.addEventListener('pageshow', event => {
        if (event.persisted) revealAllImmediately();
      });

      setTimeout(() => {
        for (const node of initialNodes) showNode(node, 0);
      }, 1200);
    }
  }

  // 2. Deterministic sidebar & TOC scrollspy + back-to-top visibility
  let spyGroups = [];
  let spyRaf = 0;

  function collectSpyGroups() {
    spyGroups = [];
    for (const list of document.querySelectorAll('[data-scrollspy]')) {
      const items = [];
      for (const link of list.querySelectorAll('a[href^="#"]')) {
        const raw = link.getAttribute('href').slice(1);
        if (!raw) continue;
        let id = raw;
        try { id = decodeURIComponent(raw); } catch (error) {}
        const target = document.getElementById(id);
        if (target && !target.hidden) items.push({ link, target, id });
      }
      if (items.length > 0) spyGroups.push({ list, items });
    }
  }

  function updateScrollspy() {
    spyRaf = 0;
    const atTop = window.scrollY < 48;
    const atBottom =
      window.scrollY > 48 &&
      window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24;

    for (const group of spyGroups) {
      let active = group.items[0];
      if (atBottom) {
        active = group.items[group.items.length - 1];
      } else if (!atTop) {
        for (const item of group.items) {
          if (item.target.getBoundingClientRect().top <= 148) {
            active = item;
          }
        }
      }

      for (const item of group.items) {
        const isCurrent = item === active;
        const wasCurrent = item.link.classList.contains('active');
        if (isCurrent !== wasCurrent) {
          item.link.classList.toggle('active', isCurrent);
          if (isCurrent) {
            item.link.setAttribute('aria-current', 'location');
            // Keep active pill gently visible in horizontal mobile bar without scrolling the page.
            if (group.list.scrollWidth > group.list.clientWidth + 4) {
              const targetLeft =
                item.link.offsetLeft - group.list.clientWidth / 2 + item.link.clientWidth / 2;
              group.list.scrollTo({ left: Math.max(0, targetLeft), behavior: reducedMotion.matches ? 'auto' : 'smooth' });
            }
          } else {
            item.link.removeAttribute('aria-current');
          }
        }
      }
    }

    const showBackTop = window.scrollY > 320;
    for (const btn of document.querySelectorAll('[data-back-top]')) {
      btn.classList.toggle('is-visible', showBackTop);
    }
  }

  function scheduleScrollspy() {
    if (spyRaf) return;
    spyRaf = requestAnimationFrame(updateScrollspy);
  }

  window.refreshScrollspy = () => {
    collectSpyGroups();
    updateScrollspy();
  };

  window.refreshScrollspy();
  window.addEventListener('scroll', scheduleScrollspy, { passive: true });
  window.addEventListener('resize', scheduleScrollspy);

  // 3. Silky custom-eased smooth scroll for same-page hash links (Sidebar, Projects, TOC, anchors)
  let activeAnimation = 0;

  function cancelScroll() {
    if (!activeAnimation) return;
    cancelAnimationFrame(activeAnimation);
    activeAnimation = 0;
    root.style.scrollBehavior = '';
  }

  function normalizePath(path) {
    return path.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  }

  function easeOutQuint(t) {
    return 1 - Math.pow(1 - t, 5);
  }

  function smoothScrollTo(target, id) {
    cancelScroll();
    revealThrough(target, !reducedMotion.matches);

    let destY = 0;
    if (id !== 'top') {
      const style = getComputedStyle(target);
      const marginTop = parseFloat(style.scrollMarginTop) || 56;
      const rawTargetY = target.getBoundingClientRect().top + window.scrollY - marginTop;
      const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      destY = Math.max(0, Math.min(rawTargetY, maxScroll));
    }

    const startY = window.scrollY;
    const delta = destY - startY;

    if (Math.abs(delta) < 2 || reducedMotion.matches) {
      window.scrollTo(0, destY);
      scheduleScrollspy();
      return;
    }

    const duration = Math.min(780, Math.max(440, Math.abs(delta) * 0.55));
    const startTime = performance.now();
    root.style.scrollBehavior = 'auto';

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      window.scrollTo(0, startY + delta * easeOutQuint(progress));
      if (progress < 1) {
        activeAnimation = requestAnimationFrame(step);
      } else {
        activeAnimation = 0;
        root.style.scrollBehavior = '';
        scheduleScrollspy();
      }
    }

    activeAnimation = requestAnimationFrame(step);
  }

  window.addEventListener('wheel', cancelScroll, { passive: true });
  window.addEventListener('touchstart', cancelScroll, { passive: true });
  window.addEventListener('keydown', event => {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) {
      cancelScroll();
    }
  });

  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    const link = event.target.closest('a[href]');
    if (!link || link.target === '_blank' || link.hasAttribute('download')) return;

    let url;
    try {
      url = new URL(link.href, location.href);
    } catch (error) {
      return;
    }

    if (url.origin !== location.origin || !url.hash || url.hash === '#') return;
    if (normalizePath(url.pathname) !== normalizePath(location.pathname)) return;

    let id;
    try {
      id = decodeURIComponent(url.hash.slice(1));
    } catch (error) {
      return;
    }
    const target = document.getElementById(id);
    if (!target) return;

    event.preventDefault();

    // Collapse mobile TOC drawer neatly after selecting a section.
    const tocToggle = link.closest('.toc')?.querySelector('.toc-toggle');
    if (tocToggle && tocToggle.getAttribute('aria-expanded') === 'true') {
      tocToggle.setAttribute('aria-expanded', 'false');
    }

    smoothScrollTo(target, id);

    if (history.pushState) {
      history.pushState(null, '', id === 'top' ? location.pathname : url.hash);
    }
    if (id !== 'top') {
      const hadTabIndex = target.hasAttribute('tabindex');
      if (!hadTabIndex) target.setAttribute('tabindex', '-1');
      target.focus({ preventScroll: true });
      if (!hadTabIndex) {
        target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
      }
    }
  });
})();
