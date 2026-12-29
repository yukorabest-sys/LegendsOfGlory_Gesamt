/**
 * Handy/Tablet: Tippen auf die Spielfläche darf kein Lauf-Ziel setzen.
 * Joystick, Angriff und Skill bleiben die Steuerung (arena_game.js unverändert).
 * Mausklicks am PC bleiben, auch wenn die Klasse arena-mobile nur zur Vorschau da ist.
 */
(function () {
    var touchAt = 0;

    function markTouch() {
        touchAt = Date.now();
    }

    window.addEventListener('touchstart', markTouch, true);
    window.addEventListener('pointerdown', function (e) {
        if (e && e.pointerType && e.pointerType !== 'mouse') markTouch();
    }, true);

    function controlsActive() {
        var body = document.body;
        if (!body || !body.classList) return false;
        if (body.classList.contains('arena-mobile') || body.classList.contains('arena-tablet')) return true;
        try {
            var q = String(location.search || '');
            if (/[?&]device=desktop(?:&|$)/i.test(q)) return false;
            if (/[?&]device=(?:mobile|tablet)(?:&|$)/i.test(q)) return true;
        } catch (e) {}
        return false;
    }

    function isControlOrHud(el) {
        try {
            if (typeof window.__isArenaGameplayUiTarget === 'function' && window.__isArenaGameplayUiTarget(el)) {
                return true;
            }
        } catch (e) {}
        if (!el || !el.closest) return false;
        if (el.id === 'ui-layer' || el.id === 'ui-layer-pass-through' || el.id === 'game-container') return false;
        return !!el.closest('#arena-mobile-controls, #arena-mobile-minimal-ui-btn, button, a, input, select, textarea, label, [role="dialog"], .aog-menu-bar, .aog-sidebar, .aog-chat, .aog-bottom-bar, .aog-player-frame');
    }

    window.addEventListener('mousedown', function (e) {
        if (!e || e.button !== 0) return;
        if (!controlsActive()) return;
        if (!touchAt || (Date.now() - touchAt) > 700) return;
        if (isControlOrHud(e.target)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
    }, true);
})();
