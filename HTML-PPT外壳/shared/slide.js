// 每页共用：把翻页键转发给 deck 外壳；交互页可申请保留焦点。
(function () {
  const inParent = window.parent && window.parent !== window;
  function isTyping(t) { return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
  document.addEventListener('keydown', function (e) {
    if (!inParent || isTyping(e.target)) return;
    if (window.SLIDE_KEYS_CAPTURED && window.SLIDE_KEYS_CAPTURED(e)) return;
    if (['ArrowRight', 'ArrowLeft', 'PageDown', 'PageUp', 'Escape'].includes(e.key)) {
      e.preventDefault();
      window.parent.postMessage({ type: 'deck-key', key: e.key }, '*');
    }
  });
  window.deckHold = function (on) { if (inParent) window.parent.postMessage({ type: 'deck-hold', on: !!on }, '*'); };
  document.addEventListener('focusin', function (e) { if (isTyping(e.target)) window.deckHold(true); });
  document.addEventListener('focusout', function (e) { if (isTyping(e.target)) window.deckHold(false); });
})();
