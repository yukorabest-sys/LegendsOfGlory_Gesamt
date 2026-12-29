/**
 * GLTFLoader + DRACOLoader für Draco-komprimierte .glb (z. B. Priscus).
 * Draco wird lazy geladen — normale Arena-GLBs starten ohne WASM/Decoder-Init.
 */
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

let sharedDraco = null;

/** Decoder-Basis-URL (mit abschließendem /). */
export function arenaDracoDecoderPath() {
    try {
        const cfgClient = window.__LOG_CLIENT || null;
        if (cfgClient && cfgClient.localAssetOrigin && (cfgClient.preferLocalModels || cfgClient.assetMode === 'local' || cfgClient.assetMode === 'steam')) {
            const origin = String(cfgClient.localAssetOrigin).replace(/\/$/, '');
            return origin + '/assets/vendor/draco/gltf/';
        }
    } catch (_) {}
    try {
        const cfg = window.ArenaConfig || window.MissionConfig || {};
        const custom = cfg.dracoDecoderPath != null ? String(cfg.dracoDecoderPath).trim() : '';
        if (custom) return custom.endsWith('/') ? custom : custom + '/';
    } catch (_) {}
    try {
        const origin = window.location && window.location.origin;
        if (origin) return origin + '/assets/vendor/draco/gltf/';
    } catch (_) {}
    return '/assets/vendor/draco/gltf/';
}

/** Nur Pfade, die tatsächlich KHR_draco_mesh_compression nutzen. */
export function arenaModelPathNeedsDraco(url) {
    const s = String(url || '').toLowerCase().replace(/\\/g, '/');
    if (!s) return false;
    // priscus: Charakter-Tiers; lionm: Arena-Pet / Rufrolle (idle/walk/attack/dead)
    return s.indexOf('priscus') >= 0 || /\/lionm\/?|lionm_/.test(s);
}

export function getArenaDracoLoader() {
    if (!sharedDraco) {
        sharedDraco = new DRACOLoader();
        sharedDraco.setDecoderPath(arenaDracoDecoderPath());
        // Kein preload() beim Arena-Start — Decoder initialisiert sich beim ersten Draco-Decode.
    }
    return sharedDraco;
}

export function attachArenaDracoToGltfLoader(loader) {
    if (!loader || typeof loader.setDRACOLoader !== 'function' || loader.__arenaDracoAttached) {
        return loader;
    }
    loader.setDRACOLoader(getArenaDracoLoader());
    loader.__arenaDracoAttached = true;
    return loader;
}

/**
 * Draco nur bei Bedarf (Priscus etc.) — Versus/Schwein/Waffen ohne Decoder-WASM beim Start.
 */
export function attachArenaDracoToGltfLoaderLazy(loader) {
    if (!loader || typeof loader.loadAsync !== 'function' || loader.__arenaDracoLazyWrapped) {
        return loader;
    }
    const raw = loader.loadAsync.bind(loader);
    loader.loadAsync = function (url) {
        const args = Array.prototype.slice.call(arguments, 1);
        if (arenaModelPathNeedsDraco(url)) {
            attachArenaDracoToGltfLoader(loader);
        }
        return raw.apply(loader, [url].concat(args));
    };
    loader.__arenaDracoLazyWrapped = true;
    return loader;
}
