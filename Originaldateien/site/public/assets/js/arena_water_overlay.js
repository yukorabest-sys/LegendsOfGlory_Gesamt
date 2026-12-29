/**
 * Animiertes Wasser-Overlay — flaches, natürliches Teichwasser (Top-Down).
 * Maske = Alpha der Canvas/PNG.
 */
import * as THREE from 'three';

const VERT = /* glsl */`
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAG = /* glsl */`
uniform sampler2D maskMap;
uniform float time;
uniform vec3 shallowColor;
uniform vec3 deepColor;
uniform vec3 foamColor;
varying vec2 vUv;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
        v += a * noise(p);
        p = p * 2.05 + vec2(11.7, 3.1);
        a *= 0.5;
    }
    return v;
}

void main() {
    float mask = texture2D(maskMap, vUv).a;
    if (mask < 0.04) discard;

    float t = time * 0.55;
    vec2 uv = vUv * 16.0;

    // Sanfte Strömung — keine harten Höcker / Plastik-Wellen
    vec2 flowA = vec2(fbm(uv * 0.4 + vec2(t * 0.12, 0.0)), fbm(uv * 0.4 + vec2(5.0, -t * 0.1)));
    vec2 flowB = vec2(fbm(uv * 0.9 + vec2(-t * 0.08, 3.0)), fbm(uv * 0.9 + vec2(t * 0.1, 8.0)));
    vec2 wuv = uv + (flowA - 0.5) * 0.9 + (flowB - 0.5) * 0.35;

    // Weiche Rippel (niedrige Amplitude, organisch)
    float rip =
        0.45 * sin(wuv.x * 3.8 + t * 1.1 + flowA.x * 2.0) *
        sin(wuv.y * 3.2 - t * 0.9) +
        0.25 * sin((wuv.x * 0.7 + wuv.y) * 2.4 + t * 0.7) +
        0.2 * (fbm(wuv * 1.6 + vec2(t * 0.2, -t * 0.15)) - 0.5);

    // Tiefe aus Maske + leichte Variation
    float depth = smoothstep(0.15, 0.9, mask);
    depth = clamp(depth + rip * 0.08, 0.0, 1.0);

    // Natürliche Teichfarben: türkis-grünlich, nicht schwarz
    vec3 col = mix(shallowColor, deepColor, depth * 0.75);

    // Leichte Caustics (weich, kein Raster)
    float cau = fbm(wuv * 2.2 + vec2(t * 0.35, -t * 0.28));
    cau = smoothstep(0.42, 0.72, cau);
    col += vec3(0.12, 0.22, 0.2) * cau * 0.35 * (0.4 + 0.6 * depth);

    // Sehr weicher Glanz — keine harten Specular-Kleckse
    float sheen = 0.5 + 0.5 * sin(wuv.x * 1.6 - wuv.y * 0.9 + t * 0.8 + rip * 2.0);
    sheen = smoothstep(0.55, 0.95, sheen) * 0.12;
    col += vec3(0.55, 0.7, 0.75) * sheen;

    // Helligkeit leicht mit Rippel
    col *= 0.92 + rip * 0.08;

    // Uferschäum — weich, unregelmäßig
    float shore = smoothstep(0.06, 0.38, mask) * (1.0 - smoothstep(0.35, 0.82, mask));
    float foamN = fbm(wuv * 2.8 + vec2(t * 0.4, t * 0.25));
    float foam = shore * smoothstep(0.4, 0.7, foamN);
    col = mix(col, foamColor, foam * 0.55);

    // Etwas Boden durchschimmern lassen (natürlicher Teich)
    float alpha = smoothstep(0.05, 0.45, mask);
    alpha = mix(0.55, 0.82, alpha * (0.55 + 0.45 * depth));
    alpha = clamp(alpha, 0.0, 0.88);

    gl_FragColor = vec4(col, alpha);
}
`;

/**
 * @param {THREE.Texture} maskTex
 * @param {number} mapW
 * @param {number} mapD
 * @returns {THREE.Mesh}
 */
export function createWaterOverlayMesh(maskTex, mapW, mapD) {
    const w = (mapW > 0) ? mapW : 150;
    const d = (mapD > 0) ? mapD : 150;
    if (maskTex) {
        maskTex.wrapS = THREE.ClampToEdgeWrapping;
        maskTex.wrapT = THREE.ClampToEdgeWrapping;
        maskTex.generateMipmaps = true;
        maskTex.minFilter = THREE.LinearMipmapLinearFilter;
        maskTex.magFilter = THREE.LinearFilter;
        maskTex.needsUpdate = true;
    }
    const mat = new THREE.ShaderMaterial({
        uniforms: {
            maskMap: { value: maskTex },
            time: { value: 0 },
            // Flacher Teich: helleres Türkis, kein Tiefschwarz
            shallowColor: { value: new THREE.Color(0x6ec8c0) },
            deepColor: { value: new THREE.Color(0x1a5a6e) },
            foamColor: { value: new THREE.Color(0xd8efe8) }
        },
        vertexShader: VERT,
        fragmentShader: FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: true,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.03;
    mesh.receiveShadow = false;
    mesh.castShadow = false;
    mesh.name = 'WaterOverlay';
    mesh.renderOrder = 3;
    mesh.frustumCulled = false;
    mesh.userData.isWaterOverlay = true;
    return mesh;
}

/** @param {THREE.Mesh|null} mesh @param {number} tSeconds */
export function tickWaterOverlay(mesh, tSeconds) {
    if (!mesh || !mesh.material || !mesh.material.uniforms) return;
    const u = mesh.material.uniforms.time;
    if (u) u.value = tSeconds;
}

/** @param {THREE.Mesh|null} mesh */
export function disposeWaterOverlayMesh(mesh) {
    if (!mesh) return;
    try {
        if (mesh.parent) mesh.parent.remove(mesh);
    } catch (_) {}
    try {
        if (mesh.geometry) mesh.geometry.dispose();
    } catch (_) {}
    try {
        const mat = mesh.material;
        if (mat) {
            if (mat.uniforms && mat.uniforms.maskMap && mat.uniforms.maskMap.value) {
                try { mat.uniforms.maskMap.value.dispose(); } catch (_) {}
            }
            mat.dispose();
        }
    } catch (_) {}
}
