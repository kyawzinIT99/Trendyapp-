// Android's Back button: close the window on top first. Answers true when it closed something,
// so MainActivity knows whether to go back a screen instead.
(() => {
  const shown = (el) => el.getClientRects().length > 0;
  const top = [...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')].filter(shown).pop();
  const escape = (el) => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  if (!top) {
    const big = document.querySelector('.paint.is-expanded, .draw-studio.is-expanded');
    if (big) escape(big);
    return Boolean(big);
  }
  if (top.tagName === 'DIALOG') {
    if (top.dispatchEvent(new Event('cancel', { cancelable: true })) && top.open) top.close();
  } else {
    const close = top.querySelector('.em-close, [data-testid="play-close"]');
    if (close) close.click();
    else if (top.matches('.bs-vip-modal-backdrop')) top.click();
    else escape(top);
  }
  return true;
})();
