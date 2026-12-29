/**
 * Arena-Loader: Asset-Prefetch + get_level-Cache (extern, unabhängig von PHP-String-Escaping).
 */
(function (w) {
    'use strict';

    function readBootCfg() {
        var el = document.getElementById('loader-boot-data');
        if (el && el.textContent) {
            try {
                var parsed = JSON.parse(el.textContent);
                if (parsed && typeof parsed === 'object') return parsed;
            } catch (e) {
                console.error('[loader] boot-data JSON:', e);
            }
        }
        return w.__LOADER_BOOT || null;
    }

    function boot() {
        var cfg = readBootCfg();
        if (!cfg || typeof cfg !== 'object') {
            var missTxt = document.getElementById('loading-text');
            if (missTxt) {
                missTxt.textContent = 'Loader-Konfiguration fehlt — Seite neu laden';
                missTxt.classList.add('is-error');
            }
            console.error('[loader] __LOADER_BOOT fehlt');
            return;
        }

        var i18n = cfg.i18n || {};
        var assetList = Array.isArray(cfg.assets) ? cfg.assets.slice() : [];
        var itemsLoaded = 0;
        var bar = document.getElementById('loading-bar');
        var txt = document.getElementById('loading-text');
        var targetArenaId = parseInt(cfg.targetArenaId, 10) || 1;
        var isMission = !!cfg.isMission;
        var isBattleRoyale = !!cfg.isBattleRoyale;
        var isClan = !!cfg.isClan;
        var hasClan = !!cfg.hasClan;
        var targetMissionId = parseInt(cfg.targetMissionId, 10) || 0;
        var targetBattleRoyaleId = parseInt(cfg.targetBattleRoyaleId, 10) || 0;
        var duelRoomIdForEmbed = parseInt(cfg.duelRoomIdForEmbed, 10) || 0;

        function fetchWithTimeout(url, options, ms) {
            var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            var id = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms || 15000);
            var opts = options || {};
            if (ctrl) opts.signal = ctrl.signal;
            return fetch(url, opts).then(function (r) {
                clearTimeout(id);
                return r;
            }).catch(function (e) {
                clearTimeout(id);
                throw e;
            });
        }

        var autoDeviceType = (function () {
            var ua = (navigator.userAgent || '').toLowerCase();
            var touch = ('ontouchstart' in w) || ((navigator.maxTouchPoints || 0) > 0);
            var vw = Math.min(w.innerWidth || 0, screen.width || 0);
            var isIpad = ua.indexOf('ipad') >= 0;
            var isAndroid = ua.indexOf('android') >= 0;
            var isMobileUA = ua.indexOf('mobile') >= 0 || ua.indexOf('iphone') >= 0;
            if (touch && (isIpad || (!isMobileUA && isAndroid) || vw >= 768)) return 'tablet';
            if (touch && (isMobileUA || vw < 768)) return 'mobile';
            return 'desktop';
        })();

        function getDeviceOverrideFromQuery() {
            try {
                var p = new URLSearchParams(w.location.search || '');
                var v = (p.get('force_device') || '').toLowerCase();
                return (v === 'desktop' || v === 'tablet') ? v : null;
            } catch (e) { return null; }
        }

        function getStoredDeviceOverride() {
            try {
                var v = (localStorage.getItem('arena_device_override') || '').toLowerCase();
                return (v === 'desktop' || v === 'tablet') ? v : null;
            } catch (e) { return null; }
        }

        var deviceOverride = getDeviceOverrideFromQuery();
        if (!deviceOverride) deviceOverride = getStoredDeviceOverride();
        var deviceType = deviceOverride || autoDeviceType;

        function updateDeviceModeUI() {
            try {
                var current = deviceOverride || 'auto';
                document.querySelectorAll('[data-device-mode]').forEach(function (el) {
                    el.classList.toggle('active', el.getAttribute('data-device-mode') === current);
                });
            } catch (e) {}
        }

        function updateDeviceLabel() {
            try {
                if (!txt) return;
                txt.innerText = String(i18n.status_start || '…') + String(i18n.device_label || '') + deviceType;
            } catch (e) {}
        }

        function setDeviceOverride(mode) {
            if (mode === 'desktop' || mode === 'tablet') {
                deviceOverride = mode;
                try { localStorage.setItem('arena_device_override', mode); } catch (e) {}
                deviceType = mode;
            } else {
                deviceOverride = null;
                try { localStorage.removeItem('arena_device_override'); } catch (e) {}
                deviceType = autoDeviceType;
            }
            try { localStorage.setItem('arena_device', deviceType); } catch (e) {}
            updateDeviceModeUI();
            updateDeviceLabel();
        }

        try { localStorage.setItem('arena_device', deviceType); } catch (e) {}
        updateDeviceModeUI();
        updateDeviceLabel();
        try {
            document.querySelectorAll('[data-device-mode]').forEach(function (el) {
                el.addEventListener('click', function () { setDeviceOverride(el.getAttribute('data-device-mode')); });
            });
        } catch (e) {}

        function updatePortcullis(percent) {
            var gate = document.getElementById('loader-portcullis');
            if (!gate) return;
            var lift = Math.min(108, Math.max(0, percent * 1.08));
            gate.style.transform = 'translateY(-' + lift.toFixed(1) + '%)';
            if (percent >= 100) gate.classList.add('is-open');
        }

        var loaderBriefScheduled = false;
        var loaderBriefEnemyInitStarted = false;

        function initLoaderBriefEnemyPreview() {
            if (loaderBriefEnemyInitStarted) return;
            loaderBriefEnemyInitStarted = true;
            if (typeof w.__initLoaderBriefEnemy3d === 'function') w.__initLoaderBriefEnemy3d();
        }

        function showLoaderControlsBrief() {
            if (isClan && !hasClan) return;
            var overlay = document.getElementById('loader-overlay');
            var brief = document.getElementById('loader-controls-brief');
            if (overlay) overlay.classList.add('is-brief-visible');
            if (brief) brief.setAttribute('aria-hidden', 'false');
            initLoaderBriefEnemyPreview();
        }

        function scheduleLoaderControlsBrief() {
            if (loaderBriefScheduled) return;
            loaderBriefScheduled = true;
            setTimeout(showLoaderControlsBrief, 3000);
        }

        function updateProgress() {
            itemsLoaded++;
            var total = assetList.length || 1;
            var percent = Math.floor((itemsLoaded / total) * 100);
            if (bar) bar.style.width = percent + '%';
            updatePortcullis(percent);
            if (txt) txt.innerText = String(i18n.loading_asset || 'Lade Asset') + ' ' + itemsLoaded + ' / ' + assetList.length;
            if (itemsLoaded >= assetList.length) {
                if (txt) {
                    txt.innerText = String(i18n.loading_done || 'Fertig');
                    txt.classList.add('is-done');
                }
                updatePortcullis(100);
                scheduleLoaderControlsBrief();
            }
        }
        w.loaderUpdateProgress = updateProgress;

        function loadItem(url) {
            var fetchUrl = (typeof w.__arenaGlbUrl === 'function') ? w.__arenaGlbUrl(url) : url;
            return fetchWithTimeout(fetchUrl, {}, 15000).then(function (res) {
                if (!res.ok) throw new Error('404');
                return res.blob();
            }).then(function () {
                updateProgress();
            }).catch(function () {
                console.warn(String(i18n.warn_prefix || 'Fehler bei: ') + url);
                updateProgress();
            });
        }

        function loaderShowError(msg) {
            try {
                if (txt) {
                    txt.innerText = String(msg || 'Loader-Fehler');
                    txt.classList.add('is-error');
                }
                console.error('[loader]', msg);
            } catch (e) {}
        }

        w.startArenaGame = function startArenaGame() {
            if (isClan && !hasClan) return;
            try {
                sessionStorage.setItem('arena_skip_beforeunload_once', '1');
                sessionStorage.removeItem('arena_reload_exit');
                sessionStorage.removeItem('arena_user_left_via_ui');
                sessionStorage.setItem('arena_intentional_entry', '1');
            } catch (e) {}
            var freshQ = '&arena_fresh=1&allow_arena=1';
            var goArena = function (url) {
                try { w.location.replace(url); } catch (_) { w.location.href = url; }
            };
            var navigate = function () {
                if (isBattleRoyale && targetBattleRoyaleId > 0) {
                    goArena('index.php?page=arena&embedded=1&type=battle_royale&id=' + targetBattleRoyaleId + '&league=' + targetArenaId + '&device=' + deviceType + freshQ);
                } else if (isMission && targetMissionId > 0) {
                    goArena('index.php?page=arena&embedded=1&type=mission&id=' + targetMissionId + '&device=' + deviceType + freshQ);
                } else {
                    var dq = (duelRoomIdForEmbed > 0 && !isClan) ? ('&duel_room_id=' + duelRoomIdForEmbed) : '';
                    goArena(isClan
                        ? ('index.php?page=arena&embedded=1&type=clan&league=' + targetArenaId + '&device=' + deviceType + freshQ)
                        : ('index.php?page=arena&embedded=1&league=' + targetArenaId + dq + '&device=' + deviceType + freshQ));
                }
            };
            fetch('api/gameloop.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ action: 'refresh_arena_entry_grant' })
            }).then(navigate).catch(navigate);
        };

        w.__loaderStartPreload = function loaderStartPreload() {
            if (txt) txt.innerText = String(i18n.loading_asset || 'Lade Asset') + ' …';
            var uniq = new Set(assetList);
            var norm = function (u) {
                var s = String(u || '');
                if (!s) return null;
                return (s.indexOf('http') === 0 || s.indexOf('//') === 0) ? s : s.replace(/^\//, '');
            };

            return fetchWithTimeout(
                'api/get_level.php?league=' + encodeURIComponent(String(targetArenaId)) +
                ((isBattleRoyale && targetBattleRoyaleId > 0) ? ('&type=battle_royale&id=' + encodeURIComponent(String(targetBattleRoyaleId))) : '') +
                '&_t=' + Date.now(),
                { credentials: 'include' },
                15000
            ).then(function (res) { return res.json(); }).then(function (data) {
                if (data && data.error !== true) {
                    try {
                        localStorage.setItem('arena_prefetch_data_' + String(targetArenaId), JSON.stringify({ ts: Date.now(), data: data }));
                    } catch (e) {}
                    if (data.floor_texture) {
                        var ft = norm(data.floor_texture);
                        if (ft) uniq.add(ft);
                    }
                }
            }).catch(function (e) {
                console.warn('[loader] get_level:', e);
            }).then(function () {
                try {
                    var saved = JSON.parse(localStorage.getItem('arena_manifest_' + String(targetArenaId || '')) || '[]');
                    if (Array.isArray(saved)) {
                        saved.forEach(function (u) {
                            var rel = norm(u);
                            if (!rel || /\.(glb|fbx)$/i.test(rel)) return;
                            uniq.add(rel);
                        });
                    }
                } catch (e) {}
                var finalList = Array.from(uniq);
                var isModel = function (u) { return /\.(glb|fbx)$/i.test(String(u || '')); };
                var modelUrls = finalList.filter(isModel);
                var otherUrls = finalList.filter(function (u) { return !isModel(u); });
                assetList.length = 0;
                finalList.forEach(function (u) { assetList.push(u); });
                itemsLoaded = 0;
                if (bar) bar.style.width = '0%';
                if (txt) txt.innerText = String(i18n.loading_asset || 'Lade Asset') + ' 0 / ' + assetList.length;

                var cachedOther = [];
                var nonCachedOther = otherUrls.slice();
                var cachePromise = Promise.resolve();
                if ('caches' in w) {
                    cachePromise = caches.open('aog-arena-assets-v1').then(function (cache) {
                        return Promise.all(otherUrls.map(function (u) {
                            return cache.match(u).then(function (r) { return !!r; }).catch(function () { return false; });
                        })).then(function (checks) {
                            cachedOther = otherUrls.filter(function (_, i) { return checks[i]; });
                            nonCachedOther = otherUrls.filter(function (_, i) { return !checks[i]; });
                        });
                    }).catch(function () {});
                }
                return cachePromise.then(function () {
                    cachedOther.forEach(function () { updateProgress(); });
                    nonCachedOther.forEach(function (url) { loadItem(url); });

                    function runModels() {
                        if (!modelUrls.length) {
                            if (assetList.length === 0) updateProgress();
                            return Promise.resolve();
                        }
                        if (typeof w.__loaderModelPreload === 'function') {
                            return w.__loaderModelPreload(modelUrls).catch(function (e) {
                                console.warn('[loader] model preload:', e);
                                modelUrls.forEach(function (url) { loadItem(url); });
                            });
                        }
                        modelUrls.forEach(function (url) { loadItem(url); });
                        return Promise.resolve();
                    }

                    var waitUntil = Date.now() + 5000;
                    function waitModels() {
                        if (typeof w.__loaderModelPreload === 'function' || Date.now() >= waitUntil) {
                            return runModels();
                        }
                        return new Promise(function (r) { setTimeout(r, 50); }).then(waitModels);
                    }
                    return waitModels();
                }).then(function () {
                    setTimeout(function () {
                        if (itemsLoaded < assetList.length && bar && txt) {
                            itemsLoaded = assetList.length;
                            bar.style.width = '100%';
                            updatePortcullis(100);
                            txt.innerText = String(i18n.loading_done || 'Fertig');
                            txt.classList.add('is-done');
                            scheduleLoaderControlsBrief();
                        }
                    }, 30000);
                });
            });
        };

        w.__loaderStartPreload().catch(function (e) {
            loaderShowError((e && e.message) ? e.message : String(e));
        });
    }

    function runBoot() {
        try {
            boot();
        } catch (e) {
            var errTxt = document.getElementById('loading-text');
            var msg = (e && e.message) ? e.message : String(e);
            if (errTxt) {
                errTxt.textContent = 'Loader-Fehler: ' + msg;
                errTxt.classList.add('is-error');
            }
            console.error('[loader] boot:', e);
        }
    }

    runBoot();
})(window);
