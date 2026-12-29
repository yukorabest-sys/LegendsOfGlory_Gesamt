(function () {
    function applyLang(code) {
        code = String(code || '').toLowerCase().trim();
        if (!code) {
            return;
        }
        try { localStorage.setItem('episch_lang', code); } catch (e1) {}
        try { document.cookie = 'site_lang=' + encodeURIComponent(code) + ';path=/;max-age=31536000;SameSite=Lax'; } catch (e2) {}
        try {
            var u = new URL(window.location.href);
            u.searchParams.set('lang', code);
            window.location.href = u.toString();
        } catch (e3) {
            window.location.search = (window.location.search ? window.location.search + '&' : '?') + 'lang=' + encodeURIComponent(code);
        }
    }

    function bindRoot(root) {
        if (!root || root.getAttribute('data-lang-dnd-bound') === '1') {
            return;
        }
        root.setAttribute('data-lang-dnd-bound', '1');
        var zone = root.querySelector('.footer-lang-dropzone') || root;
        root.querySelectorAll('[data-site-lang]').forEach(function (el) {
            el.setAttribute('draggable', 'true');
            el.addEventListener('dragstart', function (e) {
                var code = el.getAttribute('data-site-lang') || '';
                try {
                    e.dataTransfer.setData('text/plain', code);
                    e.dataTransfer.effectAllowed = 'copy';
                } catch (err) {}
                el.classList.add('is-dragging');
            });
            el.addEventListener('dragend', function () {
                el.classList.remove('is-dragging');
                zone.classList.remove('is-drop-target');
            });
            el.addEventListener('click', function (e) {
                var code = el.getAttribute('data-site-lang');
                var cur = (root.getAttribute('data-current-lang') || '').toLowerCase();
                if (!code) {
                    return;
                }
                e.preventDefault();
                if (code.toLowerCase() === cur) {
                    return;
                }
                applyLang(code);
            });
        });
        ['dragover', 'dragenter'].forEach(function (evName) {
            zone.addEventListener(evName, function (e) {
                e.preventDefault();
                try { e.dataTransfer.dropEffect = 'copy'; } catch (err) {}
                zone.classList.add('is-drop-target');
            });
        });
        zone.addEventListener('dragleave', function () {
            zone.classList.remove('is-drop-target');
        });
        zone.addEventListener('drop', function (e) {
            e.preventDefault();
            zone.classList.remove('is-drop-target');
            var code = '';
            try { code = (e.dataTransfer.getData('text/plain') || '').trim().toLowerCase(); } catch (err) {}
            if (code) {
                applyLang(code);
            }
        });
    }

    function boot() {
        document.querySelectorAll('.footer-lang--dnd').forEach(bindRoot);
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
