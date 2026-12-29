/** Weihnachtsschmuck für Meshy_AI_fir_tree_0301081633, im lokalen Modellraum. */

var __xmasFirGeo = null;
var __xmasFirMats = null;
var __xmasFirLights = [];

function __xmasFirAssets(THREE) {
    if (__xmasFirGeo) return { geo: __xmasFirGeo, mats: __xmasFirMats };
    var geo = {
        bulb: new THREE.SphereGeometry(1, 14, 10),
        ball: new THREE.SphereGeometry(1, 12, 8),
        box: new THREE.BoxGeometry(1, 1, 1),
        ribbon: new THREE.BoxGeometry(1, 1, 1)
    };
    var shape = new THREE.Shape();
    var spikes = 5;
    var i;
    for (i = 0; i < spikes * 2; i++) {
        var r = (i % 2 === 0) ? 1 : 0.42;
        var a = (i / (spikes * 2)) * Math.PI * 2 - Math.PI / 2;
        var x = Math.cos(a) * r;
        var y = Math.sin(a) * r;
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    shape.closePath();
    geo.star = new THREE.ShapeGeometry(shape);
    var ballColors = [0xc62828, 0xf5c518, 0x1565c0, 0x2e7d32, 0xf4f1ea, 0x8e24aa];
    var balls = [];
    for (i = 0; i < ballColors.length; i++) {
        balls.push(new THREE.MeshStandardMaterial({
            color: ballColors[i],
            emissive: ballColors[i],
            emissiveIntensity: 0.22,
            metalness: 0.45,
            roughness: 0.32
        }));
    }
    __xmasFirGeo = geo;
    __xmasFirMats = {
        balls: balls,
        bulb: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
        glow: new THREE.MeshBasicMaterial({
            color: 0xffffff,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            toneMapped: false
        }),
        star: new THREE.MeshBasicMaterial({ color: 0xffe08a, side: THREE.DoubleSide }),
        gift: [
            new THREE.MeshStandardMaterial({ color: 0xb71c1c, roughness: 0.55 }),
            new THREE.MeshStandardMaterial({ color: 0x1b5e20, roughness: 0.55 }),
            new THREE.MeshStandardMaterial({ color: 0xf9a825, roughness: 0.5 })
        ],
        ribbon: new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xfff3c4, emissiveIntensity: 0.15, roughness: 0.4 })
    };
    return { geo: __xmasFirGeo, mats: __xmasFirMats };
}

var __xmasFirPalette = [
    [1.0, 0.84, 0.42],
    [0.92, 0.16, 0.14],
    [0.18, 0.78, 0.28],
    [0.22, 0.42, 1.0],
    [0.95, 0.55, 0.1]
];
var __xmasFirRgb = [1, 1, 1];
var __xmasFirClock = 0;

function __xmasFirColorAt(time, phase) {
    var n = __xmasFirPalette.length;
    var u = time * 1.15 + phase;
    u = u - Math.floor(u / n) * n;
    if (u < 0) u += n;
    var i0 = Math.floor(u);
    if (i0 >= n) i0 = 0;
    var frac = u - i0;
    var f = frac < 0.55 ? 0 : (frac - 0.55) / 0.45;
    f = f * f * (3 - 2 * f);
    var i1 = (i0 + 1) % n;
    var a = __xmasFirPalette[i0];
    var b = __xmasFirPalette[i1];
    __xmasFirRgb[0] = a[0] + (b[0] - a[0]) * f;
    __xmasFirRgb[1] = a[1] + (b[1] - a[1]) * f;
    __xmasFirRgb[2] = a[2] + (b[2] - a[2]) * f;
    return __xmasFirRgb;
}

function __xmasNoRaycast() {}

