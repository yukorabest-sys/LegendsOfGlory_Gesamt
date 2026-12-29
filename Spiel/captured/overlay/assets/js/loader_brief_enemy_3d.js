/**
 * Steuerungs-Brief: roter markierter Gegner (Idle) als Mini-3D-Vorschau.
 */
export async function initLoaderBriefEnemy3d(config) {
    const cfg = config || {};
    const container = document.getElementById(cfg.containerId || 'loader-brief-enemy-3d');
    if (!container || container.dataset.ready === '1') return null;

    const modelUrl = String(cfg.modelUrl || 'assets/models/neu/neu_idle.glb').trim();
    if (!modelUrl) return null;

    const gltfLoaderJs = String(cfg.gltfLoaderJs || '/assets/js/arena_gltf_loader.js');
    const { attachArenaDracoToGltfLoader } = await import(gltfLoaderJs);
    const THREE = await import('three');
    const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
        42,
        Math.max(0.35, container.clientWidth / Math.max(1, container.clientHeight)),
        0.05,
        20
    );
    camera.position.set(0, 0.72, 1.65);
    camera.lookAt(0, 0.42, 0);

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xfff4e8, 1.35));
    const key = new THREE.DirectionalLight(0xfff0d0, 1.9);
    key.position.set(1.2, 2.4, 2.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xffd8b0, 0.85);
    fill.position.set(-1.6, 1.6, -1.2);
    scene.add(fill);

    const loader = new GLTFLoader();
    attachArenaDracoToGltfLoader(loader);

    const clock = new THREE.Clock();
    let mixer = null;
    let model = null;
    let rafId = 0;

    function applyRedMarkedTint(root) {
        if (!root || !root.traverse) return;
        root.traverse(function (child) {
            if (!child.isMesh || !child.material) return;
            const mats = Array.isArray(child.material) ? child.material : [child.material];
            mats.forEach(function (m) {
                if (!m) return;
                if (m.color) m.color.setHex(0xff4444);
                if (m.emissive) {
                    m.emissive.setHex(0x551111);
                    if (typeof m.emissiveIntensity === 'number') {
                        m.emissiveIntensity = Math.max(m.emissiveIntensity, 0.38);
                    }
                }
            });
        });
    }

    function fitModel(root) {
        root.rotation.y = Math.PI * 0.08;
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const targetH = parseFloat(cfg.targetHeight);
        const h = Number.isFinite(targetH) ? targetH : 0.62;
        const s = h / Math.max(0.001, size.y);
        root.scale.setScalar(s);
        root.updateMatrixWorld(true);
        const fitted = new THREE.Box3().setFromObject(root);
        const center = fitted.getCenter(new THREE.Vector3());
        root.position.set(-center.x, -fitted.min.y, -center.z);
    }

    function resize() {
        const w = Math.max(1, container.clientWidth);
        const h = Math.max(1, container.clientHeight);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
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
        fitModel(model);
        applyRedMarkedTint(model);
        scene.add(model);
        const idleClip = (gltf.animations || []).find(function (clip) { return /idle/i.test(clip.name || ''); })
            || (gltf.animations && gltf.animations[0]);
        if (idleClip) {
            mixer = new THREE.AnimationMixer(model);
            const action = mixer.clipAction(idleClip);
            action.setLoop(THREE.LoopRepeat, Infinity);
            action.play();
        }
        container.dataset.ready = '1';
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

    return { dispose: dispose };
}
