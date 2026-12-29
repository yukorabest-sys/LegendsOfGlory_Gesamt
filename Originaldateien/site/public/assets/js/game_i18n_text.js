(function (w) {
    w.GAME_I18N_TEXT = w.GAME_I18N_TEXT || {};
    function lowerMap() {
        if (w.__GAME_I18N_LOWER) {
            return w.__GAME_I18N_LOWER;
        }
        var m = w.GAME_I18N_TEXT || {};
        var out = {};
        Object.keys(m).forEach(function (k) {
            out[String(k).toLowerCase()] = m[k];
        });
        w.__GAME_I18N_LOWER = out;
        return out;
    }
    w.gameI18nText = function (s) {
        if (s == null || s === '') {
            return s == null ? s : '';
        }
        var key = String(s);
        var m = w.GAME_I18N_TEXT || {};
        if (Object.prototype.hasOwnProperty.call(m, key) && m[key]) {
            return m[key];
        }
        var hit = lowerMap()[key.toLowerCase()];
        if (hit) {
            return hit;
        }
        if (key.indexOf('Rezept:') === 0) {
            var rest = key.slice(7).replace(/^\s+/, '');
            var prefix = m['Rezept:'] || 'Rezept:';
            return prefix + ' ' + w.gameI18nText(rest);
        }
        var ligaHit = key.match(/^(Liga)\s+(\d+)$/);
        if (ligaHit) {
            return w.gameI18nText(ligaHit[1]) + ' ' + ligaHit[2];
        }
        if (key.indexOf('Neue ') === 0) {
            var neueMap = { en: 'New ', es: 'Nueva ', tr: 'Yeni ', fr: 'Nouvelle ', pl: 'Nowa ', ru: 'Новая ' };
            var lang = String(w.SITE_LANG || '').toLowerCase();
            var restNeue = key.slice(5);
            return (neueMap[lang] || 'Neue ') + w.gameI18nText(restNeue);
        }
        return key;
    };
    function applyVisible(root) {
        if (!w.GAME_I18N_TEXT || !Object.keys(w.GAME_I18N_TEXT).length) {
            return;
        }
        var scope = root || document;
        var nodes = scope.querySelectorAll('.item-name, .slot-title, .classic-eq-card__head, .market-shop-name, #arena-name-hud-title, #arena-classic-player-weapon');
        nodes.forEach(function (el) {
            var src = el.getAttribute('data-i18n-src');
            if (!src) {
                src = (el.textContent || '').replace(/\s+/g, ' ').trim();
                if (!src || src === '—') {
                    return;
                }
                el.setAttribute('data-i18n-src', src);
            }
            var t = w.gameI18nText(src);
            if (t && t !== el.textContent) {
                el.textContent = t;
            }
        });
        scope.querySelectorAll('.weapon-slot:not(.empty)').forEach(function (el) {
            var can = el.getAttribute('data-weapon-name') || '';
            if (!can) {
                return;
            }
            var disp = el.getAttribute('data-weapon-display-name') || w.gameI18nText(can);
            if (disp) {
                el.setAttribute('data-weapon-display-name', disp);
                el.setAttribute('title', disp);
            }
        });
        scope.querySelectorAll('.item-slot:not(.empty)').forEach(function (el) {
            var can = el.getAttribute('data-item-name') || el.getAttribute('data-i18n-title-src') || '';
            if (!can) {
                return;
            }
            var disp = w.gameI18nText(can);
            if (disp) {
                el.setAttribute('title', disp);
            }
        });
        scope.querySelectorAll('.arena-map-marker').forEach(function (el) {
            var can = el.getAttribute('data-arena-name') || '';
            if (!can) {
                return;
            }
            var disp = w.gameI18nText(can);
            el.setAttribute('title', disp);
            var lab = el.querySelector('span');
            if (lab) {
                lab.textContent = disp;
            }
        });
    }
    w.gameI18nApplyDom = applyVisible;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { applyVisible(); });
    } else {
        applyVisible();
    }
})(window);
