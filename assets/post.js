(() => {
  const content = document.querySelector('.e-content');
  if (!content) return;

  // Native fragment links also work when copying is unavailable.
  for (const heading of content.querySelectorAll('h2[id], h3[id]')) {
    const anchor = document.createElement('a');
    anchor.className = 'heading-anchor';
    anchor.href = '#' + encodeURIComponent(heading.id);
    anchor.setAttribute('aria-label', content.dataset.anchor + ' · ' + heading.textContent);
    anchor.addEventListener('click', event => {
      if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && navigator.clipboard) {
        navigator.clipboard.writeText(anchor.href).catch(() => {});
      }
    });
    heading.append(anchor);
  }

  for (const code of content.querySelectorAll('pre > code')) {
    const pre = code.parentElement;
    const source = code.closest('[class*="language-"]');
    const languageClass = source && Array.from(source.classList).find(name => name.startsWith('language-'));
    const language = document.createElement('span');
    language.textContent = languageClass ? languageClass.slice(9) : '';
    const bar = document.createElement('div');
    bar.className = 'code-bar';
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = content.dataset.copy;
    button.setAttribute('aria-live', 'polite');
    let reset;
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
      } catch {
        // With clipboard permission disabled, select the code for manual copying.
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        if (!document.execCommand('copy')) return;
        selection.removeAllRanges();
      }
      button.textContent = content.dataset.copied;
      button.classList.add('copied');
      clearTimeout(reset);
      reset = setTimeout(() => {
        button.textContent = content.dataset.copy;
        button.classList.remove('copied');
      }, 1800);
    });
    bar.append(language, button);
    pre.before(bar);
  }

  const progress = document.querySelector('.reading-progress');
  let pending = false;
  function updateProgress() {
    const bounds = content.getBoundingClientRect();
    const distance = Math.max(1, bounds.height - innerHeight);
    const fraction = bounds.bottom <= innerHeight ? 1 : Math.max(0, Math.min(1, -bounds.top / distance));
    progress.style.transform = 'scaleX(' + fraction + ')';
    pending = false;
  }
  function scheduleProgress() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(updateProgress);
  }
  window.addEventListener('scroll', scheduleProgress, { passive: true });
  window.addEventListener('resize', scheduleProgress);
  if ('ResizeObserver' in window) new ResizeObserver(scheduleProgress).observe(content);
  scheduleProgress();
})();
