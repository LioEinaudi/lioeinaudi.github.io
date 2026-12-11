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
      // If opened with a deep-link hash (e.g. /#projects), reveal everything through target right away.
      if (location.hash.length > 1) {
        try {
          const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (target) revealThrough(target);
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

      // Cascade above-the-fold blocks cleanly on first paint.
      requestAnimationFrame(() => {
        initialNodes.forEach((node, index) => {
          const step = Math.min(index * 75, 420);
          showNode(node, step);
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

        // Safety net: reveal any element already scrolled above the viewport.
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

      // Ultimate fail-safe so no above-the-fold or visible element can ever remain hidden.
      setTimeout(() => {
        for (const node of initialNodes) showNode(node, 0);
      }, 1200);
    }
  }

  // 2. Silky custom-eased smooth scroll for same-page hash links (Projects, TOC, anchors)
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

  function smoothScrollTo(target) {
    cancelScroll();
    revealThrough(target, !reducedMotion.matches);

    const style = getComputedStyle(target);
    const marginTop = parseFloat(style.scrollMarginTop) || 28;
    const rawTargetY = target.getBoundingClientRect().top + window.scrollY - marginTop;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const destY = Math.max(0, Math.min(rawTargetY, maxScroll));
    const startY = window.scrollY;
    const delta = destY - startY;

    if (Math.abs(delta) < 2 || reducedMotion.matches) {
      window.scrollTo(0, destY);
      return;
    }

    const duration = Math.min(780, Math.max(440, Math.abs(delta) * 0.55));
    const startTime = performance.now();
    // Temporarily disable native CSS scroll-behavior so per-frame scrollTo does not stutter.
    root.style.scrollBehavior = 'auto';

    function step(now) {
      const progress = Math.min(1, (now - startTime) / duration);
      window.scrollTo(0, startY + delta * easeOutQuint(progress));
      if (progress < 1) {
        activeAnimation = requestAnimationFrame(step);
      } else {
        activeAnimation = 0;
        root.style.scrollBehavior = '';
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
    smoothScrollTo(target);

    if (history.pushState) {
      history.pushState(null, '', url.hash);
    }
    // Preserve keyboard focus accessibility without snapping scroll.
    const hadTabIndex = target.hasAttribute('tabindex');
    if (!hadTabIndex) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
    if (!hadTabIndex) {
      target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
    }
  });
})();
