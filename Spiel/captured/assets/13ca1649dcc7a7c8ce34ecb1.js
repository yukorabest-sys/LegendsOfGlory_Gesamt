/**
 * Zentrale Asset-Auflösung: Browser = bestehende HTTPS-URL, Desktop/Steam = lokaler tiny_http-Root.
 * Kein file://. Keine OS-Pfade. Eine Stelle für Three.js, Audio und HTML-Asset-URLs.
 */
(function (w) {
    'use strict';

    var STATIC_RE = /\.(glb|gltf|fbx|bin|png|webp|jpe?g|gif|svg|ktx2?|dds|mp3|ogg|wav|wasm)(\?|#|$)/i;
    var ASSETS_MARKER = '/assets/';

    function clientCfg() {
        try {
            return w.__LOG_CLIENT || null;
        } catch (e) {
            return null;
        }
    }

    function isDesktop() {
        var cfg = clientCfg();
        if (cfg && (cfg.preferLocalModels || cfg.localAssetOrigin || cfg.assetMode === 'local' || cfg.assetMode === 'steam')) {
            return true;
        }
        try {
            return !!(w.__TAURI__ || w.__TAURI_INTERNALS__);
        } catch (e2) {
            return false;
        }
    }

    function remoteFallbackEnabled() {
        var cfg = clientCfg();
        if (cfg && cfg.remoteAssetFallback != null) {
            var v = cfg.remoteAssetFallback;
            if (v === 1 || v === '1' || v === true || v === 'true') return true;
            if (v === 0 || v === '0' || v === false || v === 'false') return false;
        }
        try {
            if (String(w.STEAM_ASSET_REMOTE_FALLBACK || '') === '1') return true;
        } catch (e) {}
        var cfg2 = clientCfg();
        if (cfg2 && cfg2.buildType === 'steam') return false;
        return false;
    }

    function auditEnabled() {
        var cfg = clientCfg();
        if (cfg && (cfg.assetAudit === 1 || cfg.assetAudit === true || cfg.assetAudit === '1')) return true;
        try {
            if (String(w.LEGENDS_ASSET_AUDIT || '') === '1') return true;
            if (w.localStorage && w.localStorage.getItem('LEGENDS_ASSET_AUDIT') === '1') return true;
        } catch (e) {}
        return false;
    }

    function logicalFromUrl(url) {
        var raw = String(url == null ? '' : url);
        if (!raw) return '';
        if (/^(data:|blob:|ipc:)/i.test(raw)) return '';
        var rel = raw;
        var abs = raw.match(/^(?:https?:)?\/\/[^/]+(\/.*)$/i);
        if (abs) rel = abs[1];
        rel = rel.replace(/\\/g, '/');
        var q = rel.indexOf('?');
        var h = rel.indexOf('#');
        var cut = rel.length;
        if (q >= 0 && q < cut) cut = q;
        if (h >= 0 && h < cut) cut = h;
        rel = rel.slice(0, cut);
        var idx = rel.toLowerCase().indexOf(ASSETS_MARKER);
        if (idx >= 0) rel = rel.substring(idx + 1);
        else rel = rel.replace(/^\/+/, '');
        if (rel.indexOf('public/assets/') === 0) rel = rel.substring('public/'.length);
        return rewriteBareModelLogical(rel);
    }

    /**
     * get_level trees often store only "Kreuz.glb". GLTFLoader.setPath(pageDir)
     * would then request /public/Kreuz.glb. Map basename 3D files to the deko folder.
     */
    function rewriteBareModelLogical(rel) {
        var s = String(rel || '').replace(/^\/+/, '');
        if (!s) return rel;
        if (/^public\//i.test(s) && s.toLowerCase().indexOf('/assets/') < 0) {
            s = s.substring(s.indexOf('/') + 1);
        }
        if (s.indexOf('/') !== -1) return rel;
        if (!/\.(glb|gltf|fbx)$/i.test(s)) return rel;
        return 'assets/modele/objekte/' + s;
    }

    function isStaticLogical(rel) {
        if (!rel) return false;
        if (!rel.startsWith('assets/')) return false;
        if (rel.indexOf('assets/vendor/draco/') === 0) return true;
        if (rel.indexOf('assets/js/') === 0) {
            if (/\.wasm(\?|#|$)/i.test(rel)) return true;
            var cfgJs = clientCfg();
            return !!(cfgJs && String(cfgJs.buildType || '') === 'steam' && /\.m?js(\?|#|$)/i.test(rel));
        }
        return STATIC_RE.test(rel);
    }

    function localOrigin() {
        var cfg = clientCfg();
        if (!cfg || !cfg.localAssetOrigin) return '';
        return String(cfg.localAssetOrigin).replace(/\/$/, '');
    }

    function logMissing(id, expectedPath) {
        var cfg = clientCfg();
        var ver = (cfg && cfg.manifestVersion) ? String(cfg.manifestVersion) : '1';
        var line = 'ASSET_MISSING id=' + (id || '') + ' expected_path=' + (expectedPath || '') + ' manifest_version=' + ver;
        try { console.warn('[ASSET]', line); } catch (e) {}
        try {
            if (cfg && typeof cfg.debugLog === 'function') cfg.debugLog(line);
        } catch (e2) {}
    }

    function logAudit(payload) {
        if (!auditEnabled()) return;
        try {
            var parts = ['[ASSET]', payload.id || payload.path || '',
                'source=' + (payload.source || ''),
                payload.size != null ? ('size=' + payload.size) : '',
                payload.disk != null ? ('disk=' + payload.disk + 'ms') : '',
                payload.parse != null ? ('parse=' + payload.parse + 'ms') : '',
                payload.gpu != null ? ('gpu=' + payload.gpu + 'ms') : '',
                payload.total != null ? ('total=' + payload.total + 'ms') : '',
                payload.cache ? ('cache=' + payload.cache) : ''
            ].filter(Boolean);
            console.log(parts.join(' '));
        } catch (e) {}
    }

    /**
     * @param {string} logicalOrUrl Asset-ID oder bestehender relativer/absoluter Pfad
     * @param {{original?: string}} [opts]
     * @returns {string} URL für Loader
     */
    function resolveGameAsset(logicalOrUrl, opts) {
        opts = opts || {};
        var raw = String(logicalOrUrl == null ? '' : logicalOrUrl);
        if (!raw || /^(data:|blob:|ipc:)/i.test(raw)) return raw;
        var rel = logicalFromUrl(raw);
        var bareRewritten = rel && rel.indexOf('assets/modele/objekte/') === 0
            && String(raw).indexOf('assets/') < 0;
        if (!isDesktop()) {
            if (bareRewritten) {
                if (/^https?:\/\//i.test(raw)) {
                    try {
                        var abs = new URL(raw);
                        return abs.origin + '/public/' + rel;
                    } catch (eAbs) {
                        return rel;
                    }
                }
                return rel;
            }
            return opts.original != null ? opts.original : raw;
        }
        if (!isStaticLogical(rel)) {
            return opts.original != null ? opts.original : raw;
        }
        var origin = localOrigin();
        if (!origin) {
            return opts.original != null ? opts.original : raw;
        }
        if (raw.indexOf(origin + '/') === 0) return raw;
        var localUrl = origin + '/' + rel.replace(/^\/+/, '');
        if (auditEnabled()) {
            logAudit({ id: rel, path: rel, source: 'LOCAL' });
        }
        return localUrl;
    }

    function rememberRemote(url) {
        var rel = logicalFromUrl(url);
        if (!rel) return;
        w.__LOG_ASSET_REMOTE = w.__LOG_ASSET_REMOTE || {};
        w.__LOG_ASSET_REMOTE[rel] = String(url);
    }

    function fallbackUrlFor(failedUrl) {
        if (!remoteFallbackEnabled()) return '';
        var rel = logicalFromUrl(failedUrl);
        var map = w.__LOG_ASSET_REMOTE || {};
        if (rel && map[rel]) return map[rel];
        if (rel && /^assets\//.test(rel) && w.location && w.location.origin) {
            var base = String(w.location.origin).replace(/\/$/, '');
            var path = String(w.location.pathname || '/');
            var dir = path.lastIndexOf('/') >= 0 ? path.slice(0, path.lastIndexOf('/') + 1) : '/';
            return base + dir + rel;
        }
        return '';
    }

    function reportMissing(url) {
        var rel = logicalFromUrl(url) || String(url || '');
        logMissing(rel.replace(/[^a-zA-Z0-9]+/g, '.').replace(/^\.+|\.+$/g, ''), rel);
    }

    function installThreeModifier() {
        try {
            if (!w.THREE || !w.THREE.DefaultLoadingManager || typeof w.THREE.DefaultLoadingManager.setURLModifier !== 'function') {
                return;
            }
            var prev = w.__LOG_ASSET_PREV_MODIFIER;
            w.THREE.DefaultLoadingManager.setURLModifier(function (url) {
                var incoming = url;
                if (typeof prev === 'function') {
                    try { incoming = prev(url); } catch (e) {}
                }
                rememberRemote(incoming);
                return resolveGameAsset(incoming, { original: incoming });
            });
        } catch (e) {}
    }

    function isBarePublicModelUrl(url) {
        var s = String(url || '');
        return /\/public\/[^/]+\.(glb|gltf|fbx)(\?|$)/i.test(s)
            && s.toLowerCase().indexOf('/assets/') < 0;
    }

    /**
     * Absolute URL for fetch/Cache API. Never resolves a bare basename against document.baseURI.
     */
    function absoluteGameAssetUrl(logicalOrUrl) {
        var raw = String(logicalOrUrl == null ? '' : logicalOrUrl).trim();
        if (!raw || /^(data:|blob:|ipc:)/i.test(raw)) return '';
        var resolved = resolveGameAsset(raw, { original: raw });
        if (isBarePublicModelUrl(resolved) || isBarePublicModelUrl(raw)) {
            var relBare = rewriteBareModelLogical(logicalFromUrl(raw) || raw);
            if (relBare && relBare.indexOf('assets/') === 0) resolved = relBare;
            else return '';
        }
        if (/^https?:\/\//i.test(resolved) || /^http:\/\/127\.0\.0\.1/i.test(resolved)) {
            return isBarePublicModelUrl(resolved) ? '' : resolved;
        }
        var relPath = String(resolved).replace(/^\/+/, '');
        relPath = rewriteBareModelLogical(relPath);
        if (relPath.indexOf('assets/') !== 0 && /\.(glb|gltf|fbx)$/i.test(relPath) && relPath.indexOf('/') < 0) {
            relPath = 'assets/modele/objekte/' + relPath;
        }
        if (relPath.indexOf('/') < 0) return '';
        if (relPath.indexOf('assets/') === 0 && w.location && w.location.origin) {
            return String(w.location.origin).replace(/\/$/, '') + '/public/' + relPath;
        }
        return '';
    }

    function installCacheUrlGuard() {
        try {
            if (!w.Cache || !w.Cache.prototype || w.Cache.prototype.__logBareGlbGuarded) return;
            function fixReq(input) {
                var url = typeof input === 'string' ? input : (input && input.url);
                if (!url) return input;
                if (!/\.(glb|gltf|fbx)(\?|$)/i.test(String(url))) return input;
                var abs = absoluteGameAssetUrl(url);
                if (!abs || isBarePublicModelUrl(abs)) return null;
                return abs;
            }
            var add = w.Cache.prototype.add;
            w.Cache.prototype.add = function (req) {
                var n = fixReq(req);
                if (!n) return Promise.resolve();
                return add.call(this, n);
            };
            var addAll = w.Cache.prototype.addAll;
            if (typeof addAll === 'function') {
                w.Cache.prototype.addAll = function (reqs) {
                    var next = [];
                    (reqs || []).forEach(function (r) {
                        var n = fixReq(r);
                        if (n) next.push(n);
                    });
                    return addAll.call(this, next);
                };
            }
            w.Cache.prototype.__logBareGlbGuarded = true;
        } catch (e) {}
    }
    installCacheUrlGuard();
    (function purgeSteamArenaAssetCache() {
        var tries = 0;
        function run() {
            try {
                var cfg = clientCfg();
                var steam = !!(cfg && String(cfg.buildType || '') === 'steam');
                if (!steam) return;
                if (!w.caches || typeof w.caches.delete !== 'function') return;
                w.caches.delete('aog-arena-assets-v1');
            } catch (ePurge) {}
        }
        run();
        function retry() {
            tries += 1;
            run();
            if (tries < 4) {
                setTimeout(retry, tries * 750);
            }
        }
        setTimeout(retry, 400);
        if (w.document) {
            if (w.document.readyState === 'loading') {
                w.document.addEventListener('DOMContentLoaded', run);
            }
            w.addEventListener('pageshow', run);
        }
    })();
    w.resolveGameAsset = resolveGameAsset;
    w.absoluteGameAssetUrl = absoluteGameAssetUrl;
    w.__logAbsoluteGameAssetUrl = absoluteGameAssetUrl;
    w.__logResolveGameAsset = resolveGameAsset;
    w.__logCanonicalGameAsset = resolveGameAsset;
    w.__logAssetLogicalPath = logicalFromUrl;
    w.__logAssetReportMissing = reportMissing;
    w.__logAssetFallbackUrl = fallbackUrlFor;
    w.__logAssetAudit = logAudit;
    w.__logAssetInstallThreeModifier = installThreeModifier;
    w.__logAssetIsDesktop = isDesktop;
})(typeof window !== 'undefined' ? window : globalThis);
