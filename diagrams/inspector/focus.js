(() => {
  // Only mount the compact editorial inspector when embedded inside a blog post (?embed=1).
  // Standalone pages keep SeeCode's native full explorer (search, path, lens, step, zoom) untouched.
  if (!document.body.classList.contains('sc-embed')) return;

  const svg = document.querySelector('.sc-stage .sc-svg');
  if (!svg) return;
  const stage = svg.parentElement;
  const figure = document.querySelector('.sc-figure');
  const graph = svg.querySelector('[data-sc-node]') !== null;
  const zh = document.documentElement.lang.startsWith('zh');

  const text = zh ? {
    nodes: '点击任意节点查看数据流',
    rows: '点击指标行查看调优详情',
    input: '输入',
    output: '输出',
    clear: '返回全图',
    zoom: '按原始尺寸查看',
    open: '全屏探索'
  } : {
    nodes: 'Click a node to inspect flow',
    rows: 'Click a metric row for details',
    input: 'Input',
    output: 'Output',
    clear: 'Show all',
    zoom: 'Toggle 1:1 original size',
    open: 'Explore'
  };

  const data = JSON.parse(document.querySelector('#diagram-io').textContent);
  const targets = Array.from(svg.querySelectorAll(graph ? '[data-sc-node]' : 'g[data-sc-tip]'));
  const nodeMap = new Map(targets.map(item => [item.dataset.scNode, item]));
  const edges = Array.from(svg.querySelectorAll('[data-from][data-to]'));
  const label = item => item.querySelector('.n-label, .c-cat').textContent.trim();

  // Build standalone URL without embed/theme params for the Explore link.
  const standaloneUrl = new URL(location.href);
  standaloneUrl.searchParams.delete('embed');
  standaloneUrl.searchParams.delete('theme');
  standaloneUrl.searchParams.delete('v');
  standaloneUrl.hash = '';

  // Top chrome bar
  const bar = document.createElement('div');
  bar.className = 'io-bar';
  bar.innerHTML =
    '<div class="io-status"><span class="io-dot" aria-hidden="true"></span><span class="io-title" aria-live="polite"></span></div>' +
    '<div class="io-actions">' +
    '<button class="io-btn io-clear" type="button" hidden></button>' +
    '<button class="io-btn io-zoom" type="button" aria-pressed="false" hidden>1:1</button>' +
    '<a class="io-btn io-open" target="_blank" rel="noopener"></a>' +
    '</div>';
  figure.before(bar);

  // Smoothly collapsible detail drawer below stage
  const drawer = document.createElement('section');
  drawer.className = 'io-drawer';
  drawer.setAttribute('aria-hidden', 'true');
  drawer.innerHTML = '<div class="io-drawer-inner"><div class="io-content"></div></div>';
  figure.after(drawer);

  const titleEl = bar.querySelector('.io-title');
  const clearButton = bar.querySelector('.io-clear');
  const zoomButton = bar.querySelector('.io-zoom');
  const openLink = bar.querySelector('.io-open');
  const drawerContent = drawer.querySelector('.io-content');

  clearButton.textContent = text.clear;
  zoomButton.title = text.zoom;
  zoomButton.setAttribute('aria-label', text.zoom);
  openLink.href = standaloneUrl.href;
  openLink.innerHTML = text.open + ' <span aria-hidden="true">↗</span>';

  const hint = graph ? text.nodes : text.rows;
  titleEl.textContent = hint;

  svg.setAttribute('role', 'group');
  svg.classList.add('sc-still-ui');

  // Helper: render text with `backtick` segments formatted as inline code pills safely.
  function appendRichText(parent, str) {
    const parts = String(str).split(/(`[^`]+`)/g);
    for (const part of parts) {
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = document.createElement('code');
        code.className = 'io-code';
        code.textContent = part.slice(1, -1);
        parent.append(code);
      } else if (part) {
        parent.append(document.createTextNode(part));
      }
    }
  }

  for (const item of targets) {
    item.setAttribute('role', 'button');
    item.setAttribute('tabindex', '0');
    item.setAttribute('aria-pressed', 'false');
    item.setAttribute('aria-label', graph ? label(item) : item.dataset.scTip);
    if (!graph) {
      const bounds = item.getBBox();
      const hit = document.createElementNS(svg.namespaceURI, 'rect');
      for (const [key, value] of Object.entries({
        x: bounds.x,
        y: bounds.y + bounds.height / 2 - 15,
        width: Math.max(bounds.width, svg.viewBox.baseVal.width - 32),
        height: 30,
        fill: 'transparent'
      })) {
        hit.setAttribute(key, value);
      }
      item.prepend(hit);
    }
  }

  // Gentle hover edge highlight handled in capture phase so SeeCode's default hover-dimming stays suppressed.
  function setHover(id) {
    if (!graph) return;
    for (const edge of edges) {
      const connected = !!id && (edge.dataset.from === id || edge.dataset.to === id);
      edge.classList.toggle('is-hover-edge', connected);
    }
  }

  let selected = null;
  const selector = graph ? '[data-sc-node]' : 'g[data-sc-tip]';

  function buildCard(heading, value, connections, isIncoming) {
    const card = document.createElement('div');
    card.className = 'io-card';
    const h3 = document.createElement('h3');
    h3.textContent = heading;
    const p = document.createElement('p');
    appendRichText(p, value);
    card.append(h3, p);
    if (connections.length > 0) {
      const chips = document.createElement('div');
      chips.className = 'io-chips';
      for (const [other, edgeText] of connections) {
        if (!other) continue;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'io-chip';
        const arrow = isIncoming ? '← ' : ' →';
        if (isIncoming) {
          chip.append(document.createTextNode(arrow + label(other)));
        } else {
          chip.append(document.createTextNode(label(other) + arrow));
        }
        if (edgeText) {
          const span = document.createElement('span');
          span.className = 'io-chip-edge';
          span.textContent = ' · ' + edgeText;
          chip.append(span);
        }
        chip.addEventListener('click', () => {
          other.focus({ preventScroll: true });
          select(other);
        });
        chips.append(chip);
      }
      card.append(chips);
    }
    return card;
  }

  function select(item) {
    selected = item;
    const id = item?.dataset.scNode;
    document.body.classList.toggle('io-focused', !!item);
    for (const edge of edges) edge.classList.remove('is-hover-edge');

    if (graph && window.SeeCode?.setFocus) {
      window.SeeCode.setFocus(id || null, { silent: true, camera: false });
    }
    for (const target of targets) {
      target.setAttribute('aria-pressed', String(target === item));
    }

    titleEl.textContent = item ? label(item) : hint;
    clearButton.hidden = !item;

    if (!item) {
      drawer.classList.remove('is-open');
      drawer.setAttribute('aria-hidden', 'true');
      return;
    }

    drawerContent.replaceChildren();

    if (!graph) {
      const rowKey = label(item);
      const info = data[rowKey];
      if (info) {
        const card = document.createElement('div');
        card.className = 'io-card';
        const strip = document.createElement('div');
        strip.className = 'io-metric-strip';

        const pair = document.createElement('span');
        pair.className = 'io-metric-pair';
        pair.innerHTML =
          '<span class="io-before"></span>' +
          '<span class="io-arrow" aria-hidden="true">→</span>' +
          '<span class="io-after"></span>';
        pair.querySelector('.io-before').textContent = info.before;
        pair.querySelector('.io-after').textContent = info.after;

        const badge = document.createElement('span');
        badge.className = 'io-delta-badge';
        badge.textContent = info.delta;

        strip.append(pair, badge);
        const note = document.createElement('p');
        note.className = 'io-metric-note';
        appendRichText(note, info.note);

        card.append(strip, note);
        drawerContent.append(card);
      }
    } else {
      const incoming = [];
      const outgoing = [];
      for (const edge of edges) {
        const edgeLabel = edge.querySelector('.e-label')?.textContent.trim() || '';
        if (edge.dataset.to === id) incoming.push([nodeMap.get(edge.dataset.from), edgeLabel]);
        if (edge.dataset.from === id) outgoing.push([nodeMap.get(edge.dataset.to), edgeLabel]);
      }
      const grid = document.createElement('div');
      grid.className = 'io-fields';
      grid.append(
        buildCard('← ' + text.input, data[id].input, incoming, true),
        buildCard(text.output + ' →', data[id].output, outgoing, false)
      );
      drawerContent.append(grid);
    }

    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
  }

  function reset(restoreFocus) {
    if (!selected) return;
    const previous = selected;
    select(null);
    if (restoreFocus) previous.focus({ preventScroll: true });
  }

  clearButton.addEventListener('click', () => reset(true));

  function activate(event, item) {
    event.preventDefault();
    event.stopImmediatePropagation();
    item.focus({ preventScroll: true });
    select(item === selected ? null : item);
  }

  stage.addEventListener('click', event => {
    const item = event.target.closest(selector);
    if (item) activate(event, item);
    else if (selected) reset(false);
  }, true);

  document.addEventListener('keydown', event => {
    const item = event.target.closest(selector);
    if (item && (event.key === 'Enter' || event.key === ' ')) activate(event, item);
    if (event.key === 'Escape' && selected) {
      event.preventDefault();
      event.stopImmediatePropagation();
      reset(true);
    }
  }, true);

  // Stop SeeCode's default hover-focus hijacking inside embed so hover stays calm and click drives focus.
  for (const kind of ['pointerenter', 'mouseenter', 'focus']) {
    svg.addEventListener(kind, event => {
      if (!event.target.matches(selector)) return;
      if (graph && kind === 'pointerenter' && !selected) {
        setHover(event.target.dataset.scNode);
      }
      event.stopPropagation();
    }, true);
  }
  if (graph) {
    svg.addEventListener('pointerleave', event => {
      if (event.target.matches(selector) && !selected) setHover(null);
    }, true);
  }

  // Fit sizing + optional 1:1 toggle
  const { width, height } = svg.viewBox.baseVal;
  stage.style.setProperty('--natural-width', width + 'px');
  stage.style.setProperty('--fit-width', Math.round(460 * width / height) + 'px');

  function checkZoomVisibility() {
    const innerWidth = stage.clientWidth - 36;
    zoomButton.hidden = innerWidth >= width - 4 && !stage.classList.contains('io-zoomed');
  }

  zoomButton.addEventListener('click', () => {
    zoomButton.setAttribute('aria-pressed', String(stage.classList.toggle('io-zoomed')));
    if (!stage.classList.contains('io-zoomed')) stage.scrollLeft = 0;
    checkZoomVisibility();
  });

  new ResizeObserver(checkZoomVisibility).observe(stage);
  checkZoomVisibility();

  window.diagramInspector = {
    clear: () => reset(false),
    setTheme: (nextTheme, animate) => {
      if (animate) {
        document.body.classList.add('theme-switching');
        clearTimeout(window.__ioThemeTimer);
        window.__ioThemeTimer = setTimeout(() => document.body.classList.remove('theme-switching'), 350);
      }
      document.documentElement.dataset.theme = nextTheme;
    }
  };
})();
