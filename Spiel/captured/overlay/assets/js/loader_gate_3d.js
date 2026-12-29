/**
 * Arena-Loader: aktiver Gladiator als 3D-Idle von hinten im Tor-Bogen.
 */
export async function initLoaderGate3d(config) {
    const cfg = config || {};
    const container = document.getElementById(cfg.containerId || 'loader-gate-char-3d');
    if (!container) return null;

    const modelUrl = String(cfg.modelUrl || '').trim();
    if (!modelUrl) return null;

    const tier = Math.max(1, parseInt(cfg.trainingTier, 10) || 1);
    const modelY = parseFloat(cfg.modelY);
    const modelZ = parseFloat(cfg.modelZ);
    const targetHOverride = parseFloat(cfg.targetHeight);
    const gltfLoaderJs = String(cfg.gltfLoaderJs || '/assets/js/arena_gltf_loader.js');

    const { attachArenaDracoToGltfLoader } = await import(gltfLoaderJs);
    const THREE = await import('three');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
        48,
        Math.max(0.2, container.clientWidth / Math.max(1, container.clientHeight)),
        0.1,
        50
    );
    camera.position.set(0, 0.82, -2.85);
    camera.lookAt(0, 0.06, 0.48);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xfff8ee, 1.45));
    const key = new THREE.DirectionalLight(0xfff0d0, 2.2);
    key.position.set(0.5, 2.6, 3.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffe4b8, 1.1);
    fill.position.set(-1.4, 2.0, -2.2);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffc878, 0.9);
    rim.position.set(0.9, 1.1, -3.2);
    scene.add(rim);

    const loader = new GLTFLoader();
    attachArenaDracoToGltfLoader(loader);

    const clock = new THREE.Clock();
    let mixer = null;
    let model = null;
    let rafId = 0;
    let fittedMinY = 0;
    let centerX = 0;
    let currentFootY = Number.isFinite(modelY) ? modelY : -1.05;
    let currentPosZ = Number.isFinite(modelZ) ? modelZ : 0.38;

    function resize() {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
    }

    function applyFootPosition() {
        if (!model) return;
        model.position.set(-centerX, -fittedMinY + currentFootY, currentPosZ);
    }

    function applyModelTransform(root) {
        root.rotation.y = 0.2;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const defaultH = tier >= 3 ? 1.06 : (tier >= 2 ? 1.0 : 0.94);
        const targetHeight = Number.isFinite(targetHOverride) ? targetHOverride : defaultH;
        const s = targetHeight / Math.max(0.001, size.y);
        root.scale.setScalar(s);
        root.updateMatrixWorld(true);
        const fitted = new THREE.Box3().setFromObject(root);
        const center = fitted.getCenter(new THREE.Vector3());
        fittedMinY = fitted.min.y;
        centerX = center.x;
        applyFootPosition();
    }

    function pickIdleClip(animations) {
        if (!animations || !animations.length) return null;
        const idle = animations.find(function (clip) { return /idle/i.test(clip.name || ''); });
        return idle || animations[0];
    }

    function renderLoop() {
        rafId = requestAnimationFrame(renderLoop);
        const dt = clock.getDelta();
        if (mixer) mixer.update(dt);
        renderer.render(scene, camera);
    }

    function dispose() {
        if (rafId) cancelAnimationFrame(rafId);
        if (model) {
            scene.remove(model);
            model.traverse(function (child) {
                if (!child.isMesh) return;
                if (child.geometry) child.geometry.dispose();
                const mats = Array.isArray(child.material) ? child.material : [child.material];
                mats.forEach(function (m) { if (m && m.dispose) m.dispose(); });
            });
        }
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
            container.removeChild(renderer.domElement);
        }
    }

    resize();
    renderLoop();

    const fetchUrl = (typeof window.__arenaGlbUrl === 'function') ? window.__arenaGlbUrl(modelUrl) : modelUrl;
    try {
        const gltf = await loader.loadAsync(fetchUrl);
        model = gltf.scene;
        applyModelTransform(model);
        scene.add(model);
        const idleClip = pickIdleClip(gltf.animations);
        if (idleClip) {
            mixer = new THREE.AnimationMixer(model);
            const action = mixer.clipAction(idleClip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
        }
    } catch (e) {
        dispose();
        return null;
    }

    if (typeof ResizeObserver !== 'undefined') {
        const ro = new ResizeObserver(function () { resize(); });
        ro.observe(container);
    } else {
        window.addEventListener('resize', resize);
    }

    return {
        dispose: dispose,
        setModelY: function (y) {
            const v = parseFloat(y);
            if (!Number.isFinite(v)) return;
            currentFootY = v;
            applyFootPosition();
        },
        setModelZ: function (z) {
            const v = parseFloat(z);
            if (!Number.isFinite(v)) return;
            currentPosZ = v;
            applyFootPosition();
        },
        getModelY: function () { return currentFootY; }
    };
}
