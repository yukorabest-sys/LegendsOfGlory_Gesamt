/**
 * Arena-Modals (Settings, ?, Events, Quests, Willkommen) – eigenständig, keine Abhängigkeiten.
 * Läuft auch auf Live-Servern (z. B. All-Inkl), wenn Inline-Skripte oder arena_game.js blockiert/fehlen.
 */
(function() {
    'use strict';

    window.__arenaDebugLog = [];
    window.addArenaDebugError = function() { return; };
    function ensureDebugConsole() { return null; }
    function renderDebugConsole() { return; }
    function openArenaDebugger() { return; }
    function reportOpenState(id, el) {
        try {
            var cs = el ? window.getComputedStyle(el) : null;
            var d = cs ? cs.display : (el ? el.style.display : '(leer)');
            var pe = cs ? cs.pointerEvents : (el ? el.style.pointerEvents : '(leer)');
            var vis = cs ? cs.visibility : (el ? el.style.visibility : '(leer)');
            var zi = el ? el.style.zIndex : '(leer)';
            // no-op
        } catch (e) {}
    }
    function setOpen(el, open, displayMode) {
        if (!el) return;
        var dm = displayMode || 'flex';
        try { el.classList.toggle('open', !!open); } catch (e) {}
        try { el.style.setProperty('display', open ? dm : 'none', 'important'); } catch (e) { el.style.display = open ? dm : 'none'; }
        try { el.style.setProperty('pointer-events', open ? 'auto' : 'none', 'important'); } catch (e) { el.style.pointerEvents = open ? 'auto' : 'none'; }
        try { el.style.setProperty('visibility', open ? 'visible' : 'hidden', 'important'); } catch (e) { el.style.visibility = open ? 'visible' : 'hidden'; }
        try { el.style.setProperty('z-index', open ? '10000' : '0', 'important'); } catch (e) { el.style.zIndex = open ? '10000' : '0'; }
    }
    function playScrollSound() {
        // rolle.mp3 deaktiviert — Schriftrollen-Sound soll nicht mehr abgespielt werden
    }
    function arenaSettingsUiStr(key, fallback) {
        var u = window.ArenaSettingsUi;
        if (u && u[key] != null && String(u[key]).length) return String(u[key]);
        return fallback;
    }
    function arenaSettingsGfxStatusLine(level) {
        var lab = level === 'ultra' ? arenaSettingsUiStr('gfx_ultra', 'ULTRA')
            : level === 'high' ? arenaSettingsUiStr('gfx_high', 'HOCH')
            : level === 'medium' ? arenaSettingsUiStr('gfx_medium', 'MITTEL')
            : arenaSettingsUiStr('gfx_low', 'NIEDRIG');
        return arenaSettingsUiStr('current_label', 'Aktuell: ') + lab;
    }
    function arenaObjectVisibilityStatusLine(pct) {
        return arenaSettingsUiStr('object_visibility', 'Sichtbarkeit Objekte') + ': ' + pct + '%';
    }
    function arenaChatFontStatusLine(px) {
        return arenaSettingsUiStr('chat_font_status_prefix', 'Chat‑Text: ') + px + 'px';
    }
    function openImageOverlay(url) {
        try {
            var existing = document.getElementById('arena-image-overlay');
            if (existing) existing.remove();
            var ov = document.createElement('div');
            ov.id = 'arena-image-overlay';
            ov.style.position = 'fixed';
            ov.style.top = '0';
            ov.style.left = '0';
            ov.style.right = '0';
            ov.style.bottom = '0';
            ov.style.background = 'rgba(0,0,0,0.85)';
            ov.style.zIndex = '100000';
            ov.style.display = 'flex';
            ov.style.justifyContent = 'center';
            ov.style.alignItems = 'center';
            ov.style.pointerEvents = 'auto';
            var img = document.createElement('img');
            img.src = String(url || '');
            img.style.maxWidth = '90vw';
            img.style.maxHeight = '85vh';
            img.style.objectFit = 'contain';
            img.style.border = '2px solid #b8860b';
            img.style.boxShadow = '0 0 20px #000';
            ov.appendChild(img);
            ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); }, true);
            document.body.appendChild(ov);
            window.addArenaDebugError('image', 'overlay', 'rolle.png', '');
        } catch (e) {}
    }
    function openSettingsScrollOverlay() {
        try {
            var ex = document.getElementById('arena-settings-scroll');
            if (ex) ex.remove();
            try { closeOtherArenaModals('settings'); } catch (e) {}
            var ov = document.createElement('div');
            ov.id = 'arena-settings-scroll';
            ov.style.position = 'fixed';
            ov.style.top = '0';
            ov.style.left = '0';
            ov.style.right = '0';
            ov.style.bottom = '0';
            ov.style.background = 'rgba(0,0,0,0.6)';
            ov.style.zIndex = '100000';
            ov.style.display = 'flex';
            ov.style.justifyContent = 'center';
            ov.style.alignItems = 'center';
            ov.style.pointerEvents = 'auto';
            var box = document.createElement('div');
            box.style.position = 'relative';
            box.style.background = "linear-gradient(180deg, #2a1810, #1a0d05)";
            box.style.minHeight = '560px';
            box.style.maxWidth = '600px';
            box.style.width = '90vw';
            box.style.padding = '100px 70px 10px 70px';
            box.style.boxShadow = '';
            box.style.border = '';
            box.style.color = '#000';
            box.style.fontFamily = 'Cinzel, serif';
            var inner = document.createElement('div');
            inner.style.width = '64%';
            inner.style.margin = '0 auto';
            var title = document.createElement('div');
            var ver = arenaSettingsUiStr('client_version', 'Version 0.05');
            title.textContent = arenaSettingsUiStr('settings_title', 'EINSTELLUNGEN') + (ver ? ('  ' + ver) : '');
            title.style.color = '#c22929';
            title.style.textAlign = 'center';
            title.style.fontWeight = '700';
            title.style.fontSize = '24px';
            title.style.marginBottom = '66px';
            var btnWrap = document.createElement('div');
            btnWrap.style.display = 'flex';
            btnWrap.style.justifyContent = 'center';
            btnWrap.style.gap = '8px';
            btnWrap.style.marginBottom = '12px';
            function mkBtn(txt, level) {
                var b = document.createElement('button');
                b.textContent = txt;
                b.style.padding = '8px 14px';
                b.style.fontWeight = 'bold';
                b.style.border = '1px solid #8b7355';
                b.style.cursor = 'pointer';
                b.style.background = 'linear-gradient(#3d2b1f, #1a0d00)';
                b.style.color = '#000';
                b.addEventListener('click', function() {
                    if (typeof window.setGraphics === 'function') window.setGraphics(level);
                    else {
                        window._arenaGraphics = level;
                        localStorage.setItem('arena_gfx', level);
                        if (typeof window.applyArenaGraphics === 'function') window.applyArenaGraphics(level);
                    }
                    var st = document.querySelectorAll('.gfx-status');
                    var gl = arenaSettingsGfxStatusLine(level);
                    st.forEach(function(el){ el.textContent = gl; });
                    statusEl.textContent = gl;
                });
                return b;
            }
            var statusEl = document.createElement('div');
            statusEl.className = 'gfx-status';
            var current = (window._arenaGraphics || localStorage.getItem('arena_gfx') || 'high');
            var curLvl = current === 'high' ? 'high' : current === 'medium' ? 'medium' : 'low';
            statusEl.textContent = arenaSettingsGfxStatusLine(curLvl);
            statusEl.style.textAlign = 'center';
            statusEl.style.marginBottom = '18px';
            statusEl.style.fontSize = '14px';
            statusEl.style.color = '#000';
            var transTitle = document.createElement('div');
            transTitle.textContent = arenaSettingsUiStr('object_visibility', 'SICHTBARKEIT OBJEKTE');
            transTitle.style.textAlign = 'center';
            transTitle.style.color = '#000';
            transTitle.style.fontWeight = 'bold';
            transTitle.style.marginTop = '6px';
            transTitle.style.marginBottom = '6px';
            var transStatus = document.createElement('div');
            transStatus.className = 'object-visibility-status';
            var visInit = localStorage.getItem('arena_object_visibility');
            var visPct = visInit != null ? Math.max(0, Math.min(100, parseInt(visInit, 10) || 100)) : 100;
            transStatus.textContent = arenaObjectVisibilityStatusLine(visPct);
            transStatus.style.textAlign = 'center';
            transStatus.style.fontSize = '13px';
            transStatus.style.marginBottom = '4px';
            var transSlider = document.createElement('input');
            transSlider.type = 'range';
            transSlider.min = '0';
            transSlider.max = '100';
            transSlider.value = String(visPct);
            transSlider.style.width = '100%';
            transSlider.className = 'object-visibility-slider';
            transSlider.addEventListener('input', function() {
                var pct = Math.max(0, Math.min(100, parseInt(this.value, 10) || 100));
                transStatus.textContent = arenaObjectVisibilityStatusLine(pct);
                if (typeof window.setObjectVisibility === 'function') window.setObjectVisibility(pct);
                else {
                    localStorage.setItem('arena_object_visibility', String(pct));
                    var opacity = pct / 100;
                    if (window.ArenaConfig) window.ArenaConfig.objectOpacity = opacity;
                    if (window.MissionConfig) window.MissionConfig.objectOpacity = opacity;
                    window.dispatchEvent(new CustomEvent('settingChange', { detail: { type: 'transparency', value: opacity } }));
                }
            });
            var floorBrightTitle = document.createElement('div');
            floorBrightTitle.textContent = arenaSettingsUiStr('floor_brightness', 'BODEN-HELLIGKEIT');
            floorBrightTitle.style.textAlign = 'center';
            floorBrightTitle.style.color = '#000';
            floorBrightTitle.style.fontWeight = 'bold';
            floorBrightTitle.style.marginTop = '10px';
            floorBrightTitle.style.marginBottom = '6px';
            var floorBrightStatus = document.createElement('div');
            floorBrightStatus.className = 'floor-brightness-status';
            var floorBrightInit = 100;
            try {
                var fbRaw = localStorage.getItem('arena_floor_brightness');
                if (fbRaw != null && fbRaw !== '') floorBrightInit = Math.max(50, Math.min(150, parseInt(fbRaw, 10) || 100));
            } catch (_) {}
            floorBrightStatus.textContent = arenaSettingsUiStr('floor_brightness_label', 'Boden-Helligkeit: ') + floorBrightInit + '%';
            floorBrightStatus.style.textAlign = 'center';
            floorBrightStatus.style.fontSize = '13px';
            floorBrightStatus.style.marginBottom = '4px';
            var floorBrightSlider = document.createElement('input');
            floorBrightSlider.type = 'range';
            floorBrightSlider.min = '50';
            floorBrightSlider.max = '150';
            floorBrightSlider.value = String(floorBrightInit);
            floorBrightSlider.style.width = '100%';
            floorBrightSlider.className = 'floor-brightness-slider';
            floorBrightSlider.addEventListener('input', function() {
                var pct = Math.max(50, Math.min(150, parseInt(this.value, 10) || 100));
                floorBrightStatus.textContent = arenaSettingsUiStr('floor_brightness_label', 'Boden-Helligkeit: ') + pct + '%';
                if (typeof window.setArenaFloorBrightness === 'function') window.setArenaFloorBrightness(pct);
                else {
                    try { localStorage.setItem('arena_floor_brightness', String(pct)); } catch (_) {}
                }
            });
            var volTitle = document.createElement('div');
            volTitle.textContent = arenaSettingsUiStr('volume', 'LAUTSTÄRKE');
            volTitle.style.textAlign = 'center';
            volTitle.style.color = '#000';
            volTitle.style.fontWeight = 'bold';
            volTitle.style.marginTop = '10px';
            volTitle.style.marginBottom = '6px';
            var volStatus = document.createElement('div');
            volStatus.id = 'volume-status';
            var volInit = localStorage.getItem('arena_music_volume');
            var volParsed = (volInit != null) ? parseFloat(volInit) : (localStorage.getItem('arena_volume') != null ? parseFloat(localStorage.getItem('arena_volume')) : 0.3);
            if (isNaN(volParsed) || volParsed < 0 || volParsed > 1) volParsed = 0.3;
            var volPct = Math.round(volParsed * 100);
            volStatus.textContent = arenaSettingsUiStr('volume_label', 'Lautstärke: ') + volPct + '%';
            volStatus.style.textAlign = 'center';
            volStatus.style.fontSize = '13px';
            volStatus.style.marginBottom = '4px';
            var volSlider = document.createElement('input');
            volSlider.type = 'range';
            volSlider.min = '0';
            volSlider.max = '100';
            volSlider.value = String(volPct);
            volSlider.style.width = '100%';
            volSlider.id = 'volume-slider';
            volSlider.addEventListener('input', function() {
                var pct = Math.max(0, Math.min(100, parseInt(this.value, 10) || 0));
                volStatus.textContent = arenaSettingsUiStr('volume_label', 'Lautstärke: ') + pct + '%';
                var vol = pct / 100;
                localStorage.setItem('arena_music_volume', vol.toString());
                if (typeof window.applyArenaVolume === 'function') window.applyArenaVolume(vol);
            });
            var sfxTitle = document.createElement('div');
            sfxTitle.textContent = arenaSettingsUiStr('sound_effects_title', 'SOUNDEFFEKTE');
            sfxTitle.style.textAlign = 'center';
            sfxTitle.style.color = '#000';
            sfxTitle.style.fontWeight = 'bold';
            sfxTitle.style.marginTop = '10px';
            sfxTitle.style.marginBottom = '6px';
            var sfxStatus = document.createElement('div');
            sfxStatus.id = 'sfx-volume-status';
            var sfxInit = localStorage.getItem('arena_sfx_volume');
            var sfxParsed = (sfxInit != null) ? parseFloat(sfxInit) : (localStorage.getItem('arena_volume') != null ? parseFloat(localStorage.getItem('arena_volume')) : 0.3);
            if (isNaN(sfxParsed) || sfxParsed < 0 || sfxParsed > 1) sfxParsed = 0.3;
            var sfxPct = Math.round(sfxParsed * 100);
            sfxStatus.textContent = arenaSettingsUiStr('sound_effects_volume_prefix', 'Soundeffekte: ') + sfxPct + '%';
            sfxStatus.style.textAlign = 'center';
            sfxStatus.style.fontSize = '13px';
            sfxStatus.style.marginBottom = '4px';
            var sfxSlider = document.createElement('input');
            sfxSlider.type = 'range';
            sfxSlider.min = '0';
            sfxSlider.max = '100';
            sfxSlider.value = String(sfxPct);
            sfxSlider.style.width = '100%';
            sfxSlider.id = 'sfx-volume-slider';
            sfxSlider.addEventListener('input', function() {
                var pct = Math.max(0, Math.min(100, parseInt(this.value, 10) || 0));
                sfxStatus.textContent = arenaSettingsUiStr('sound_effects_volume_prefix', 'Soundeffekte: ') + pct + '%';
                var vol = pct / 100;
                localStorage.setItem('arena_sfx_volume', vol.toString());
                if (typeof window.applyEffectsVolume === 'function') window.applyEffectsVolume(vol);
            });
            var dustWrap = document.createElement('label');
            dustWrap.style.display = 'block';
            dustWrap.style.marginTop = '12px';
            dustWrap.style.color = '#000';
            var dustChk = document.createElement('input');
            dustChk.type = 'checkbox';
            dustChk.id = 'chkDustPermanent';
            var dustInit = localStorage.getItem('arena_dust_permanent');
            dustChk.checked = (dustInit === '1' || dustInit === 'true');
            var dustLbl = document.createElement('span');
            dustLbl.textContent = ' ' + arenaSettingsUiStr('dust_permanent_label', 'Staub dauerhaft aktivieren (falls verfügbar)');
            dustWrap.appendChild(dustChk);
            dustWrap.appendChild(dustLbl);
            var chatTitle = document.createElement('div');
            chatTitle.textContent = arenaSettingsUiStr('chat_font_size_title', 'CHAT SCHRIFTGRÖSSE');
            chatTitle.style.textAlign = 'center';
            chatTitle.style.color = '#000';
            chatTitle.style.fontWeight = 'bold';
            chatTitle.style.marginTop = '12px';
            chatTitle.style.marginBottom = '6px';
            var chatStatus = document.createElement('div');
            chatStatus.id = 'chat-font-status';
            var chatInit = parseInt(localStorage.getItem('arena_chat_font_px') || '10', 10);
            if (isNaN(chatInit) || chatInit < 8 || chatInit > 24) chatInit = 10;
            chatStatus.textContent = arenaChatFontStatusLine(chatInit);
            chatStatus.style.textAlign = 'center';
            chatStatus.style.fontSize = '13px';
            chatStatus.style.marginBottom = '4px';
            var chatSlider = document.createElement('input');
            chatSlider.type = 'range';
            chatSlider.min = '8';
            chatSlider.max = '18';
            chatSlider.value = String(chatInit);
            chatSlider.style.width = '100%';
            chatSlider.id = 'chat-font-slider';
            chatSlider.addEventListener('input', function() {
                var px = Math.max(8, Math.min(24, parseInt(this.value, 10) || 10));
                chatStatus.textContent = arenaChatFontStatusLine(px);
                localStorage.setItem('arena_chat_font_px', String(px));
                try {
                    var content = document.querySelector('#game-chat .aog-chat-content');
                    if (content) content.style.fontSize = px + 'px';
                } catch (e) {}
            });
            var saveBtn = document.createElement('button');
            saveBtn.textContent = arenaSettingsUiStr('save', 'SPEICHERN');
            saveBtn.style.display = 'block';
            saveBtn.style.margin = '12px auto 0 auto';
            saveBtn.style.padding = '10px 18px';
            saveBtn.style.fontWeight = 'bold';
            saveBtn.style.border = '1px solid #8b7355';
            saveBtn.style.cursor = 'pointer';
            saveBtn.style.background = 'linear-gradient(#3d2b1f, #1a0d00)';
            saveBtn.style.color = '#dcc89b';
            saveBtn.addEventListener('click', function() {
                var lvl = (window._arenaGraphics || localStorage.getItem('arena_gfx') || 'high');
                localStorage.setItem('arena_gfx', lvl);
                if (typeof window.applyArenaGraphics === 'function') window.applyArenaGraphics(lvl);
                var pct = Math.max(0, Math.min(100, parseInt(transSlider.value, 10) || 100));
                localStorage.setItem('arena_object_visibility', String(pct));
                var opacity = pct / 100;
                if (window.ArenaConfig) window.ArenaConfig.objectOpacity = opacity;
                if (window.MissionConfig) window.MissionConfig.objectOpacity = opacity;
                window.dispatchEvent(new CustomEvent('settingChange', { detail: { type: 'transparency', value: opacity } }));
                var floorPct = Math.max(50, Math.min(150, parseInt(floorBrightSlider.value, 10) || 100));
                if (typeof window.setArenaFloorBrightness === 'function') window.setArenaFloorBrightness(floorPct);
                else {
                    try { localStorage.setItem('arena_floor_brightness', String(floorPct)); } catch (_) {}
                }
                var volVal = parseInt(volSlider.value, 10);
                var vol = isNaN(volVal) ? 0.3 : Math.max(0, Math.min(100, volVal)) / 100;
                localStorage.setItem('arena_music_volume', vol.toString());
                if (typeof window.applyArenaVolume === 'function') window.applyArenaVolume(vol);
                var sfxVal = parseInt(sfxSlider.value, 10);
                var sfxVol = isNaN(sfxVal) ? vol : Math.max(0, Math.min(100, sfxVal)) / 100;
                localStorage.setItem('arena_sfx_volume', sfxVol.toString());
                if (typeof window.applyEffectsVolume === 'function') window.applyEffectsVolume(sfxVol);
                var dustPerm = !!dustChk.checked;
                localStorage.setItem('arena_dust_permanent', dustPerm ? '1' : '0');
                window.__arenaDustPermanent = dustPerm;
                if (window.ArenaConfig) window.ArenaConfig.dustPermanent = dustPerm;
                if (window.MissionConfig) window.MissionConfig.dustPermanent = dustPerm;
                ov.remove();
                window.addArenaDebugError('settings', 'gespeichert', lvl, '');
            });
            var clearBtn = document.createElement('button');
            clearBtn.textContent = arenaSettingsUiStr('clear_cache_btn', 'CACHE LEEREN');
            clearBtn.style.display = 'block';
            clearBtn.style.margin = '10px auto 0 auto';
            clearBtn.style.padding = '10px 18px';
            clearBtn.style.fontWeight = 'bold';
            clearBtn.style.border = '1px solid #c22929';
            clearBtn.style.cursor = 'pointer';
            clearBtn.style.background = 'linear-gradient(#640000, #330000)';
            clearBtn.style.color = '#fff';
            clearBtn.addEventListener('click', function() {
                try {
                    if (typeof window.clearArenaCache === 'function') { window.clearArenaCache(); }
                    else {
                        ['hide_arena_welcome','arena_chat_pos','arena_dust_permanent','arena_gfx','arena_chat_font_px','arena_floor_brightness'].forEach(function(k){ localStorage.removeItem(k); });
                        statusEl.textContent = arenaSettingsGfxStatusLine('high');
                        chatSlider.value = '10'; chatStatus.textContent = arenaChatFontStatusLine(10);
                        var content = document.querySelector('#game-chat .aog-chat-content'); if (content) content.style.fontSize = '10px';
                        dustChk.checked = false;
                        floorBrightSlider.value = '100';
                        floorBrightStatus.textContent = arenaSettingsUiStr('floor_brightness_label', 'Boden-Helligkeit: ') + '100%';
                    }
                } catch (e) {}
            });
            btnWrap.style.flexWrap = 'wrap';
            btnWrap.appendChild(mkBtn(arenaSettingsUiStr('gfx_ultra', 'ULTRA'), 'ultra'));
            btnWrap.appendChild(mkBtn(arenaSettingsUiStr('gfx_high', 'HOCH'), 'high'));
            btnWrap.appendChild(mkBtn(arenaSettingsUiStr('gfx_medium', 'MITTEL'), 'medium'));
            btnWrap.appendChild(mkBtn(arenaSettingsUiStr('gfx_low', 'NIEDRIG'), 'low'));
            inner.appendChild(title);
            inner.appendChild(btnWrap);
            inner.appendChild(statusEl);
            inner.appendChild(transTitle);
            inner.appendChild(transStatus);
            inner.appendChild(transSlider);
            inner.appendChild(floorBrightTitle);
            inner.appendChild(floorBrightStatus);
            inner.appendChild(floorBrightSlider);
            inner.appendChild(volTitle);
            inner.appendChild(volStatus);
            inner.appendChild(volSlider);
            inner.appendChild(sfxTitle);
            inner.appendChild(sfxStatus);
            inner.appendChild(sfxSlider);
            inner.appendChild(dustWrap);
            inner.appendChild(chatTitle);
            inner.appendChild(chatStatus);
            inner.appendChild(chatSlider);
            inner.appendChild(clearBtn);
            inner.appendChild(saveBtn);
            box.appendChild(inner);
            ov.appendChild(box);
            ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); }, true);
            document.body.appendChild(ov);
            window.addArenaDebugError('settings', 'scroll geöffnet', 'ok', '');
        } catch (e) {}
    }
    function guardEl(id, el) {
        if (!el) {
            window.addArenaDebugError('modal', 'Element fehlt', id, '');
            return false;
        }
        return true;
    }

    function openEventsScrollOverlay() {
        try {
            var ex = document.getElementById('arena-events-scroll');
            if (ex) ex.remove();
            closeOtherArenaModals('events');
            var ov = document.createElement('div');
            ov.id = 'arena-events-scroll';
            ov.style.position = 'fixed';
            ov.style.top = '0';
            ov.style.left = '0';
            ov.style.right = '0';
            ov.style.bottom = '0';
            ov.style.background = 'rgba(0,0,0,0.6)';
            ov.style.zIndex = '100000';
            ov.style.display = 'flex';
            ov.style.justifyContent = 'center';
            ov.style.alignItems = 'center';
            ov.style.pointerEvents = 'auto';
            var box = document.createElement('div');
            box.style.position = 'relative';
            box.style.background = "linear-gradient(180deg, #2a1810, #1a0d05)";
            box.style.minHeight = '560px';
            box.style.maxWidth = '600px';
            box.style.width = '90vw';
            box.style.padding = '100px 70px 10px 70px';
            box.style.boxShadow = '';
            box.style.border = '';
            box.style.color = '#000';
            box.style.fontFamily = 'Cinzel, serif';
            var inner = document.createElement('div');
            inner.style.width = '64%';
            inner.style.margin = '0 auto';
            inner.style.color = '#000';
            var title = document.createElement('div');
            title.textContent = 'EVENTS';
            title.style.color = '#c22929';
            title.style.textAlign = 'center';
            title.style.fontWeight = '700';
            title.style.fontSize = '24px';
            title.style.marginBottom = '16px';
            var content = document.createElement('div');
            content.style.marginTop = '110px';
            content.style.fontSize = '11px';
            content.style.lineHeight = '1.6';
            content.style.color = '#000';
            var src = document.querySelector('#events-modal .quests-scroll-content');
            if (src) {
                content.innerHTML = src.innerHTML;
                var rows = content.querySelectorAll('.event-row');
                rows.forEach(function(row) {
                    row.style.marginBottom = '10px';
                    row.style.padding = '8px';
                    row.style.background = 'rgba(0,0,0,0.3)';
                    row.style.borderRadius = '4px';
                    row.style.borderLeft = '3px solid #0f0f0f';
                    var name = row.querySelector('.event-name');
                    if (name) { name.style.color = '#ffd700'; name.style.fontWeight = 'bold'; name.style.marginBottom = '4px'; }
                    var desc = row.querySelector('.event-desc');
                    if (desc) { desc.style.color = '#000'; desc.style.fontSize = '10px'; }
                });
                var heads = content.querySelectorAll('div');
                heads.forEach(function(h){
                    var txt = (h.textContent || '').trim();
                    if (txt === 'Aktuell aktiv' || txt === 'Geplante Events') { h.style.color = '#000'; }
                });
            } else {
                var no = document.createElement('div');
                no.textContent = 'Keine Event-Daten verfügbar.';
                no.style.textAlign = 'center';
                no.style.color = '#000';
                content.appendChild(no);
            }
            inner.appendChild(title);
            inner.appendChild(content);
            box.appendChild(inner);
            ov.appendChild(box);
            ov.addEventListener('click', function(e){ if (e.target === ov) ov.remove(); }, true);
            document.body.appendChild(ov);
            window.addArenaDebugError('events', 'scroll geöffnet', 'ok', '');
        } catch (e) {}
    }

    function closeOtherArenaModals(except) {
        if (except !== 'settings') {
            var m = document.getElementById('settings-modal');
            if (m) m.style.display = 'none';
        }
        if (except !== 'fx') {
            var fx = document.getElementById('arena-fx-modal');
            if (fx) {
                fx.style.display = 'none';
                try { fx.classList.remove('open'); } catch (e) {}
            }
        }
        if (except !== 'events') {
            var ov = document.getElementById('events-modal-overlay');
            if (ov) {
                ov.classList.remove('open');
                ov.style.display = 'none';
                ov.style.pointerEvents = 'none';
            }
        }
        if (except !== 'welcome') {
            var w = document.getElementById('welcome-modal');
            if (w) w.style.display = 'none';
        }
        if (except !== 'quests') {
            var q = document.getElementById('quests-modal-overlay');
            if (q) { q.classList.remove('open'); q.style.display = 'none'; q.style.pointerEvents = 'none'; q.style.visibility = 'hidden'; q.style.zIndex = '0'; }
        }
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    function toggleSettings() {
        var modal = document.getElementById('settings-modal');
        if (!guardEl('settings-modal', modal)) return;
        playScrollSound();
        var willClose = (modal.classList.contains('open') || modal.style.display === 'flex');
        if (willClose) {
            setOpen(modal, false);
            window.addArenaDebugError('settings', 'geschlossen', 'ok', '');
        } else {
            closeOtherArenaModals('settings');
            setOpen(modal, true, 'flex');
            var dustPerm = localStorage.getItem('arena_dust_permanent');
            var chkDust = document.getElementById('chkDustPermanent');
            if (chkDust) chkDust.checked = (dustPerm === '1' || dustPerm === 'true');
            window.addArenaDebugError('settings', 'geöffnet', 'ok', '');
            reportOpenState('settings-modal', modal);
        }
    }

    function forceOpenSettings() {
        var modal = document.getElementById('settings-modal');
        if (!guardEl('settings-modal', modal)) return;
        try { modal.classList.add('open'); } catch (e) {}
        try { modal.style.setProperty('position', 'fixed', 'important'); } catch (e) { modal.style.position = 'fixed'; }
        try { modal.style.setProperty('top', '0', 'important'); } catch (e) { modal.style.top = '0'; }
        try { modal.style.setProperty('left', '0', 'important'); } catch (e) { modal.style.left = '0'; }
        try { modal.style.setProperty('right', '0', 'important'); } catch (e) { modal.style.right = '0'; }
        try { modal.style.setProperty('bottom', '0', 'important'); } catch (e) { modal.style.bottom = '0'; }
        try { modal.style.setProperty('width', '100%', 'important'); } catch (e) { modal.style.width = '100%'; }
        try { modal.style.setProperty('height', '100%', 'important'); } catch (e) { modal.style.height = '100%'; }
        try { modal.style.setProperty('background', 'rgba(0,0,0,0.85)', 'important'); } catch (e) { modal.style.background = 'rgba(0,0,0,0.85)'; }
        try { modal.style.setProperty('display', 'flex', 'important'); } catch (e) { modal.style.display = 'flex'; }
        try { modal.style.setProperty('justify-content', 'center', 'important'); } catch (e) { modal.style.justifyContent = 'center'; }
        try { modal.style.setProperty('align-items', 'center', 'important'); } catch (e) { modal.style.alignItems = 'center'; }
        try { modal.style.setProperty('pointer-events', 'auto', 'important'); } catch (e) { modal.style.pointerEvents = 'auto'; }
        try { modal.style.setProperty('visibility', 'visible', 'important'); } catch (e) { modal.style.visibility = 'visible'; }
        modal.style.zIndex = '100000';
        window.addArenaDebugError('settings', 'geöffnet (force)', 'ok', '');
        reportOpenState('settings-modal', modal);
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
        try {
            var box = modal.querySelector('.modal-box');
            if (box) {
                box.style.maxWidth = '90%';
                box.style.maxHeight = '85vh';
                box.style.background = box.style.background || '#1a0505';
                box.style.color = box.style.color || '#dcc89b';
            }
        } catch (e) {}
    }

    function arenaWelcomePlayerLevel() {
        var cfg = window.ArenaConfig || {};
        var n = parseInt(cfg.playerLevel, 10);
        if (!isFinite(n) || n < 1) n = parseInt(window.PLAYER_LEVEL, 10);
        return (isFinite(n) && n > 0) ? n : 0;
    }
    function arenaWelcomeMayAutoShow() {
        var n = arenaWelcomePlayerLevel();
        return n === 1;
    }
    window.arenaWelcomePlayerLevel = arenaWelcomePlayerLevel;
    window.arenaWelcomeMayAutoShow = arenaWelcomeMayAutoShow;
    window.hideArenaWelcomeModal = function() {
        var w = document.getElementById('welcome-modal');
        if (w) setOpen(w, false);
    };

    function openWelcome(force) {
        if (!force) {
            if (!arenaWelcomeMayAutoShow()) return;
            if (localStorage.getItem('hide_arena_welcome')) return;
        }
        closeOtherArenaModals('welcome');
        var w = document.getElementById('welcome-modal');
        if (!guardEl('welcome-modal', w)) return;
        playScrollSound();
        setOpen(w, true, 'flex');
        window.addArenaDebugError('welcome', 'geöffnet', 'ok', '');
        reportOpenState('welcome-modal', w);
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    function closeWelcome() {
        var cb = document.getElementById('dontShowArenaWelcome');
        if (cb && cb.checked) localStorage.setItem('hide_arena_welcome', 'true');
        hideArenaWelcomeNow();
    }
    window.closeWelcome = closeWelcome;

    function toggleEventsModal() {
        var overlay = document.getElementById('events-modal-overlay');
        if (!guardEl('events-modal-overlay', overlay)) return;
        var modal = document.getElementById('events-modal');
        playScrollSound();
        var willOpen = !(overlay.classList.contains('open') || overlay.style.display === 'flex' || overlay.style.display === 'block');
        if (willOpen) {
            closeOtherArenaModals('events');
            setOpen(overlay, true, 'flex');
            if (modal) { try { modal.style.setProperty('display', 'flex', 'important'); } catch (e) { modal.style.display = 'flex'; } }
            if (typeof window.makeEventsModalDraggable === 'function') window.makeEventsModalDraggable();
            window.addArenaDebugError('events', 'geöffnet', 'ok', '');
            reportOpenState('events-modal-overlay', overlay);
        } else {
            setOpen(overlay, false);
            if (modal) { try { modal.style.setProperty('display', 'none', 'important'); } catch (e) { modal.style.display = 'none'; } }
            window.addArenaDebugError('events', 'geschlossen', 'ok', '');
        }
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    var lastQuestsToggle = 0;
    function toggleQuestsModal() {
        var now = Date.now();
        if (now - lastQuestsToggle < 350) return;
        lastQuestsToggle = now;
        playScrollSound();
    var overlay = document.getElementById('quests-modal-overlay');
        if (!guardEl('quests-modal-overlay', overlay)) return;
        var willOpen = !(overlay.classList.contains('open') || overlay.style.display === 'block' || overlay.style.display === 'flex');
        if (willOpen) {
        closeOtherArenaModals('quests');
            setOpen(overlay, true, 'block');
        if (typeof window.syncQuestsModalFromHud === 'function') window.syncQuestsModalFromHud();
        if (typeof window.makeQuestsModalDraggable === 'function') window.makeQuestsModalDraggable();
            window.addArenaDebugError('quests', 'geöffnet', 'ok', '');
            reportOpenState('quests-modal-overlay', overlay);
    } else {
            setOpen(overlay, false);
            window.addArenaDebugError('quests', 'geschlossen', 'ok', '');
    }
    if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    function checkWelcome() {
        if (!arenaWelcomeMayAutoShow()) {
            hideArenaWelcomeNow();
            return;
        }
        if (localStorage.getItem('hide_arena_welcome')) return;
        openWelcome(false);
    }
    function hideArenaWelcomeNow() {
        var w = document.getElementById('welcome-modal');
        if (!w) return;
        try { w.classList.remove('open'); } catch (e) {}
        try { w.style.setProperty('display', 'none', 'important'); } catch (e) { w.style.display = 'none'; }
        try { w.style.setProperty('pointer-events', 'none', 'important'); } catch (e) {}
        try { w.style.setProperty('visibility', 'hidden', 'important'); } catch (e) {}
    }

    function toggleArenaMenuPopup() {
        var popup = document.getElementById('arena-menu-popup');
        if (!guardEl('arena-menu-popup', popup)) return;
        popup.classList.toggle('open');
        try { popup.style.setProperty('display', popup.classList.contains('open') ? 'flex' : 'none', 'important'); } catch (e) {}
        try { popup.style.setProperty('z-index', popup.classList.contains('open') ? '10000' : '0', 'important'); } catch (e) {}
        window.addArenaDebugError('menu', (popup.classList.contains('open') ? 'geöffnet' : 'geschlossen'), 'ok', '');
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    function switchArenaMenuTab(tabName) {
        var tabs = document.querySelectorAll('#arena-menu-popup .arena-menu-tab');
        var panels = document.querySelectorAll('#arena-menu-popup .arena-menu-panel');
        if (!tabs.length || !panels.length) return;
        tabs.forEach(function(t) {
            t.classList.toggle('active', t.getAttribute('data-tab') === tabName);
        });
        panels.forEach(function(p) {
            p.classList.toggle('active', p.id === 'arena-menu-panel-' + tabName);
        });
    }

    // Global bereitstellen (für onclick / andere Skripte)
    function fxSettingBool(v) {
        return v === true || v === 1 || v === '1' || v === 'true';
    }
    function syncArenaFxModalUi() {
        var s = {};
        try {
            if (window.ArenaFX && typeof window.ArenaFX.getSettings === 'function') s = window.ArenaFX.getSettings() || {};
        } catch (e) {}
        var modal = document.getElementById('arena-fx-modal');
        if (!modal) return;
        var btns = modal.querySelectorAll('[data-fx-key]');
        for (let i = 0; i < btns.length; i++) {
            var b = btns[i];
            var key = b.getAttribute('data-fx-key');
            var val = b.getAttribute('data-fx-val');
            var cur = s[key];
            var on = false;
            if (val === '1' || val === '0') on = (fxSettingBool(cur) ? '1' : '0') === val;
            else on = String(cur) === String(val);
            if (on) {
                b.style.borderColor = 'rgba(201, 169, 98, 0.85)';
                b.style.background = 'linear-gradient(135deg, rgba(201, 169, 98, 0.35), rgba(140, 110, 50, 0.45))';
            } else {
                b.style.borderColor = '';
                b.style.background = '';
            }
        }
    }
    function applyArenaFxSetting(key, value) {
        try {
            var patch = {};
            patch[key] = value;
            if (window.ArenaFX && typeof window.ArenaFX.applySettings === 'function') {
                window.ArenaFX.applySettings(patch);
            }
        } catch (e) {}
        syncArenaFxModalUi();
    }
    function toggleArenaFxPanel() {
        var modal = document.getElementById('arena-fx-modal');
        if (!modal) return;
        try { playScrollSound(); } catch (e) {}
        var isOpen = (modal.style.display === 'flex' || modal.classList.contains('open'));
        if (isOpen) {
            modal.style.display = 'none';
            try { modal.classList.remove('open'); } catch (e2) {}
        } else {
            closeOtherArenaModals('fx');
            try { if (modal.parentNode !== document.body) document.body.appendChild(modal); } catch (e4) {}
            modal.style.display = 'flex';
            try { modal.classList.add('open'); } catch (e3) {}
            modal.style.pointerEvents = 'auto';
            modal.style.visibility = 'visible';
            modal.style.position = 'fixed';
            modal.style.left = modal.style.left || '390px';
            modal.style.top = modal.style.top || '250px';
            modal.style.zIndex = '2147482600';
            syncArenaFxModalUi();
        }
        if (typeof window.updateCanvasPointerEvents === 'function') window.updateCanvasPointerEvents();
    }

    window.closeOtherArenaModals = closeOtherArenaModals;
    window.closeOther = closeOtherArenaModals;
    window.toggleSettings = toggleSettings;
    window.toggleArenaFxPanel = toggleArenaFxPanel;
    window.applyArenaFxSetting = applyArenaFxSetting;
    window.syncArenaFxModalUi = syncArenaFxModalUi;
    window.toggleArenaSettingsPanel = function() {
        if (typeof window.toggleSettings === 'function') window.toggleSettings();
    };
    window.openWelcome = openWelcome;
    window.closeWelcome = closeWelcome;
    window.toggleEventsModal = toggleEventsModal;
    window.toggleQuestsModal = toggleQuestsModal;
    window.toggleArenaMenuPopup = toggleArenaMenuPopup;
    window.switchArenaMenuTab = switchArenaMenuTab;
    window.openEventsScrollOverlay = openEventsScrollOverlay;

    function wrapGlobal(name) {
        try {
            var original = window[name];
            if (typeof original !== 'function') return;
            if (original._wrapped) return;
            var wrapped = function() {
                try { window.addArenaDebugError('click', name, 'start', ''); } catch (e) {}
                try {
                    var r = original.apply(this, arguments);
                    try { window.addArenaDebugError('click', name, 'success', ''); } catch (e2) {}
                    return r;
                } catch (err) {
                    try {
                        window.addArenaDebugError('error', name, (err && err.message) ? err.message : 'Unbekannt', (err && err.stack) ? String(err.stack).substring(0, 400) : '');
                        openArenaDebugger();
                    } catch (e3) {}
                    throw err;
                }
            };
            wrapped._wrapped = true;
            window[name] = wrapped;
        } catch (e) {}
    }
    function instrumentArenaDebug() {
        return;
        var MODAL_MAP = {
            toggleSettings: 'settings-modal',
            toggleEventsModal: 'events-modal-overlay',
            openWelcome: 'welcome-modal',
            toggleQuestsModal: 'quests-modal-overlay',
            toggleArenaMapModal: 'arena-map-modal',
            toggleArenaMenuPopup: 'arena-menu-popup'
        };
        function hookGlobal(name) {
            try {
                var current = window[name];
                var store = current;
                Object.defineProperty(window, name, {
                    configurable: true,
                    enumerable: true,
                    get: function() { return store; },
                    set: function(fn) {
                        try {
                            if (typeof fn === 'function') {
                                var wrapped = function() {
                                    try { window.addArenaDebugError('click', name, 'start', ''); } catch (e) {}
                                    try {
                                        var r = fn.apply(this, arguments);
                                        try { window.addArenaDebugError('click', name, 'success', ''); } catch (e2) {}
                                        try {
                                            var id = MODAL_MAP[name];
                                            if (id) reportOpenState(id, document.getElementById(id));
                                        } catch (e3) {}
                                        return r;
                                    } catch (err) {
                                        try {
                                            window.addArenaDebugError('error', name, (err && err.message) ? err.message : 'Unbekannt', (err && err.stack) ? String(err.stack).substring(0, 400) : '');
                                            openArenaDebugger();
                                        } catch (e4) {}
                                        throw err;
                                    }
                                };
                                wrapped._wrapped = true;
                                store = wrapped;
                            } else {
                                store = fn;
                            }
                        } catch (e) {}
                    }
                });
                if (typeof current === 'function') window[name] = current;
            } catch (e) {}
        }
        ['toggleSettings','toggleEventsModal','openWelcome','toggleQuestsModal','toggleArenaMapModal','toggleArenaMenuPopup','toggleChat','toggleSound','showSummary'].forEach(function(n){
            wrapGlobal(n);
            hookGlobal(n);
        });
        try {
            window.addEventListener('error', function(ev) {
                try {
                    var msg = ev && ev.message ? ev.message : 'Unbekannter Fehler';
                    var src = ev && ev.filename ? ev.filename : '(quelle unbekannt)';
                    var ln = ev && ev.lineno ? String(ev.lineno) : '';
                    var col = ev && ev.colno ? String(ev.colno) : '';
                    window.addArenaDebugError('window.error', src, msg, 'line=' + ln + ', col=' + col);
                    openArenaDebugger();
                } catch (e) {}
            });
            window.addEventListener('unhandledrejection', function(ev) {
                try {
                    var r = ev && ev.reason ? ev.reason : '(kein reason)';
                    var msg = (typeof r === 'string') ? r : (r && r.message ? r.message : JSON.stringify(r));
                    window.addArenaDebugError('promise', 'unhandledrejection', msg, '');
                    openArenaDebugger();
                } catch (e) {}
            });
            document.addEventListener('click', function(e) {
                var t = e.target;
                if (!t || typeof t.closest !== 'function') return;
                var btn = t.closest('.aog-btn, .aog-side-btn');
                if (!btn) return;
                var text = (btn.textContent || '').trim();
                var id = btn.id || '';
                window.addArenaDebugError('click', 'button', text, id);
            }, true);
        } catch (e) {}
    }
    // instrumentArenaDebug disabled

    // Tabs im Menü-Popup klickbar machen (falls inline-Skript nicht läuft)
    (function() {
        function bindTabs() {
            var popupTabs = document.querySelectorAll('#arena-menu-popup .arena-menu-tab');
            popupTabs.forEach(function(tab) {
                if (tab._menuTabBound) return;
                tab._menuTabBound = true;
                tab.addEventListener('click', function() {
                    var t = tab.getAttribute('data-tab');
                    if (t) switchArenaMenuTab(t);
                });
            });
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindTabs);
        else bindTabs();
        setTimeout(bindTabs, 300);
    })();

    (function() {
        function bindTopMenuButtons() {
            var welcomeBtn = document.getElementById('arena-welcome-btn');
            if (welcomeBtn && !welcomeBtn._topBound) {
                welcomeBtn._topBound = true;
                welcomeBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation(); else e.stopPropagation();
                    openWelcome(true);
                }, true);
            }
            var settingsBtn = document.getElementById('settings-top-btn');
            if (settingsBtn && !settingsBtn._topBound) {
                settingsBtn._topBound = true;
                settingsBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                        if (typeof window.toggleArenaSettingsPanel === 'function') window.toggleArenaSettingsPanel();
                        else if (typeof window.toggleSettings === 'function') window.toggleSettings();
                    } catch (_) {}
                    var sm = document.getElementById('settings-modal');
                    if (sm && (sm.style.display === '' || sm.style.display === 'none')) {
                        sm.style.display = 'flex';
                        sm.classList.add('open');
                        sm.style.pointerEvents = 'auto';
                        sm.style.visibility = 'visible';
                        sm.style.zIndex = sm.style.zIndex || '10020';
                    }
                }, true);
            }
            var fxBtn = document.getElementById('fx-top-btn');
            if (fxBtn && !fxBtn._topBound) {
                fxBtn._topBound = true;
                fxBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
                    try {
                        if (typeof window.toggleArenaFxPanel === 'function') window.toggleArenaFxPanel();
                    } catch (_) {}
                    var fm = document.getElementById('arena-fx-modal');
                    if (fm && (fm.style.display === '' || fm.style.display === 'none')) {
                        try { closeOtherArenaModals('fx'); } catch (_) {}
                        try { if (fm.parentNode !== document.body) document.body.appendChild(fm); } catch (_) {}
                        fm.style.display = 'flex';
                        try { fm.classList.add('open'); } catch (_) {}
                        fm.style.pointerEvents = 'auto';
                        fm.style.visibility = 'visible';
                        fm.style.position = 'fixed';
                        fm.style.left = fm.style.left || '390px';
                        fm.style.top = fm.style.top || '250px';
                        fm.style.zIndex = '2147482600';
                        try { if (typeof window.syncArenaFxModalUi === 'function') window.syncArenaFxModalUi(); } catch (_) {}
                    }
                }, true);
            }
            var eventsBtn = document.getElementById('events-top-btn');
            if (eventsBtn && !eventsBtn._topBound) {
                eventsBtn._topBound = true;
                eventsBtn.addEventListener('click', function(e) {
                    e.preventDefault();
                    e.stopPropagation();
                    try { if (typeof window.toggleEventsModal === 'function') window.toggleEventsModal(); } catch (_) {}
                    var ov = document.getElementById('events-modal-overlay');
                    if (ov && (ov.style.display === '' || ov.style.display === 'none')) {
                        ov.classList.add('open');
                        ov.style.display = 'block';
                        ov.style.pointerEvents = 'auto';
                        ov.style.visibility = 'visible';
                        ov.style.zIndex = '100';
                    }
                }, true);
            }
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindTopMenuButtons);
        else bindTopMenuButtons();
        setTimeout(bindTopMenuButtons, 300);
        function bindQuestsBtn() {
            var btn = document.getElementById('quests-side-btn');
            if (!btn || btn._questsBound) return;
            btn._questsBound = true;
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                toggleQuestsModal();
            }, true);
            window.addArenaDebugError('bind', 'Quests-Button gebunden', 'ok', '');
        }
        function bindEventsBtn() {
            var btn = document.getElementById('events-side-btn');
            if (!btn || btn._eventsBound) return;
            btn._eventsBound = true;
            btn.addEventListener('click', function(e) {
                e.preventDefault();
                e.stopPropagation();
                try { if (typeof window.toggleEventsModal === 'function') window.toggleEventsModal(); } catch (_) {}
                var ov = document.getElementById('events-modal-overlay');
                if (ov && (ov.style.display === '' || ov.style.display === 'none')) {
                    ov.classList.add('open');
                    ov.style.display = 'block';
                    ov.style.pointerEvents = 'auto';
                    ov.style.visibility = 'visible';
                    ov.style.zIndex = '100';
                }
            }, true);
            window.addArenaDebugError('bind', 'Events-Button gebunden', 'ok', '');
        }
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindQuestsBtn);
        else bindQuestsBtn();
        setTimeout(bindQuestsBtn, 300);
        if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindEventsBtn);
        else bindEventsBtn();
        setTimeout(bindEventsBtn, 300);
    })();

    // Klick-Delegation nur für MENÜ-Buttons (Quests nur per onclick, damit kein Doppeltoggle)
    var lastRun = 0;
    var lastBtnId = '';
    function handleModalClick(e) {
        var t = e.target;
        if (!t || typeof t.closest !== 'function') return;
        var btn = t.closest('#arena-menu-btn') || t.closest('#arena-menu-side-btn');
        if (!btn) return;
        var id = btn.id;
        var now = Date.now();
        if (id === lastBtnId && (now - lastRun < 400)) return;
        lastRun = now;
        lastBtnId = id;
        e.preventDefault();
        e.stopPropagation();
        if (typeof window.toggleArenaMenuPopup === 'function') window.toggleArenaMenuPopup();
    }
    document.addEventListener('click', handleModalClick, true);
    document.addEventListener('click', function (e) {
        var t = e.target;
        if (!t || typeof t.closest !== 'function') return;
        var modal = document.getElementById('welcome-modal');
        if (!modal || !modal.classList.contains('open')) return;
        var closeHit = t.closest('.intro-close-x') || t.closest('.intro-close-btn');
        var backdrop = (t === modal);
        if (!closeHit && !backdrop) return;
        e.preventDefault();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        else e.stopPropagation();
        closeWelcome();
    }, true);

    // Delegation entfernt – direkte Button-IDs werden gebunden

    // Fallback: Klick auf „?“ (Welcome) erzwingen – unabhängig von inline onclick
    document.addEventListener('click', function(e) {
        var t = e.target;
        if (!t || typeof t.closest !== 'function') return;
        var btn = t.closest('#arena-welcome-btn');
        if (!btn) return;
        e.preventDefault();
        if (typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        else e.stopPropagation();
        openWelcome(true);
        window.addArenaDebugError('welcome', 'Button-Klick', 'ok', '');
    }, true);

    // Willkommens-Modal beim ersten Besuch
    function showWelcomeIfNeeded() {
        checkWelcome();
    }
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', showWelcomeIfNeeded);
    } else {
        showWelcomeIfNeeded();
    }
    setTimeout(showWelcomeIfNeeded, 500);
    try { if (new URLSearchParams(window.location.search).get('debug') === '1') ensureDebugConsole(); } catch (e) {}
})();
