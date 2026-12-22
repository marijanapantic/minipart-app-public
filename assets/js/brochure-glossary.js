(() => {
  'use strict';
  const glossary = document.getElementById('brochure-glossary');
  const dialog = document.getElementById('brochure-glossary-dialog');
  const toggle = document.querySelector('.brochure-glossary-toggle');
  if (!glossary || !dialog || !toggle || typeof dialog.showModal !== 'function') return;

  // Move the original glossary, rather than maintaining duplicate content.
  // Without JavaScript or dialog support it remains readable in the page.
  const anchor = document.createComment('Glossary desktop position');
  glossary.before(anchor);
  const mobile = window.matchMedia('(max-width: 950px)');
  const close = () => dialog.close();
  const syncLayout = () => {
    const wasOpen = dialog.open;
    if (wasOpen) close();
    toggle.hidden = !mobile.matches;
    if (mobile.matches) dialog.append(glossary);
    else {
      anchor.after(glossary);
      if (wasOpen) {
        const title = glossary.querySelector('h2');
        title.tabIndex = -1;
        title.focus({ preventScroll: true });
      }
    }
  };
  toggle.addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    toggle.setAttribute('aria-expanded', 'true');
    document.documentElement.classList.add('brochure-glossary-open');
  });
  dialog.querySelector('.brochure-glossary-close').addEventListener('click', close);
  dialog.addEventListener('close', () => {
    toggle.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('brochure-glossary-open');
  });
  dialog.addEventListener('click', event => {
    const bounds = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) close();
  });
  mobile.addEventListener('change', syncLayout);
  syncLayout();
})();
