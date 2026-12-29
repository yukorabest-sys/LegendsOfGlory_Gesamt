/**
 * Silber-/Gold-GLBs in der Statusleiste (main_frame) / Referral / Chatmod.
 * Pfade: assets/models/items/silber.glb, gold.glb (data-stat-glb).
 */
(function () {
    if (window.__statGlbIconsSingleton) return;
    window.__statGlbIconsSingleton = true;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let libsPromise = null;
    let goldRefQuaternion = null;
    let goldSceneForClone = null;
    let initChain = Promise.resolve();
    const shared = {
        THREE: null,
        renderer: null,
        clock: null,
        views: [],
        rafId: 0
    };

    function ensureSharedRenderer(THREE) {
        if (shared.renderer) return shared.renderer;
        shared.THREE = THREE;
        shared.clock = new THREE.Clock();
        const renderer = new THREE.WebGLRenderer({
            alpha: true,
            antialias: true,
            powerPreference: 'low-power',
            preserveDrawingBuffer: true
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        const el = renderer.domElement;
        el.setAttribute('data-stat-glb-shared', '1');
        el.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;pointer-events:none;opacity:0;';
        (document.body || document.documentElement).appendChild(el);
        shared.renderer = renderer;
        return renderer;
    }

    function tickShared() {
        const renderer = shared.renderer;
        if (!renderer) return;
        const live = shared.views.filter(function (v) { return v && !v.disposed && v.spinRoot && v.ctx; });
        if (!live.length) {
            shared.rafId = 0;
            return;
        }
        shared.rafId = requestAnimationFrame(tickShared);
        const dt = shared.clock ? shared.clock.getDelta() : 0.016;
        for (let i = 0; i < live.length; i++) {
            const v = live[i];
            if (!reduceMotion) v.spinRoot.rotation.y += 0.85 * dt;
            renderer.setSize(v.W, v.H, false);
            renderer.render(v.scene, v.camera);
            try {
                v.ctx.setTransform(1, 0, 0, 1, 0, 0);
                v.ctx.clearRect(0, 0, v.canvas.width, v.canvas.height);
                v.ctx.drawImage(renderer.domElement, 0, 0, v.canvas.width, v.canvas.height);
            } catch (eBlit) {}
        }
    }

    function startSharedLoop() {
        if (!shared.rafId) {
            if (shared.clock) shared.clock.getDelta();
            tickShared();
        }
    }

    function absUrl(u) {
        if (!u) return u;
        try {
            var busted = (typeof window.__arenaGlbUrl === 'function') ? window.__arenaGlbUrl(u) : u;
            return new URL(busted, document.baseURI).href;
        } catch (e) {
            return u;
        }
    }

    function threeAssetBase() {
        try {
            if (typeof window.__THREE_LOCAL_BASE === 'string' && window.__THREE_LOCAL_BASE) {
                return window.__THREE_LOCAL_BASE.replace(/\/$/, '');
            }
            const ab = (typeof window.__legendsPublicAssetBase === 'string') ? window.__legendsPublicAssetBase.replace(/\/$/, '') : '';
            if (ab) {
                return ab + '/assets/vendor/three';
            }
            var im = document.querySelector('script[type="importmap"]');
            if (im) {
                try {
                    var map = JSON.parse(im.textContent || '{}');
                    var threeUrl = map.imports && map.imports.three;
                    if (typeof threeUrl === 'string' && threeUrl.indexOf('/build/three.module.js') >= 0) {
                        return threeUrl.replace(/\/build\/three\.module\.js.*$/, '');
                    }
                } catch (eMap) {}
            }
            var path = (window.location && window.location.pathname) || '';
            var pubIdx = path.indexOf('/public');
            if (pubIdx >= 0) {
                return path.slice(0, pubIdx + '/public'.length) + '/assets/vendor/three';
            }
            return '/public/assets/vendor/three';
        } catch (e) {
            return '/public/assets/vendor/three';
        }
    }

    function loadLibs() {
        if (!libsPromise) {
            libsPromise = (async () => {
                const base = threeAssetBase();
                const THREE = await import(base + '/build/three.module.js');
                const gltfMod = await import(base + '/examples/jsm/loaders/GLTFLoader.js');
                return { THREE, GLTFLoader: gltfMod.GLTFLoader };
            })().catch(() => null);
        }
        return libsPromise;
    }

    window.__legendsGlbLibsPromise = loadLibs();

    function findGoldHost() {
        const all = document.querySelectorAll('.stat-currency--gold .stat-glb-host[data-stat-glb]');
        for (let i = 0; i < all.length; i++) {
            if (!all[i].querySelector('canvas')) return all[i];
        }
        return all[0] || null;
    }

    function findSilverHost() {
        const all = document.querySelectorAll('.stat-currency--silver .stat-glb-host[data-stat-glb]');
        for (let i = 0; i < all.length; i++) {
            if (!all[i].querySelector('canvas')) return all[i];
        }
        return all[0] || null;
    }

    async function mountHosts(hosts, THREE, GLTFLoader) {
        const loader = new GLTFLoader();
        const goldHost = findGoldHost();
        const silverHost = findSilverHost();

        if (goldHost && silverHost && !goldRefQuaternion) {
            try {
                const goldUrl = absUrl(goldHost.getAttribute('data-stat-glb'));
                const goldGltf = await loader.loadAsync(goldUrl);
                goldSceneForClone = goldGltf.scene;
                goldRefQuaternion = goldSceneForClone.quaternion.clone();
            } catch (e) {
                goldRefQuaternion = null;
                goldSceneForClone = null;
            }
        }

        hosts.forEach((host) => {
            if (host.querySelector('canvas')) return;
            const raw = host.getAttribute('data-stat-glb');
            if (!raw) return;
            const url = absUrl(raw);
            const inReferral = !!host.closest('.ref-wrap');

            let W = 20;
            let H = 20;
            const szAttr = host.getAttribute('data-stat-glb-size');
            if (szAttr) {
                const n = parseInt(szAttr, 10);
                if (!Number.isNaN(n) && n >= 16 && n <= 512) {
                    W = H = n;
                }
            }

            let disposed = false;
            const view = { host: host, disposed: false, spinRoot: null, ctx: null, canvas: null, W: W, H: H, scene: null, camera: null };

            function disposeAndHide() {
                if (disposed) return;
                disposed = true;
                view.disposed = true;
                const ix = shared.views.indexOf(view);
                if (ix >= 0) shared.views.splice(ix, 1);
                host.replaceChildren();
                if (!inReferral) {
                    host.style.display = 'none';
                } else {
                    host.classList.add('stat-glb-host--error');
                }
            }

            let renderer;
            try {
                renderer = ensureSharedRenderer(THREE);
            } catch (e) {
                if (!inReferral) host.style.display = 'none';
                else host.classList.add('stat-glb-host--error');
                return;
            }

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const canvas2d = document.createElement('canvas');
            canvas2d.width = Math.max(1, Math.round(W * dpr));
            canvas2d.height = Math.max(1, Math.round(H * dpr));
            canvas2d.style.width = W + 'px';
            canvas2d.style.height = H + 'px';
            canvas2d.style.display = 'block';
            const ctx2d = canvas2d.getContext('2d');
            if (!ctx2d) {
                disposeAndHide();
                return;
            }
            host.appendChild(canvas2d);
            host.classList.remove('stat-glb-host--error');
            view.canvas = canvas2d;
            view.ctx = ctx2d;

            const scene = new THREE.Scene();
            const camera = new THREE.PerspectiveCamera(42, W / H, 0.04, 40);
            camera.position.set(0, 0.12, 0.88);
            camera.lookAt(0, 0.02, 0);
            scene.add(new THREE.AmbientLight(0xffffff, 0.9));
            const dir = new THREE.DirectionalLight(0xffffff, 1.35);
            dir.position.set(2.2, 3.5, 2.5);
            scene.add(dir);
            view.scene = scene;
            view.camera = camera;
            shared.views.push(view);

            const finishWithScene = (inner) => {
                const isSilver = !!host.closest('.stat-currency--silver');
                if (isSilver && goldRefQuaternion) {
                    inner.quaternion.copy(goldRefQuaternion);
                    inner.updateMatrixWorld(true);
                }
                const box = new THREE.Box3().setFromObject(inner);
                const size = box.getSize(new THREE.Vector3());
                const maxD = Math.max(size.x, size.y, size.z, 0.001);
                const scale = 0.62 / maxD;
                inner.scale.setScalar(scale);
                box.setFromObject(inner);
                const c = box.getCenter(new THREE.Vector3());
                inner.position.sub(c);
                const spinRoot = new THREE.Group();
                spinRoot.add(inner);
                scene.add(spinRoot);
                view.spinRoot = spinRoot;
                startSharedLoop();
            };

            const isPrimaryGoldHost = goldSceneForClone && goldHost && host === goldHost;

            if (isPrimaryGoldHost) {
                finishWithScene(goldSceneForClone.clone(true));
            } else {
                loader.load(
                    url,
                    (gltf) => {
                        if (disposed) return;
                        finishWithScene(gltf.scene);
                    },
                    undefined,
                    disposeAndHide
                );
            }
        });
    }

    async function runInit(root) {
        const scope = root && root.querySelectorAll ? root : document;
        const hosts = [...scope.querySelectorAll('.stat-glb-host[data-stat-glb]')].filter(
            (h) => !h.querySelector('canvas')
        );
        if (!hosts.length) return;

        const libs = await loadLibs();
        if (!libs) return;

        await mountHosts(hosts, libs.THREE, libs.GLTFLoader);
    }

    function enqueueInit(root) {
        initChain = initChain.then(() => runInit(root)).catch(() => {});
        return initChain;
    }

    window.initStatGlbHosts = function (root) {
        enqueueInit(root || null);
    };

    function kick() {
        enqueueInit(null);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', kick, { once: true });
    }
    kick();
    window.addEventListener('load', kick, { once: true });
    setTimeout(kick, 400);
    setTimeout(kick, 1200);
    setTimeout(kick, 2800);
})();