export function dressChristmasFir(root, THREE) {
    if (!root || !THREE) return;
    if (!root.userData) root.userData = {};
    if (root.userData.xmasFirDressed) return;
    var pack = __xmasFirAssets(THREE);
    var geo = pack.geo;
    var mats = pack.mats;
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    var size = new THREE.Vector3();
    box.getSize(size);
    if (!(size.y > 0.05)) return;
    root.userData.xmasFirDressed = 1;
    var min = box.min;
    var max = box.max;
    var h = size.y;
    var cx = (min.x + max.x) * 0.5;
    var cz = (min.z + max.z) * 0.5;
    var r0 = Math.max(size.x, size.z) * 0.46;
    var y0 = min.y + h * 0.14;
    var y1 = max.y - h * 0.06;
    var dummy = new THREE.Object3D();
    var group = new THREE.Group();
    group.name = 'xmasFirDecor';
    group.raycast = __xmasNoRaycast;

    var turns = 6;
    var perTurn = 8;
    var nBulb = turns * perTurn;
    var bulbs = new THREE.InstancedMesh(geo.bulb, mats.bulb, nBulb);
    var glows = new THREE.InstancedMesh(geo.bulb, mats.glow, nBulb);
    var phase = new Float32Array(nBulb);
    var bi;
    for (bi = 0; bi < nBulb; bi++) {
        var t = bi / (nBulb - 1);
        var ang = t * turns * Math.PI * 2;
        var wobble = 0.94 + 0.06 * Math.sin(bi * 1.7);
        var rad = r0 * (1 - t * 0.9) * wobble;
        var y = y0 + (y1 - y0) * t;
        dummy.position.set(cx + Math.cos(ang) * rad, y, cz + Math.sin(ang) * rad);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(r0 * 0.042);
        dummy.updateMatrix();
        bulbs.setMatrixAt(bi, dummy.matrix);
        dummy.scale.setScalar(r0 * 0.078);
        dummy.updateMatrix();
        glows.setMatrixAt(bi, dummy.matrix);
        phase[bi] = (bi % __xmasFirPalette.length) + (bi % 4) * 0.23;
        var col = __xmasFirColorAt(0, phase[bi]);
        bulbs.setColorAt(bi, new THREE.Color(
            col[0] + (1 - col[0]) * 0.06,
            col[1] + (1 - col[1]) * 0.06,
            col[2] + (1 - col[2]) * 0.06
        ));
        glows.setColorAt(bi, new THREE.Color(col[0] * 0.4, col[1] * 0.4, col[2] * 0.4));
    }
    bulbs.instanceMatrix.needsUpdate = true;
    glows.instanceMatrix.needsUpdate = true;
    if (bulbs.instanceColor) {
        bulbs.instanceColor.setUsage(THREE.DynamicDrawUsage);
        bulbs.instanceColor.needsUpdate = true;
    }
    if (glows.instanceColor) {
        glows.instanceColor.setUsage(THREE.DynamicDrawUsage);
        glows.instanceColor.needsUpdate = true;
    }
    bulbs.frustumCulled = false;
    glows.frustumCulled = false;
    bulbs.castShadow = false;
    glows.castShadow = false;
    bulbs.receiveShadow = false;
    glows.receiveShadow = false;
    bulbs.raycast = __xmasNoRaycast;
    glows.raycast = __xmasNoRaycast;
    glows.renderOrder = 3;
    group.add(glows);
    group.add(bulbs);

    var nBall = 16;
    var ballMesh = [];
    var colorI;
    for (colorI = 0; colorI < mats.balls.length; colorI++) {
        var count = 0;
        var k;
        for (k = 0; k < nBall; k++) if (k % mats.balls.length === colorI) count++;
        if (!count) continue;
        var im = new THREE.InstancedMesh(geo.ball, mats.balls[colorI], count);
        var slot = 0;
        for (k = 0; k < nBall; k++) {
            if (k % mats.balls.length !== colorI) continue;
            var tb = (k + 0.5) / nBall;
            var ab = tb * (turns - 1) * Math.PI * 2 + 0.45;
            var rb = r0 * (1 - tb * 0.88) * 0.96;
            var yb = y0 + (y1 - y0) * tb;
            dummy.position.set(cx + Math.cos(ab) * rb, yb, cz + Math.sin(ab) * rb);
            dummy.scale.setScalar(r0 * (0.05 + (k % 3) * 0.008));
            dummy.updateMatrix();
            im.setMatrixAt(slot++, dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
        im.frustumCulled = false;
        im.castShadow = false;
        im.receiveShadow = false;
        im.raycast = __xmasNoRaycast;
        group.add(im);
        ballMesh.push(im);
    }

    var starSize = r0 * 0.22;
    var starA = new THREE.Mesh(geo.star, mats.star);
    var starB = new THREE.Mesh(geo.star, mats.star);
    starA.scale.setScalar(starSize);
    starB.scale.setScalar(starSize);
    starB.rotation.y = Math.PI / 2;
    starA.position.set(cx, max.y + starSize * 0.15, cz);
    starB.position.copy(starA.position);
    starA.frustumCulled = false;
    starB.frustumCulled = false;
    starA.raycast = __xmasNoRaycast;
    starB.raycast = __xmasNoRaycast;
    group.add(starA);
    group.add(starB);

    var g;
    for (g = 0; g < 3; g++) {
        var gift = new THREE.Mesh(geo.box, mats.gift[g]);
        var gw = r0 * (0.22 + g * 0.03);
        var gh = r0 * (0.16 + (g % 2) * 0.04);
        var gd = r0 * 0.18;
        gift.scale.set(gw, gh, gd);
        var ga = g * 2.15 + 0.4;
        gift.position.set(cx + Math.cos(ga) * r0 * 0.28, min.y + gh * 0.5, cz + Math.sin(ga) * r0 * 0.28);
        gift.rotation.y = ga;
        gift.frustumCulled = false;
        gift.raycast = __xmasNoRaycast;
        gift.castShadow = false;
        gift.receiveShadow = false;
        var ribbon = new THREE.Mesh(geo.ribbon, mats.ribbon);
        ribbon.scale.set(gw * 0.22, gh * 1.05, gd * 1.02);
        ribbon.position.copy(gift.position);
        ribbon.rotation.y = ga;
        ribbon.frustumCulled = false;
        ribbon.raycast = __xmasNoRaycast;
        ribbon.castShadow = false;
        ribbon.receiveShadow = false;
        group.add(gift);
        group.add(ribbon);
    }

    root.add(group);
    __xmasFirLights.push({ mesh: bulbs, glow: glows, phase: phase, count: nBulb });
}

export function tickChristmasFir(nowMs) {
    if (!__xmasFirLights.length) return;
    var now = (typeof nowMs === 'number' ? nowMs : Date.now());
    if (!__xmasFirClock) __xmasFirClock = now;
    var t = (now - __xmasFirClock) * 0.001;
    var i;
    for (i = __xmasFirLights.length - 1; i >= 0; i--) {
        var rec = __xmasFirLights[i];
        var mesh = rec.mesh;
        if (!mesh || !mesh.parent) {
            __xmasFirLights.splice(i, 1);
            continue;
        }
        var col = mesh.instanceColor;
        var gcol = rec.glow && rec.glow.instanceColor;
        if (!col) continue;
        var k;
        for (k = 0; k < rec.count; k++) {
            var rgb = __xmasFirColorAt(t, rec.phase[k]);
            var pulse = 0.9 + 0.1 * Math.sin(t * 1.5 + rec.phase[k] * 2.1);
            var r = rgb[0];
            var g = rgb[1];
            var b = rgb[2];
            col.setXYZ(
                k,
                (r + (1 - r) * 0.06) * pulse,
                (g + (1 - g) * 0.06) * pulse,
                (b + (1 - b) * 0.06) * pulse
            );
            if (gcol) gcol.setXYZ(k, r * 0.38 * pulse, g * 0.38 * pulse, b * 0.38 * pulse);
        }
        col.needsUpdate = true;
        if (gcol) gcol.needsUpdate = true;
    }
}
