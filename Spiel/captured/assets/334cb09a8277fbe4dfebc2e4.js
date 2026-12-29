/**
 * GLB-Pfade normalisieren und mit der Dateizeit versehen.
 * Cache-Control ist ein Jahr immutable — ohne neue ?v= bleibt das alte Modell im Browser.
 */
(function (w) {
    'use strict';

    function glbMtimeQuery(base) {
        var cfg = null;
        try { cfg = w.ArenaConfig || w.MissionConfig || null; } catch (e) { cfg = null; }
        var map = cfg && cfg.glbFileMtimes;
        if (!map) return '';
        var key = String(base || '').replace(/\\/g, '/').toLowerCase();
        var marker = 'assets/';
        var at = key.indexOf(marker);
        if (at >= 0) key = key.slice(at + marker.length);
        var v = map[key];
        if (!v) return '';
        return '?v=' + encodeURIComponent(String(v));
    }

    function arenaGlbUrl(path) {
        if (path == null || typeof path !== 'string') return path;
        var raw = path.trim();
        if (!raw || raw.indexOf('data:') === 0 || raw.indexOf('blob:') === 0) {
            return raw;
        }
        var rel = raw;
        if (/^https?:\/\//i.test(raw) || raw.indexOf('//') === 0) {
            var abs = raw.match(/^(?:https?:)?\/\/[^/]+(\/.*)$/i);
            rel = abs ? abs[1] : raw;
        }
        rel = String(rel).replace(/^\/+/, '');
        var qIdx = rel.indexOf('?');
        var base = qIdx >= 0 ? rel.slice(0, qIdx) : rel;
        if (/^public\//i.test(base) && base.toLowerCase().indexOf('/assets/') < 0) {
            base = base.substring(base.indexOf('/') + 1);
        }
        if (!/\.(glb|gltf|fbx)$/i.test(base)) {
            return raw.replace(/^\/+/, '');
        }
        var markerModels = 'assets/models/';
        var ix = base.toLowerCase().indexOf(markerModels);
        if (ix > 0) base = base.slice(ix);
        var markerModele = 'assets/modele/';
        var iy = base.toLowerCase().indexOf(markerModele);
        if (iy > 0) base = base.slice(iy);
        if (base.indexOf('/') === -1) {
            base = 'assets/modele/objekte/' + base;
        }
        return base + glbMtimeQuery(base);
    }

    function resolveLoaderUrl(url) {
        var resolved = arenaGlbUrl(url);
        if (typeof w.resolveGameAsset === 'function') {
            resolved = w.resolveGameAsset(resolved, { original: resolved });
        }
        return resolved;
    }

    function wrapGltfLoader(loader) {
        if (!loader || loader.__arenaGlbWrapped) return loader;
        if (typeof loader.loadAsync === 'function') {
            var rawAsync = loader.loadAsync.bind(loader);
            loader.loadAsync = function (url) {
                var args = Array.prototype.slice.call(arguments, 1);
                return rawAsync.apply(loader, [resolveLoaderUrl(url)].concat(args));
            };
        }
        if (typeof loader.load === 'function') {
            var rawLoad = loader.load.bind(loader);
            loader.load = function (url) {
                var args = Array.prototype.slice.call(arguments, 1);
                return rawLoad.apply(loader, [resolveLoaderUrl(url)].concat(args));
            };
        }
        loader.__arenaGlbWrapped = true;
        return loader;
    }

    function wrapGltfLoaderPrototype() {
        var Ctor = w.GLTFLoader || (w.THREE && w.THREE.GLTFLoader);
        if (!Ctor || !Ctor.prototype || Ctor.prototype.__arenaGlbProtoWrapped) return;
        var proto = Ctor.prototype;
        if (typeof proto.loadAsync === 'function') {
            var rawAsync = proto.loadAsync;
            proto.loadAsync = function (url) {
                var args = Array.prototype.slice.call(arguments, 1);
                return rawAsync.apply(this, [resolveLoaderUrl(url)].concat(args));
            };
        }
        if (typeof proto.load === 'function') {
            var rawLoad = proto.load;
            proto.load = function (url) {
                var args = Array.prototype.slice.call(arguments, 1);
                return rawLoad.apply(this, [resolveLoaderUrl(url)].concat(args));
            };
        }
        proto.__arenaGlbProtoWrapped = true;
    }
    try { wrapGltfLoaderPrototype(); } catch (_p) {}

    w.__arenaGlbUrl = arenaGlbUrl;
    try {
        var epochCfg = w.ArenaConfig || w.MissionConfig;
        var epochMap = epochCfg && epochCfg.glbFileMtimes;
        if (epochMap && w.localStorage && w.caches) {
            var epoch = 0;
            for (var epochKey in epochMap) {
                if (!Object.prototype.hasOwnProperty.call(epochMap, epochKey)) continue;
                var epochN = parseInt(epochMap[epochKey], 10) || 0;
                if (epochN > epoch) epoch = epochN;
            }
            if (epoch) {
                var epochPrev = w.localStorage.getItem('arena_glb_epoch');
                if (epochPrev !== String(epoch)) {
                    w.localStorage.setItem('arena_glb_epoch', String(epoch));
                    w.caches.delete('aog-arena-assets-v1');
                }
            }
        }
    } catch (_epoch) {}
    w.__arenaWrapGltfLoader = wrapGltfLoader;
    w.__arenaWrapGltfLoaderPrototype = wrapGltfLoaderPrototype;
    try { wrapGltfLoaderPrototype(); } catch (_p0) {}
    try { setTimeout(wrapGltfLoaderPrototype, 0); setTimeout(wrapGltfLoaderPrototype, 50); } catch (_p1) {}
    try {
        if (typeof w.absoluteGameAssetUrl !== 'function' && typeof w.resolveGameAsset === 'function') {
            w.absoluteGameAssetUrl = function (u) {
                return w.resolveGameAsset(u, { original: u });
            };
        }
    } catch (_abs) {}
})(window);
