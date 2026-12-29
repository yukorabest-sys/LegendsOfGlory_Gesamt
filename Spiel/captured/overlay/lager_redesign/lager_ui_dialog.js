/**
 * In-App OK/Abbrechen statt window.alert / window.confirm / window.prompt.
 * Native Browser-Dialoge werden nicht verwendet.
 */
(function () {
    if (window.__lagerUiDialogReady) return;
    window.__lagerUiDialogReady = true;

    var nativeAlert = window.alert;
    var nativeConfirm = window.confirm;
    var nativePrompt = window.prompt;
    var passThrough = false;
    var queue = [];
    var busy = false;
    var lang = String(document.documentElement.lang || 'de').toLowerCase();
    var isDe = lang.indexOf('de') === 0;

    function injectCss() {
        if (document.getElementById('lager-ui-dialog-css')) return;
        var s = document.createElement('style');
        s.id = 'lager-ui-dialog-css';
        s.textContent = [
            '.lager-ui-dialog-overlay{position:fixed;inset:0;z-index:10100;display:none;align-items:center;justify-content:center;background:rgba(8,4,2,.72);padding:16px;box-sizing:border-box;}',
            '.lager-ui-dialog-overlay.is-open{display:flex;}',
            '.lager-ui-dialog-box{width:min(92vw,420px);background:#312114;border:2px solid #5a3a22;box-shadow:0 12px 40px rgba(0,0,0,.75),inset 0 0 0 1px #2a180c;color:#f0e4c8;font-family:Verdana,Geneva,sans-serif;}',
            '.lager-ui-dialog-head{padding:6px 10px;background:url("assets/classic-reference/panel-header.webp") center/100% 100% no-repeat,linear-gradient(180deg,#7a3a20 0%,#4a2010 100%);border-bottom:1px solid #8a5030;color:#f0e0c0;font-family:Cinzel,serif;font-size:12px;letter-spacing:.08em;text-transform:uppercase;}',
            '.lager-ui-dialog-body{padding:14px 12px;font-size:12px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word;}',
            '.lager-ui-dialog-input{display:block;width:100%;box-sizing:border-box;margin-top:10px;padding:6px 8px;background:#1a1008;border:1px solid #6a5030;color:#f0e4c8;font-family:Verdana,Geneva,sans-serif;font-size:12px;}',
            '.lager-ui-dialog-actions{display:flex;justify-content:flex-end;gap:8px;padding:0 12px 12px;}',
            '.lager-ui-dialog-btn{cursor:pointer;padding:5px 14px;font-family:Verdana,Geneva,sans-serif;font-size:11px;font-weight:700;text-transform:uppercase;color:#1a1208;background:url("assets/classic-reference/button-normal.webp") center/100% 100% no-repeat,linear-gradient(180deg,#d8bc88 0%,#a07a48 100%);border:1px solid #6a5030;}',
            '.lager-ui-dialog-btn:hover{background:url("assets/classic-reference/button-hover.webp") center/100% 100% no-repeat,linear-gradient(180deg,#ead4a8 0%,#c4a070 100%);}'
        ].join('');
        (document.head || document.documentElement).appendChild(s);
    }

    function ensureDom() {
        injectCss();
        var ov = document.getElementById('lager-ui-dialog');
        if (ov) return ov;
        ov = document.createElement('div');
        ov.id = 'lager-ui-dialog';
        ov.className = 'lager-ui-dialog-overlay';
        ov.innerHTML = '<div class="lager-ui-dialog-box" role="dialog" aria-modal="true">'
            + '<div class="lager-ui-dialog-head" id="lager-ui-dialog-title"></div>'
            + '<div class="lager-ui-dialog-body" id="lager-ui-dialog-msg"></div>'
            + '<input class="lager-ui-dialog-input" id="lager-ui-dialog-input" type="text" style="display:none" />'
            + '<div class="lager-ui-dialog-actions">'
            + '<button type="button" class="lager-ui-dialog-btn" id="lager-ui-dialog-cancel"></button>'
            + '<button type="button" class="lager-ui-dialog-btn" id="lager-ui-dialog-ok"></button>'
            + '</div></div>';
        (document.body || document.documentElement).appendChild(ov);
        return ov;
    }

    function pump() {
        if (busy || !queue.length) return;
        busy = true;
        var job = queue.shift();
        var ov = ensureDom();
        var title = document.getElementById('lager-ui-dialog-title');
        var msg = document.getElementById('lager-ui-dialog-msg');
        var inp = document.getElementById('lager-ui-dialog-input');
        var okBtn = document.getElementById('lager-ui-dialog-ok');
        var cancelBtn = document.getElementById('lager-ui-dialog-cancel');
        title.textContent = job.title || (isDe ? 'Hinweis' : 'Notice');
        msg.textContent = job.message || '';
        okBtn.textContent = job.okLabel || 'OK';
        cancelBtn.textContent = job.cancelLabel || (isDe ? 'Abbrechen' : 'Cancel');
        cancelBtn.style.display = job.mode === 'alert' ? 'none' : '';
        if (job.mode === 'prompt') {
            inp.style.display = 'block';
            inp.value = job.def != null ? String(job.def) : '';
        } else {
            inp.style.display = 'none';
        }
        ov.classList.add('is-open');

        function finish(result) {
            ov.classList.remove('is-open');
            okBtn.onclick = null;
            cancelBtn.onclick = null;
            ov.onclick = null;
            document.removeEventListener('keydown', onKey);
            busy = false;
            try { job.done(result); } catch (e) {}
            pump();
        }
        function onKey(e) {
            if (e.key === 'Escape' && job.mode !== 'alert') finish(job.mode === 'prompt' ? null : false);
            if (e.key === 'Enter') finish(job.mode === 'prompt' ? inp.value : true);
        }
        okBtn.onclick = function () { finish(job.mode === 'prompt' ? inp.value : true); };
        cancelBtn.onclick = function () { finish(job.mode === 'prompt' ? null : false); };
        ov.onclick = function (e) {
            if (e.target === ov && job.mode !== 'alert') finish(job.mode === 'prompt' ? null : false);
        };
        document.addEventListener('keydown', onKey);
        if (job.mode === 'prompt') {
            setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 0);
        } else {
            setTimeout(function () { try { okBtn.focus(); } catch (e) {} }, 0);
        }
    }

    function enqueue(job) {
        return new Promise(function (resolve) {
            job.done = resolve;
            queue.push(job);
            pump();
        });
    }

    function lagerUiAlert(message, title) {
        return enqueue({
            mode: 'alert',
            message: message == null ? '' : String(message),
            title: title || (isDe ? 'Hinweis' : 'Notice')
        }).then(function () { return true; });
    }

    function lagerUiConfirm(message, title) {
        return enqueue({
            mode: 'confirm',
            message: message == null ? '' : String(message),
            title: title || (isDe ? 'Bestätigen' : 'Confirm')
        }).then(function (ok) { return !!ok; });
    }

    function lagerUiPrompt(message, def, title) {
        return enqueue({
            mode: 'prompt',
            message: message == null ? '' : String(message),
            def: def,
            title: title || (isDe ? 'Eingabe' : 'Input')
        });
    }

    function extractConfirmMessage(src) {
        var s = String(src || '');
        var m = s.match(/\bconfirm\s*\(\s*(["'])([\s\S]*?)\1/);
        if (!m) return isDe ? 'Bist du sicher?' : 'Are you sure?';
        return m[2].replace(/\\n/g, '\n').replace(/\\'/g, "'").replace(/\\"/g, '"').replace(/\\\\/g, '\\');
    }

    function sourceHasConfirm(el) {
        if (!el || !el.getAttribute) return false;
        var a = (el.getAttribute('onclick') || '') + '\n' + (el.getAttribute('onsubmit') || '');
        return /\bconfirm\s*\(/.test(a);
    }

    function withPass(fn) {
        passThrough = true;
        try { fn(); } finally { passThrough = false; }
    }

    document.addEventListener('click', function (e) {
        if (passThrough) return;
        var el = e.target && e.target.closest ? e.target.closest('a, button, input, [onclick]') : null;
        if (!el || !sourceHasConfirm(el)) return;
        var msg = extractConfirmMessage(el.getAttribute('onclick'));
        e.preventDefault();
        e.stopImmediatePropagation();
        lagerUiConfirm(msg).then(function (ok) {
            if (!ok) return;
            withPass(function () { el.click(); });
        });
    }, true);

    document.addEventListener('submit', function (e) {
        if (passThrough) return;
        var form = e.target;
        var submitter = e.submitter || document.activeElement;
        var src = (form && form.getAttribute && form.getAttribute('onsubmit') || '')
            + '\n' + (submitter && submitter.getAttribute && submitter.getAttribute('onclick') || '');
        if (!/\bconfirm\s*\(/.test(src)) return;
        var msg = extractConfirmMessage(src);
        e.preventDefault();
        e.stopImmediatePropagation();
        lagerUiConfirm(msg).then(function (ok) {
            if (!ok) return;
            withPass(function () {
                if (form.requestSubmit) form.requestSubmit(submitter && form.contains(submitter) ? submitter : undefined);
                else form.submit();
            });
        });
    }, true);

    window.lagerUiAlert = lagerUiAlert;
    window.lagerUiConfirm = lagerUiConfirm;
    window.lagerUiPrompt = lagerUiPrompt;

    window.alert = function (message) {
        lagerUiAlert(message);
    };

    window.confirm = function (message) {
        if (passThrough) return true;
        lagerUiConfirm(message);
        return false;
    };

    window.prompt = function (message, def) {
        if (passThrough) return nativePrompt.call(window, message, def);
        lagerUiPrompt(message, def);
        return null;
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', ensureDom);
    } else {
        ensureDom();
    }
})();
