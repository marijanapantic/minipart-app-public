(() => {
  'use strict';
  const reader = document.getElementById('brochure-reader');
  if (!reader || !window.St?.PageFlip) return;
  const book = reader.querySelector('.brochure-book');
  const stage = reader.querySelector('.brochure-stage');
  const pages = [...book.querySelectorAll('.brochure-sheet')];
  const fallback = book.cloneNode(true);
  const toolbar = reader.querySelector('.brochure-toolbar');
  const status = document.getElementById('brochure-page-status');
  const toc = document.getElementById('brochure-toc');
  const tocToggle = document.getElementById('brochure-toc-toggle');
  const hint = document.querySelector('.brochure-hint');
  const previous = reader.querySelector('[data-direction="-1"]');
  const next = reader.querySelector('[data-direction="1"]');
  const narrow = window.matchMedia('(max-width: 620px)');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const zoomIn = document.getElementById('brochure-zoom-in');
  const zoomOut = document.getElementById('brochure-zoom-out');
  const fullscreen = document.getElementById('brochure-fullscreen');
  let flipbook;
  let zoom = 100;
  let resizing = false;

  // Page position belongs to StPageFlip; all controls derive their state from it.
  const visiblePages = () => {
    const index = flipbook.getCurrentPageIndex();
    return flipbook.getOrientation() === 'portrait' || index === 0 || index === pages.length - 1
      ? [index] : [index, index + 1];
  };
  const sync = () => {
    if (!flipbook || resizing) return;
    const visible = visiblePages();
    const first = visible[0];
    const last = visible[visible.length - 1];
    status.textContent = `${first + 1}${last !== first ? `–${last + 1}` : ''} / ${pages.length}`;
    stage.setAttribute('aria-label', visible.map(index => `${reader.dataset.pageLabel} ${index + 1}: ${pages[index].dataset.title}`).join('; '));
    previous.disabled = first === 0;
    next.disabled = last === pages.length - 1;
    [...toc.children].forEach((button, index) => button.setAttribute('aria-current', String(visible.includes(index))));
  };
  const turn = direction => {
    if (flipbook.getState() !== 'read') return;
    if (direction < 0 ? previous.disabled : next.disabled) return;
    if (reducedMotion.matches) {
      if (direction < 0) flipbook.turnToPrevPage();
      else flipbook.turnToNextPage();
    } else if (direction < 0) flipbook.flipPrev();
    else flipbook.flipNext();
  };
  const resize = () => {
    if (!flipbook || flipbook.getState() !== 'read') return;
    const index = flipbook.getCurrentPageIndex();
    const columns = narrow.matches ? 1 : 2;
    const viewportHeight = window.innerHeight;
    const fullscreenActive = document.fullscreenElement === reader;
    // Let the inline reader grow proportionally with its column. Only fullscreen
    // needs to fit both the complete book and toolbar inside the viewport.
    const columnWidth = (stage.clientWidth - 32) / columns;
    const availableHeight = Math.max(1, viewportHeight - toolbar.offsetHeight - 32);
    const fittedWidth = fullscreenActive
      ? Math.min(columnWidth, availableHeight * 1132 / 1600)
      : columnWidth;
    const width = Math.max(1, fittedWidth * zoom / 100);
    const height = width * 1600 / 1132;
    book.parentElement.style.width = `${Math.max(stage.clientWidth, width * columns + 32)}px`;
    const settings = flipbook.getSettings();
    // Desktop spreads must not collapse because of fractional pixel rounding.
    settings.usePortrait = narrow.matches;
    settings.width = width;
    settings.height = height;
    book.style.width = `${width * columns}px`;
    book.style.height = `${height}px`;
    resizing = true;
    flipbook.update();
    flipbook.turnToPage(index);
    resizing = false;
    sync();
  };
  try {
    reader.classList.add('is-flipbook');
    // The visual library clones pages during animation. Expose one description
    // through the stage instead of announcing hidden and duplicated images.
    book.setAttribute('aria-hidden', 'true');
    pages.forEach(page => { page.querySelector('img').loading = 'eager'; });
    flipbook = new window.St.PageFlip(book, {
      width: 400, height: 400 * 1600 / 1132, size: 'fixed',
      autoSize: false, showCover: true, usePortrait: narrow.matches,
      mobileScrollSupport: true, disableFlipByClick: false,
      showPageCorners: !reducedMotion.matches, flippingTime: 650,
      maxShadowOpacity: 0.22,
    });
    flipbook.on('flip', sync);
    flipbook.on('changeOrientation', sync);
    flipbook.on('changeState', event => { if (event.data === 'read') requestAnimationFrame(resize); });
    flipbook.loadFromHTML(pages);
    resize();
  } catch (error) {
    book.replaceWith(fallback);
    reader.classList.remove('is-flipbook');
    console.warn('Brochure flipbook unavailable; showing static pages.', error);
    return;
  }

  pages.forEach((page, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = `${index + 1}. ${page.dataset.title}`;
    button.addEventListener('click', () => {
      if (flipbook.getState() !== 'read') return;
      flipbook.turnToPage(index);
      toc.hidden = true;
      tocToggle.setAttribute('aria-expanded', 'false');
      stage.focus({ preventScroll: true });
    });
    toc.append(button);
  });
  tocToggle.addEventListener('click', () => {
    toc.hidden = !toc.hidden;
    tocToggle.setAttribute('aria-expanded', String(!toc.hidden));
  });
  previous.addEventListener('click', () => turn(-1));
  next.addEventListener('click', () => turn(1));
  reader.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !toc.hidden) {
      toc.hidden = true;
      tocToggle.setAttribute('aria-expanded', 'false');
      tocToggle.focus();
    }
    if (![reader, stage].includes(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      turn(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  // Handle touch direction before the library sees it: native vertical scroll
  // must never be interpreted as a page turn, including after the book moves.
  let touchStart;
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) {
    book.addEventListener(type, event => {
      event.stopPropagation();
      if (type === 'touchstart') {
        const touch = event.changedTouches[0];
        touchStart = event.touches.length === 1 ? { x: touch.clientX, y: touch.clientY } : null;
      }
      if (type === 'touchend' && touchStart) {
        const end = event.changedTouches[0];
        const dx = end.clientX - touchStart.x;
        const dy = end.clientY - touchStart.y;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) turn(dx < 0 ? 1 : -1);
        else if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
          const bounds = book.getBoundingClientRect();
          const relative = (end.clientX - bounds.left) / bounds.width;
          if (relative < 0.2 || relative > 0.8) turn(relative < 0.2 ? -1 : 1);
        }
        touchStart = null;
      }
      if (type === 'touchcancel' || event.touches.length > 1) touchStart = null;
    }, { capture: true, passive: true });
  }
  book.addEventListener('mousedown', event => {
    if (reducedMotion.matches || event.sourceCapabilities?.firesTouchEvents) event.stopPropagation();
  }, true);
  book.addEventListener('click', event => {
    if (!reducedMotion.matches || event.sourceCapabilities?.firesTouchEvents) return;
    const bounds = book.getBoundingClientRect();
    const relative = (event.clientX - bounds.left) / bounds.width;
    if (relative < 0.2 || relative > 0.8) turn(relative < 0.2 ? -1 : 1);
  });
  reducedMotion.addEventListener('change', () => {
    flipbook.getSettings().showPageCorners = !reducedMotion.matches && zoom === 100;
  });
  const setZoom = delta => {
    if (flipbook.getState() !== 'read') return;
    zoom = Math.min(200, Math.max(100, zoom + delta));
    reader.style.setProperty('--brochure-zoom', `${zoom}%`);
    reader.classList.toggle('is-zoomed', zoom > 100);
    flipbook.getSettings().showPageCorners = !reducedMotion.matches && zoom === 100;
    document.getElementById('brochure-zoom-status').textContent = `${zoom}%`;
    zoomOut.disabled = zoom === 100;
    zoomIn.disabled = zoom === 200;
    hint.textContent = zoom > 100
      ? reader.dataset.zoomHint
      : reader.dataset.hint;
    resize();
  };
  zoomOut.addEventListener('click', () => setZoom(-25));
  zoomIn.addEventListener('click', () => setZoom(25));
  if (document.fullscreenEnabled && reader.requestFullscreen) {
    fullscreen.hidden = false;
    fullscreen.addEventListener('click', async () => {
      const feedback = reader.querySelector('.brochure-reader-feedback');
      feedback.hidden = true;
      try {
        if (document.fullscreenElement === reader) await document.exitFullscreen();
        else await reader.requestFullscreen();
      } catch {
        feedback.textContent = reader.dataset.fullscreenError;
        feedback.hidden = false;
      }
    });
    document.addEventListener('fullscreenchange', () => {
      const active = document.fullscreenElement === reader;
      fullscreen.setAttribute('aria-pressed', String(active));
      fullscreen.setAttribute('aria-label', active ? reader.dataset.fullscreenExit : reader.dataset.fullscreenLabel);
      resize();
    });
  }
  new ResizeObserver(resize).observe(stage);
  narrow.addEventListener('change', resize);
  window.addEventListener('resize', resize);
  toolbar.hidden = false;
  hint.hidden = false;
  sync();
  setZoom(0);
})();
