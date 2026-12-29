/* log-terrain-1. Kacheltexturen bleiben scharf. Die Splatmap mischt nur die Materialien. */
(function (global) {
    var MAP = 150;
    var N = 512;
    var catalog = [
        { id: 'sand_light', name: 'Feiner heller Sand', file: 'assets/terrain/materials/sand_light_albedo.png', normal: 'assets/terrain/materials/sand_light_normal.png', tint: 1 },
        { id: 'sand_coarse', name: 'Grober Sand', file: 'assets/terrain/materials/sand_coarse_albedo.png', normal: 'assets/terrain/materials/sand_coarse_normal.png', tint: 1 },
        { id: 'sand_desert', name: 'Wüstensand', file: 'assets/terrain/materials/sand_desert_albedo.png', normal: 'assets/terrain/materials/sand_desert_normal.png', tint: 1 },
        { id: 'sand_gold', name: 'Goldener Sand', file: 'assets/terrain/materials/sand_desert_albedo.png', normal: 'assets/terrain/materials/sand_desert_normal.png', tint: 1.05 },
        { id: 'sand_dark', name: 'Dunkler Sand', file: 'assets/terrain/materials/sand_coarse_albedo.png', normal: 'assets/terrain/materials/sand_coarse_normal.png', tint: 0.82 },
        { id: 'earth_dry', name: 'Trockene Erde', file: 'assets/terrain/materials/earth_dry_albedo.png', normal: 'assets/terrain/materials/earth_dry_normal.png', tint: 1 },
        { id: 'earth_dark', name: 'Dunkle Erde', file: 'assets/terrain/materials/earth_dark_albedo.png', normal: 'assets/terrain/materials/earth_dark_normal.png', tint: 1 },
        { id: 'earth_wet', name: 'Feuchte Erde', file: 'assets/terrain/materials/mud_albedo.png', normal: 'assets/terrain/materials/mud_normal.png', tint: 0.85 },
        { id: 'cracked', name: 'Rissiger Boden', file: 'assets/terrain/materials/cracked_albedo.png', normal: 'assets/terrain/materials/cracked_normal.png', tint: 1 },
        { id: 'grass', name: 'Dichtes Gras', file: 'assets/terrain/materials/grass_albedo.png', normal: 'assets/terrain/materials/grass_normal.png', tint: 1 },
        { id: 'grass_dry', name: 'Trockenes Gras', file: 'assets/terrain/materials/grass_dry_albedo.png', normal: 'assets/terrain/materials/grass_dry_normal.png', tint: 1 },
        { id: 'grass_dark', name: 'Dunkles Gras', file: 'assets/terrain/materials/grass_albedo.png', normal: 'assets/terrain/materials/grass_normal.png', tint: 0.72 },
        { id: 'moss', name: 'Moos', file: 'assets/terrain/materials/moss_albedo.png', normal: 'assets/terrain/materials/moss_normal.png', tint: 1 },
        { id: 'forest', name: 'Waldboden', file: 'assets/terrain/materials/forest_albedo.png', normal: 'assets/terrain/materials/forest_normal.png', tint: 1 },
        { id: 'gravel', name: 'Kies', file: 'assets/terrain/materials/gravel_albedo.png', normal: 'assets/terrain/materials/gravel_normal.png', tint: 1 },
        { id: 'pebbles', name: 'Kleine Steine', file: 'assets/terrain/materials/pebbles_albedo.png', normal: 'assets/terrain/materials/pebbles_normal.png', tint: 1 },
        { id: 'rock', name: 'Felsboden', file: 'assets/terrain/materials/rock_albedo.png', normal: 'assets/terrain/materials/rock_normal.png', tint: 1 },
        { id: 'stone', name: 'Stein', file: 'assets/terrain/materials/rock_albedo.png', normal: 'assets/terrain/materials/rock_normal.png', tint: 0.95 },
        { id: 'cobble', name: 'Kopfsteinpflaster', file: 'assets/terrain/materials/cobble_albedo.png', normal: 'assets/terrain/materials/cobble_normal.png', tint: 1 },
        { id: 'path', name: 'Abgenutzter Laufweg', file: 'assets/terrain/materials/path_albedo.png', normal: 'assets/terrain/materials/path_normal.png', tint: 1 },
        { id: 'worn', name: 'Abgenutzter Boden', file: 'assets/terrain/materials/path_albedo.png', normal: 'assets/terrain/materials/path_normal.png', tint: 0.92 },
        { id: 'mud', name: 'Schlamm', file: 'assets/terrain/materials/mud_albedo.png', normal: 'assets/terrain/materials/mud_normal.png', tint: 1 }
    ];
    var slotIds = ['sand_light', 'earth_dry', 'grass', 'path'];
    var tileM = [8, 8, 6, 4];
    var colorI = [1, 1, 1, 1];
    var macro = 0.45;
    var anti = 0.7;
    var heightBlend = 0.72;
    var normalStr = 1.1;
    var noiseAmt = 0.45;
    var quality = 2;
    var active = 0;
    var tool = 'paint';
    var brushM = 6;
    var strength = 0.65;
    var soft = 0.55;
    var opacity = 0.8;
    var splat = new Uint8Array(N * N * 4);
    var shade = new Uint8Array(N * N * 4);
    var undo = [];
    var redo = [];
    var painting = false;
    var dirty = false;
    var paintGen = 0;
    var host = null;
    var mesh = null;
    var ring = null;
    var splatTex = null;
    var shadeTex = null;
    var detail = [null, null, null, null];
    var detailN = [null, null, null, null];
    var loader = null;

    function fillShade() {
        for (var i = 0; i < shade.length; i += 4) {
            shade[i] = shade[i + 1] = shade[i + 2] = 255;
            shade[i + 3] = 255;
        }
    }
    fillShade();

    function matById(id) {
        for (var i = 0; i < catalog.length; i++) if (catalog[i].id === id) return catalog[i];
        return null;
    }

    function assetUrl(file) {
        if (!file) return '';
        if (/^https?:\/\//i.test(file) || file.charAt(0) === '/') return file;
        var base = '/public/';
        try {
            var scripts = document.getElementsByTagName('script');
            for (var i = 0; i < scripts.length; i++) {
                var src = scripts[i].src || '';
                var mark = src.indexOf('/assets/js/arena_terrain.js');
                if (mark >= 0) {
                    base = src.slice(0, mark + 1);
                    break;
                }
            }
        } catch (e) {}
        return base + file;
    }

    function uvOf(x, z) {
        return { u: x / MAP + 0.5, v: 0.5 - z / MAP };
    }

    function stamp(x, z, erase) {
        var uv = uvOf(x, z);
        var rad = Math.max(0.4, brushM) / MAP * N;
        var cx = uv.u * (N - 1);
        var cy = uv.v * (N - 1);
        var r = Math.ceil(rad);
        var ch = active;
        var amt = strength * opacity * (tool === 'blend' ? 0.45 : 1);
        if (tool === 'path') {
            var pi = slotIds.indexOf('path');
            ch = pi >= 0 ? pi : 3;
            rad *= 0.45;
            r = Math.ceil(rad);
        }
        for (var y = cy - r; y <= cy + r; y++) {
            for (var xx = cx - r; xx <= cx + r; xx++) {
                var ix = Math.round(xx);
                var iy = Math.round(y);
                if (ix < 0 || iy < 0 || ix >= N || iy >= N) continue;
                var du = xx - cx;
                var dv = y - cy;
                var d = Math.sqrt(du * du + dv * dv) / rad;
                var warp = Math.sin(ix * 0.37 + iy * 0.21) * Math.cos(iy * 0.29 - ix * 0.13) * (0.06 + soft * 0.28);
                warp += Math.sin(ix * 0.08 + iy * 0.05) * 0.08 * soft;
                if (d > 1 + warp) continue;
                var edge = soft <= 0.01 ? 1 : Math.pow(1 - Math.max(0, d - warp), 0.35 + soft * 1.6);
                if (d > 0.42) edge *= 0.4 + 0.6 * Math.abs(Math.sin(ix * 0.41 + iy * 0.17) * Math.cos(iy * 0.33));
                var a = amt * edge;
                var p = (iy * N + ix) * 4;
                if (tool === 'light' || tool === 'dark') {
                    var cur = shade[p] / 255;
                    var next = tool === 'light' ? Math.min(1, cur + a * 0.35) : Math.max(0.35, cur - a * 0.35);
                    var b = Math.round(next * 255);
                    shade[p] = shade[p + 1] = shade[p + 2] = b;
                    continue;
                }
                if (erase || tool === 'erase') {
                    for (var c = 0; c < 4; c++) splat[p + c] = Math.max(0, splat[p + c] * (1 - a));
                    continue;
                }
                var add = Math.round(a * 255);
                for (var k = 0; k < 4; k++) {
                    if (k === ch) splat[p + k] = Math.min(255, splat[p + k] + add);
                    else splat[p + k] = Math.max(0, splat[p + k] * (1 - a * 0.85));
                }
            }
        }
    }

    function snapshot() {
        undo.push({ s: splat.slice(0), h: shade.slice(0) });
        if (undo.length > 16) undo.shift();
        redo.length = 0;
    }

    function restore(buf) {
        splat.set(buf.s);
        shade.set(buf.h);
        touch();
    }

    function emptySplat() {
        for (var i = 0; i < splat.length; i += 4) {
            if (splat[i] + splat[i + 1] + splat[i + 2] + splat[i + 3] > 4) return false;
        }
        return true;
    }

    function shader() {
        return {
            uniforms: {
                uSplat: { value: splatTex },
                uShade: { value: shadeTex },
                uT0: { value: detail[0] }, uT1: { value: detail[1] }, uT2: { value: detail[2] }, uT3: { value: detail[3] },
                uN0: { value: detailN[0] }, uN1: { value: detailN[1] }, uN2: { value: detailN[2] }, uN3: { value: detailN[3] },
                uTile: { value: new host.THREE.Vector4(tileM[0], tileM[1], tileM[2], tileM[3]) },
                uCol: { value: new host.THREE.Vector4(colorI[0], colorI[1], colorI[2], colorI[3]) },
                uMacro: { value: macro },
                uAnti: { value: anti },
                uHeight: { value: heightBlend },
                uNormal: { value: normalStr },
                uNoise: { value: noiseAmt },
                uQuality: { value: quality },
                uMap: { value: MAP }
            },
            vertexShader: [
                'varying vec2 vUv;',
                'void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }'
            ].join('\n'),
            fragmentShader: [
                'uniform sampler2D uSplat, uShade, uT0, uT1, uT2, uT3, uN0, uN1, uN2, uN3;',
                'uniform vec4 uTile, uCol;',
                'uniform float uMacro, uAnti, uHeight, uNormal, uNoise, uQuality, uMap;',
                'varying vec2 vUv;',
                'vec4 sampleTile(sampler2D tex, vec2 w, float tile, float anti){',
                '  vec2 uv = w / max(tile, 0.35);',
                '  vec4 a = texture2D(tex, uv);',
                '  if (uQuality < 1.5) return a;',
                '  vec2 uvb = mat2(0.8, -0.6, 0.6, 0.8) * uv + vec2(0.37, 0.17);',
                '  vec4 b = texture2D(tex, uvb);',
                '  float h = fract(sin(dot(floor(uv), vec2(12.9898, 78.233))) * 43758.5453);',
                '  return mix(a, b, h * clamp(anti, 0.0, 1.0) * 0.7);',
                '}',
                'void main(){',
                '  vec4 w = texture2D(uSplat, vUv);',
                '  float sum0 = w.r + w.g + w.b + w.a;',
                '  if (sum0 < 0.02) discard;',
                '  vec2 world = vec2((vUv.x - 0.5) * uMap, (0.5 - vUv.y) * uMap);',
                '  vec4 a0 = sampleTile(uT0, world, uTile.x, uAnti);',
                '  vec4 a1 = sampleTile(uT1, world, uTile.y, uAnti);',
                '  vec4 a2 = sampleTile(uT2, world, uTile.z, uAnti);',
                '  vec4 a3 = sampleTile(uT3, world, uTile.w, uAnti);',
                '  if (uQuality > 0.5) {',
                '    float gn = fract(sin(dot(world, vec2(0.173, 0.331))) * 43758.5453);',
                '    w += (gn - 0.5) * uNoise * 0.12;',
                '    w = max(w, vec4(0.0));',
                '  }',
                '  if (uQuality > 1.5) {',
                '    float hb = clamp(uHeight, 0.0, 1.0);',
                '    w.r *= mix(1.0, a0.a, hb);',
                '    w.g *= mix(1.0, a1.a, hb);',
                '    w.b *= mix(1.0, a2.a, hb);',
                '    w.a *= mix(1.0, a3.a, hb);',
                '  }',
                '  float sum = max(w.r + w.g + w.b + w.a, 0.0001);',
                '  w /= sum;',
                '  vec3 c = a0.rgb * uCol.x * w.r + a1.rgb * uCol.y * w.g + a2.rgb * uCol.z * w.b + a3.rgb * uCol.w * w.a;',
                '  float hh = a0.a * w.r + a1.a * w.g + a2.a * w.b + a3.a * w.a;',
                '  if (uQuality > 0.5) {',
                '    vec3 nrm = normalize(vec3(dFdx(hh) * uNormal, dFdy(hh) * uNormal, 0.035));',
                '    if (uQuality > 1.5) {',
                '      vec3 n0 = texture2D(uN0, world / max(uTile.x, 0.35)).xyz * 2.0 - 1.0;',
                '      vec3 n1 = texture2D(uN1, world / max(uTile.y, 0.35)).xyz * 2.0 - 1.0;',
                '      vec3 n2 = texture2D(uN2, world / max(uTile.z, 0.35)).xyz * 2.0 - 1.0;',
                '      vec3 n3 = texture2D(uN3, world / max(uTile.w, 0.35)).xyz * 2.0 - 1.0;',
                '      vec3 nm = normalize(n0 * w.r + n1 * w.g + n2 * w.b + n3 * w.a + vec3(0.0, 0.0, 0.001));',
                '      nrm = normalize(vec3(nrm.xy + nm.xy * uNormal, 1.0));',
                '    }',
                '    float ndl = clamp(dot(normalize(nrm), normalize(vec3(0.32, 0.88, 0.22))), 0.0, 1.0);',
                '    c *= mix(0.84, 1.08, ndl);',
                '  }',
                '  float macroN = sin(world.x * 0.07) * sin(world.y * 0.053);',
                '  c *= mix(1.0, 0.86 + 0.2 * macroN, clamp(uMacro, 0.0, 1.0));',
                '  c *= mix(0.88, 1.08, texture2D(uShade, vUv).r);',
                '  gl_FragColor = vec4(c, 1.0);',
                '}'
            ].join('\n')
        };
    }

    function anisoOf(renderer) {
        try {
            var maxA = renderer.capabilities.getMaxAnisotropy() || 1;
            var low = false;
            try { low = localStorage.getItem('logGfx') === 'low'; } catch (e) {}
            if (quality <= 0) return 1;
            if (quality === 1) return Math.min(4, maxA);
            if (quality >= 3) return maxA;
            return Math.min(8, maxA);
        } catch (e) { return 1; }
    }

    function prepDetail(tex) {
        var THREE = host.THREE;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = anisoOf(host.renderer);
        try { tex.colorSpace = THREE.SRGBColorSpace; } catch (e) {}
        tex.needsUpdate = true;
        return tex;
    }

    function ensureMesh() {
        var THREE = host.THREE;
        if (!splatTex) {
            splatTex = new THREE.DataTexture(splat, N, N, THREE.RGBAFormat);
            shadeTex = new THREE.DataTexture(shade, N, N, THREE.RGBAFormat);
            [splatTex, shadeTex].forEach(function (t) {
                t.flipY = false;
                t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
                t.minFilter = THREE.LinearFilter;
                t.magFilter = THREE.LinearFilter;
                t.generateMipmaps = false;
                try { t.colorSpace = THREE.LinearSRGBColorSpace; } catch (e) {}
                t.needsUpdate = true;
            });
        }
        if (!mesh) {
            if (!detailN[0]) {
                for (var ni = 0; ni < 4; ni++) detailN[ni] = flatNormal();
            }
            var src = shader();
            var mat = new THREE.ShaderMaterial({
                uniforms: src.uniforms,
                vertexShader: src.vertexShader,
                fragmentShader: src.fragmentShader,
                depthWrite: true,
                toneMapped: false,
                side: THREE.DoubleSide,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1
            });
            mesh = new THREE.Mesh(new THREE.PlaneGeometry(MAP, MAP, 1, 1), mat);
            mesh.rotation.x = -Math.PI / 2;
            mesh.position.y = 0.02;
            mesh.frustumCulled = false;
            mesh.name = 'TerrainSplat';
            mesh.renderOrder = 2;
            host.scene.add(mesh);
        }
        if (host.floor) {
            mesh.position.copy(host.floor.position);
            mesh.quaternion.copy(host.floor.quaternion);
            mesh.scale.copy(host.floor.scale);
            mesh.position.y += 0.04;
            var par = host.floor.geometry && host.floor.geometry.parameters;
            var cur = mesh.geometry && mesh.geometry.parameters;
            if (par && cur && par.width && par.height && (cur.width !== par.width || cur.height !== par.height)) {
                mesh.geometry.dispose();
                mesh.geometry = new host.THREE.PlaneGeometry(par.width, par.height, 1, 1);
            }
        }
        mesh.visible = !emptySplat();
    }

    function touch() {
        if (!host) return;
        ensureMesh();
        splatTex.needsUpdate = true;
        shadeTex.needsUpdate = true;
        var u = mesh.material.uniforms;
        u.uTile.value.set(tileM[0], tileM[1], tileM[2], tileM[3]);
        u.uCol.value.set(colorI[0], colorI[1], colorI[2], colorI[3]);
        u.uMacro.value = macro;
        u.uAnti.value = anti;
        if (u.uHeight) u.uHeight.value = heightBlend;
        if (u.uNormal) u.uNormal.value = normalStr;
        if (u.uNoise) u.uNoise.value = noiseAmt;
        if (u.uQuality) u.uQuality.value = quality;
        loadDetails();
        mesh.visible = !emptySplat();
    }

    var fallbackRgb = {
        sand_light: [214, 196, 150], sand_gold: [196, 164, 96], sand_dark: [150, 126, 86],
        earth_dry: [138, 96, 58], earth_dark: [92, 64, 40], earth_wet: [72, 52, 36],
        cracked: [168, 140, 96], grass: [86, 140, 62], grass_dark: [54, 96, 44],
        moss: [70, 110, 58], stone: [140, 140, 136], gravel: [120, 116, 108],
        mud: [78, 58, 40], worn: [120, 108, 72], path: [150, 142, 128]
    };

    function solidTex(rgb, key) {
        var THREE = host.THREE;
        var c = document.createElement('canvas');
        c.width = c.height = 4;
        var g = c.getContext('2d');
        g.fillStyle = 'rgb(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ')';
        g.fillRect(0, 0, 4, 4);
        var tex = new THREE.CanvasTexture(c);
        tex.userData.src = key;
        return prepDetail(tex);
    }

    function prepData(tex) {
        var THREE = host.THREE;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.generateMipmaps = true;
        tex.minFilter = THREE.LinearMipmapLinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.anisotropy = anisoOf(host.renderer);
        try { tex.colorSpace = THREE.LinearSRGBColorSpace; } catch (e) {}
        tex.needsUpdate = true;
        return tex;
    }

    function flatNormal() {
        if (flatNormal.tex) return flatNormal.tex;
        var THREE = host.THREE;
        var c = document.createElement('canvas');
        c.width = c.height = 2;
        var g = c.getContext('2d');
        g.fillStyle = 'rgb(128,128,255)';
        g.fillRect(0, 0, 2, 2);
        flatNormal.tex = prepData(new THREE.CanvasTexture(c));
        return flatNormal.tex;
    }

    function loadDetails() {
        if (!loader) loader = new host.THREE.TextureLoader();
        for (var i = 0; i < 4; i++) {
            (function (idx) {
                var m = matById(slotIds[idx]);
                var url = m ? assetUrl(m.file) : '';
                if (!url) return;
                if (!(detail[idx] && detail[idx].userData && detail[idx].userData.src === url)) {
                    var rgb = (m && fallbackRgb[m.id]) || [160, 140, 110];
                    detail[idx] = solidTex(rgb, 'solid:' + (m ? m.id : idx));
                    if (mesh) mesh.material.uniforms['uT' + idx].value = detail[idx];
                    loader.load(url, function (tex) {
                        if (slotIds[idx] !== (m && m.id)) return;
                        tex.userData.src = url;
                        detail[idx] = prepDetail(tex);
                        if (mesh) mesh.material.uniforms['uT' + idx].value = detail[idx];
                    }, undefined, function () {
                        status('Materialbild fehlt: ' + (m ? m.name : url));
                    });
                }
                var nurl = m && m.normal ? assetUrl(m.normal) : '';
                if (!nurl || quality < 2) {
                    detailN[idx] = flatNormal();
                    if (mesh && mesh.material.uniforms['uN' + idx]) mesh.material.uniforms['uN' + idx].value = detailN[idx];
                    return;
                }
                if (detailN[idx] && detailN[idx].userData && detailN[idx].userData.src === nurl) return;
                detailN[idx] = flatNormal();
                if (mesh && mesh.material.uniforms['uN' + idx]) mesh.material.uniforms['uN' + idx].value = detailN[idx];
                loader.load(nurl, function (tex) {
                    if (slotIds[idx] !== (m && m.id)) return;
                    tex.userData.src = nurl;
                    detailN[idx] = prepData(tex);
                    if (mesh && mesh.material.uniforms['uN' + idx]) mesh.material.uniforms['uN' + idx].value = detailN[idx];
                });
            })(i);
        }
    }

    function pngOf(bytes) {
        var c = document.createElement('canvas');
        c.width = N;
        c.height = N;
        var g = c.getContext('2d');
        var img = g.createImageData(N, N);
        for (var y = 0; y < N; y++) {
            var src = (N - 1 - y) * N * 4;
            var dst = y * N * 4;
            img.data.set(bytes.subarray(src, src + N * 4), dst);
        }
        g.putImageData(img, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
    }

    function fromPng(b64, target) {
        return new Promise(function (resolve) {
            var img = new Image();
            img.onload = function () {
                var c = document.createElement('canvas');
                c.width = N;
                c.height = N;
                var g = c.getContext('2d');
                g.drawImage(img, 0, 0, N, N);
                var data = g.getImageData(0, 0, N, N).data;
                for (var y = 0; y < N; y++) {
                    var src = y * N * 4;
                    var dst = (N - 1 - y) * N * 4;
                    target.set(data.subarray(src, src + N * 4), dst);
                }
                resolve();
            };
            img.onerror = function () { resolve(); };
            img.src = 'data:image/png;base64,' + b64;
        });
    }

    function applyDoc(doc) {
        if (!doc || !doc.slots) return;
        for (var i = 0; i < 4; i++) {
            var s = doc.slots[i] || {};
            if (s.id) slotIds[i] = s.id;
            if (s.tile_m) tileM[i] = s.tile_m;
            if (s.color) colorI[i] = s.color;
        }
        if (typeof doc.macro === 'number') macro = doc.macro;
        if (typeof doc.antitile === 'number') anti = doc.antitile;
        syncPanel();
    }

    function api(path, opt) {
        opt = opt || {};
        opt.cache = 'no-store';
        opt.credentials = 'same-origin';
        return fetch(path, opt).then(function (r) { return r.json().then(function (j) { j._status = r.status; return j; }); });
    }

    function headers() {
        return { 'Content-Type': 'application/json', 'X-CSRF-Token': global.__logCsrf || '' };
    }

    function payload(action) {
        return {
            action: action,
            arena_id: host.arenaId,
            slots: slotIds.map(function (id, i) { return { id: id, tile_m: tileM[i], color: colorI[i] }; }),
            macro: macro,
            antitile: anti,
            splat_png: pngOf(splat),
            shade_png: pngOf(shade)
        };
    }

    function status(text) {
        var el = document.getElementById('terrain-status');
        if (el) el.textContent = text;
    }

    function channelPainted(ch) {
        for (var i = 0; i < N * N; i++) {
            if (splat[i * 4 + ch] > 6) return true;
        }
        return false;
    }

    function useMaterial(id) {
        var found = matById(id);
        for (var i = 0; i < 4; i++) {
            if (slotIds[i] === id) {
                active = i;
                syncPanel();
                status(found ? found.name : id);
                return;
            }
        }
        var dest = !channelPainted(active) ? active : -1;
        if (dest < 0) {
            for (var s = 0; s < 4; s++) {
                if (!channelPainted(s)) { dest = s; break; }
            }
        }
        if (dest < 0) {
            syncPanel();
            status('Vier Materialien sind schon gemalt. Die Flächen bleiben. Eine davon radieren, dann passt ein weiteres.');
            return;
        }
        slotIds[dest] = id;
        colorI[dest] = found && found.tint ? found.tint : 1;
        detail[dest] = null;
        detailN[dest] = null;
        active = dest;
        syncPanel();
        touch();
        status(found ? found.name : id);
    }

    function syncPanel() {
        var box = document.getElementById('terrain-slots');
        if (!box) return;
        box.innerHTML = '';
        for (var i = 0; i < 4; i++) {
            var sel = document.createElement('select');
            sel.dataset.slot = String(i);
            catalog.forEach(function (m) {
                var o = document.createElement('option');
                o.value = m.id;
                o.textContent = m.name;
                if (m.id === slotIds[i]) o.selected = true;
                sel.appendChild(o);
            });
            if (i === active) sel.style.outline = '2px solid #e1b15a';
            sel.onchange = function (ev) {
                var idx = parseInt(ev.target.dataset.slot, 10);
                var next = ev.target.value;
                if (next !== slotIds[idx] && channelPainted(idx)) {
                    ev.target.value = slotIds[idx];
                    status('Diese Fläche bleibt. Ein anderes Material belegt einen freien Platz.');
                    return;
                }
                for (var s = 0; s < 4; s++) {
                    if (s !== idx && slotIds[s] === next) {
                        ev.target.value = slotIds[idx];
                        active = s;
                        syncPanel();
                        return;
                    }
                }
                if (next !== slotIds[idx]) {
                    slotIds[idx] = next;
                    detail[idx] = null;
                    detailN[idx] = null;
                }
                active = idx;
                touch();
            };
            box.appendChild(sel);
        }
        setNum('terrain-size', brushM);
        setNum('terrain-strength', strength);
        setNum('terrain-soft', soft);
        setNum('terrain-opacity', opacity);
        setNum('terrain-tile', tileM[active]);
        setNum('terrain-color', colorI[active]);
        setNum('terrain-macro', macro);
        setNum('terrain-anti', anti);
        setNum('terrain-height', heightBlend);
        setNum('terrain-normal', normalStr);
        setNum('terrain-noise', noiseAmt);
        setNum('terrain-quality', quality);
    }

    function setNum(id, v) {
        var el = document.getElementById(id);
        if (el) el.value = String(v);
    }

    function readNum(id, fallback, min, max) {
        var el = document.getElementById(id);
        var n = el ? parseFloat(el.value) : fallback;
        if (isNaN(n)) n = fallback;
        return Math.max(min, Math.min(max, n));
    }

    function readSettings() {
        brushM = readNum('terrain-size', brushM, 0.5, 40);
        strength = readNum('terrain-strength', strength, 0.05, 1);
        soft = readNum('terrain-soft', soft, 0, 1);
        opacity = readNum('terrain-opacity', opacity, 0.05, 1);
        tileM[active] = readNum('terrain-tile', tileM[active], 2, 32);
        colorI[active] = readNum('terrain-color', colorI[active], 0.35, 1.45);
        macro = readNum('terrain-macro', macro, 0, 1);
        anti = readNum('terrain-anti', anti, 0, 1);
        heightBlend = readNum('terrain-height', heightBlend, 0, 1);
        normalStr = readNum('terrain-normal', normalStr, 0, 3);
        noiseAmt = readNum('terrain-noise', noiseAmt, 0, 1);
        quality = readNum('terrain-quality', quality, 0, 3) | 0;
        touch();
    }

    function buildPanel() {
        var panel = document.getElementById('terrain-panel');
        if (!panel || panel.dataset.ready === '1') return;
        panel.dataset.ready = '1';
        panel.innerHTML = ''
            + '<div class="obj-header-row"><span class="editor-title" style="border:none;margin:0;">BODENGESTALTUNG / TERRAIN</span></div>'
            + '<p class="info-text" style="margin:4px 0;">Vier Materialien gleichzeitig. Eine neue Auswahl belegt einen freien Platz und lässt schon gemalte Flächen unverändert. Der goldene Rand ist der Pinsel.</p>'
            + '<div id="terrain-lib" class="tex-grid" style="max-height:160px;"></div>'
            + '<div id="terrain-slots" style="display:flex;flex-direction:column;gap:4px;margin:6px 0;"></div>'
            + '<div class="obj-header-row" style="margin-top:8px;"><span class="editor-title" style="border:none;margin:0;">BODENVORLAGEN</span></div>'
            + '<div id="terrain-templates" style="display:flex;flex-direction:column;gap:6px;max-height:220px;overflow:auto;"></div>'
            + '<div id="terrain-tools" style="display:flex;flex-wrap:wrap;gap:4px;"></div>'
            + '<label class="info-text">Pinselgröße m <input id="terrain-size" type="number" step="0.5" style="width:64px"></label>'
            + '<label class="info-text">Stärke <input id="terrain-strength" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Weichheit <input id="terrain-soft" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Deckkraft <input id="terrain-opacity" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Kachelgröße m <input id="terrain-tile" type="number" step="0.5" style="width:64px"></label>'
            + '<label class="info-text">Farbintensität <input id="terrain-color" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Makrovariation <input id="terrain-macro" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Anti-Tiling <input id="terrain-anti" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Übergangsstruktur <input id="terrain-height" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Normalstärke <input id="terrain-normal" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Noise <input id="terrain-noise" type="number" step="0.05" style="width:64px"></label>'
            + '<label class="info-text">Qualität <select id="terrain-quality"><option value="0">Niedrig</option><option value="1">Mittel</option><option value="2">Hoch</option><option value="3">Ultra</option></select></label>'
            + '<div style="display:flex;flex-wrap:wrap;gap:4px;margin-top:6px;">'
            + '<button type="button" class="retro-btn" id="terrain-view" style="font-size:9px;padding:4px 8px;">3D-Ansicht</button>'
            + '<button type="button" class="retro-btn" id="terrain-undo" style="font-size:9px;padding:4px 8px;">Rückgängig</button>'
            + '<button type="button" class="retro-btn" id="terrain-redo" style="font-size:9px;padding:4px 8px;">Wiederherstellen</button>'
            + '<button type="button" class="retro-btn" id="terrain-draft" style="font-size:9px;padding:4px 8px;">Entwurf speichern</button>'
            + '<button type="button" class="retro-btn" id="terrain-publish" style="font-size:9px;padding:4px 8px;">Veröffentlichen</button>'
            + '<button type="button" class="retro-btn" id="terrain-discard" style="font-size:9px;padding:4px 8px;">Verwerfen</button>'
            + '<button type="button" class="retro-btn" id="terrain-restore" style="font-size:9px;padding:4px 8px;">Vorherigen Boden</button>'
            + '<button type="button" class="retro-btn" id="terrain-reset" style="font-size:9px;padding:4px 8px;">Zurücksetzen</button>'
            + '</div>'
            + '<label class="info-text">Kopieren auf Arena-IDs <input id="terrain-copy-ids" type="text" style="width:140px" placeholder="12, 18"></label>'
            + '<button type="button" class="retro-btn" id="terrain-copy" style="font-size:9px;padding:4px 8px;">Kopieren</button>'
            + '<p id="terrain-status" class="info-text"></p>';
        var tools = ['paint', 'erase', 'smooth', 'pick', 'fill', 'random', 'natural', 'path', 'light', 'dark'];
        var names = { paint: 'Malen', erase: 'Radieren', smooth: 'Glätten', pick: 'Pipette', fill: 'Fläche füllen', random: 'Verteilung', natural: 'Natürlich', path: 'Laufweg', light: 'Hell', dark: 'Dunkel' };
        var box = document.getElementById('terrain-tools');
        tools.forEach(function (id) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'retro-btn';
            b.style.cssText = 'font-size:9px;padding:4px 8px;';
            b.textContent = names[id];
            b.onclick = function () {
                tool = id;
                if (id === 'fill') { snapshot(); fillSlot(); paintGen++; dirty = true; touch(); }
                if (id === 'random') { snapshot(); natural(); paintGen++; dirty = true; touch(); }
            };
            box.appendChild(b);
        });
        var lib = document.getElementById('terrain-lib');
        catalog.forEach(function (m) {
            var d = document.createElement('div');
            d.className = 'tex-slot';
            d.title = m.name;
            d.style.backgroundImage = "url('" + m.file + "')";
            d.innerHTML = '<div class="tex-label">' + m.name + '</div>';
            d.onclick = function () { useMaterial(m.id); };
            lib.appendChild(d);
        });
        panel.querySelectorAll('input').forEach(function (el) { el.addEventListener('change', readSettings); });
        document.getElementById('terrain-view').onclick = function () {
            var threeD = this.dataset.mode !== '3d';
            this.dataset.mode = threeD ? '3d' : 'top';
            this.textContent = threeD ? 'Vogelperspektive' : '3D-Ansicht';
            if (global.__logEditorSetView) global.__logEditorSetView(threeD ? '3d' : 'top');
        };
        document.getElementById('terrain-undo').onclick = function () {
            var buf = undo.pop();
            if (!buf) return;
            redo.push({ s: splat.slice(0), h: shade.slice(0) });
            restore(buf);
        };
        document.getElementById('terrain-redo').onclick = function () {
            var buf = redo.pop();
            if (!buf) return;
            undo.push({ s: splat.slice(0), h: shade.slice(0) });
            restore(buf);
        };
        document.getElementById('terrain-draft').onclick = function () {
            readSettings();
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify(payload('save_draft')) })
                .then(function (j) { status(j.ok ? 'Entwurf gespeichert' : (j.message || 'Fehler')); });
        };
        document.getElementById('terrain-publish').onclick = function () {
            readSettings();
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify(payload('publish')) })
                .then(function (j) { status(j.ok ? 'Veröffentlicht, Revision ' + (j.terrain && j.terrain.revision) : (j.message || 'Fehler')); });
        };
        document.getElementById('terrain-discard').onclick = function () {
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'discard', arena_id: host.arenaId }) })
                .then(function () { return loadPublished(); })
                .then(function () { status('Entwurf verworfen'); });
        };
        document.getElementById('terrain-restore').onclick = function () {
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'restore', arena_id: host.arenaId }) })
                .then(function (j) { status(j.ok ? 'Vorheriger Boden geladen' : (j.message || 'Fehler')); return loadPublished(); });
        };
        document.getElementById('terrain-reset').onclick = function () {
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'reset', arena_id: host.arenaId }) })
                .then(function (j) {
                    splat.fill(0);
                    fillShade();
                    touch();
                    status(j.ok ? 'Bodengestaltung zurückgesetzt. Der bisherige Boden bleibt sichtbar.' : (j.message || 'Fehler'));
                });
        };
        document.getElementById('terrain-copy').onclick = function () {
            var ids = (document.getElementById('terrain-copy-ids').value || '').split(/[^0-9]+/).map(function (n) { return parseInt(n, 10); }).filter(function (n) { return n > 0; });
            api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify({ action: 'copy', arena_id: host.arenaId, target_ids: ids }) })
                .then(function (j) { status(j.ok ? ('Kopiert: ' + (j.copied || []).join(', ')) : (j.message || 'Fehler')); });
        };
        syncPanel();
        loadTemplateList();
    }

    function fillSlot() {
        for (var i = 0; i < N * N; i++) {
            var p = i * 4;
            for (var c = 0; c < 4; c++) splat[p + c] = c === active ? 255 : 0;
        }
    }

    function natural() {
        for (var y = 0; y < N; y++) {
            for (var x = 0; x < N; x++) {
                var a = Math.sin(x * 0.02) * Math.cos(y * 0.017);
                var b = Math.sin(x * 0.008 + y * 0.011) * Math.cos(x * 0.013 - y * 0.009);
                var c3 = Math.sin(x * 0.041) * Math.cos(y * 0.037);
                var p = (y * N + x) * 4;
                var w = [
                    80 + Math.max(0, a) * 90,
                    50 + Math.max(0, -a) * 80 + Math.max(0, b) * 40,
                    40 + Math.max(0, b) * 70,
                    c3 > 0.72 ? 120 : 18
                ];
                var sum = w[0] + w[1] + w[2] + w[3];
                for (var c = 0; c < 4; c++) splat[p + c] = Math.round(w[c] / sum * 255);
            }
        }
    }

    function smoothAt(x, z) {
        var uv = uvOf(x, z);
        var cx = Math.round(uv.u * (N - 1));
        var cy = Math.round(uv.v * (N - 1));
        var r = Math.max(2, Math.round(Math.max(0.4, brushM) / MAP * N));
        var next = new Uint8Array(splat);
        for (var y = cy - r; y <= cy + r; y++) {
            for (var x = cx - r; x <= cx + r; x++) {
                if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
                var acc = [0, 0, 0, 0];
                for (var oy = -1; oy <= 1; oy++) {
                    for (var ox = -1; ox <= 1; ox++) {
                        var q = ((y + oy) * N + (x + ox)) * 4;
                        for (var c = 0; c < 4; c++) acc[c] += splat[q + c];
                    }
                }
                var p = (y * N + x) * 4;
                for (var k = 0; k < 4; k++) next[p + k] = Math.round(acc[k] / 9);
            }
        }
        splat.set(next);
    }

    function pickAt(x, z) {
        var uv = uvOf(x, z);
        var ix = Math.max(0, Math.min(N - 1, Math.round(uv.u * (N - 1))));
        var iy = Math.max(0, Math.min(N - 1, Math.round(uv.v * (N - 1))));
        var p = (iy * N + ix) * 4;
        var best = 0;
        for (var c = 1; c < 4; c++) if (splat[p + c] > splat[p + best]) best = c;
        active = best;
        syncPanel();
    }

    function loadPublished() {
        var gen = paintGen;
        return api('api/terrain.php?arena_id=' + host.arenaId).then(function (j) {
            if (gen !== paintGen) return;
            if (!j || !j.ok || !j.terrain) {
                if (!dirty) {
                    splat.fill(0);
                    fillShade();
                    touch();
                }
                return;
            }
            applyDoc(j.terrain);
            return loadMapPair(j.terrain.splat_url, j.terrain.shade_url).then(function () {
                if (gen !== paintGen || dirty) return;
                dirty = false;
                touch();
            });
        }).catch(function () { if (gen === paintGen && !dirty) touch(); });
    }

    function pngB64(blob) {
        return new Promise(function (resolve) {
            if (!blob) { resolve(''); return; }
            var fr = new FileReader();
            fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
            fr.onerror = function () { resolve(''); };
            fr.readAsDataURL(blob);
        });
    }

    function loadMapPair(splatUrl, shadeUrl) {
        var splatP = fetch(assetUrl(splatUrl) + (String(splatUrl).indexOf('?') >= 0 ? '&t=' + Date.now() : ('?t=' + Date.now())), { cache: 'no-store' }).then(function (r) {
            return r.ok ? r.blob() : null;
        }).then(pngB64).then(function (b64) {
            if (!b64) { splat.fill(0); return; }
            return fromPng(b64, splat);
        });
        var shadeP = shadeUrl ? fetch(assetUrl(shadeUrl) + (String(shadeUrl).indexOf('?') >= 0 ? '&t=' + Date.now() : ('?t=' + Date.now())), { cache: 'no-store' }).then(function (r) {
            return r.ok ? r.blob() : null;
        }).then(pngB64).then(function (b64) {
            if (b64) return fromPng(b64, shade);
            fillShade();
        }) : Promise.resolve();
        return Promise.all([splatP, shadeP]);
    }

    function publishNow() {
        if (typeof readSettings === 'function') {
            try { readSettings(); } catch (e) {}
        }
        return api('api/terrain.php', { method: 'POST', headers: headers(), body: JSON.stringify(payload('publish')) }).then(function (j) {
            if (!j || !j.ok || !j.terrain || parseInt(j.terrain.arena_id, 10) !== parseInt(host.arenaId, 10)) {
                return { ok: false, message: (j && j.message) || 'Boden nicht gespeichert' };
            }
            dirty = false;
            return j;
        }).catch(function () { return { ok: false, message: 'Boden nicht gespeichert' }; });
    }

    function hover(x, z) {
        if (!host || !ring) return;
        ring.position.set(x, 0.08, z);
        var s = Math.max(0.8, brushM) * (tool === 'path' ? 0.45 : 1);
        ring.scale.set(s, s, 1);
        ring.visible = true;
    }

    function pointer(button, down, x, z) {
        if (!down) { painting = false; return; }
        if (button === 2) tool = 'erase';
        if (tool === 'pick') { pickAt(x, z); return; }
        if (tool === 'fill') { snapshot(); fillSlot(); touch(); return; }
        if (tool === 'random') { snapshot(); natural(); touch(); return; }
        snapshot();
        paintGen++; dirty = true;
        painting = true;
        if (tool === 'smooth') smoothAt(x, z);
        else stamp(x, z, button === 2 || tool === 'erase');
        touch();
    }

    function movePaint(x, z) {
        hover(x, z);
        if (!painting || tool === 'pick') return;
        paintGen++; dirty = true;
        if (tool === 'smooth') smoothAt(x, z);
        else stamp(x, z, tool === 'erase');
        touch();
    }

    function applyLocalTemplate(t) {
        applyDoc(t);
        function pull(url, target) {
            return fetch(url).then(function (r) { return r.blob(); }).then(function (b) {
                return new Promise(function (resolve) {
                    var fr = new FileReader();
                    fr.onload = function () {
                        fromPng(String(fr.result).split(',')[1] || '', target).then(resolve);
                    };
                    fr.readAsDataURL(b);
                });
            });
        }
        return pull(t.splat, splat).then(function () { return pull(t.shade, shade); }).then(function () {
            detail = [null, null, null, null];
            touch();
        });
    }

    function takeTemplate(t) {
        snapshot();
        api('api/terrain.php', {
            method: 'POST',
            headers: headers(),
            body: JSON.stringify({ action: 'apply_template', arena_id: host && host.arenaId, template: t.id })
        }).then(function (j) {
            if (!j || !j.ok || !j.draft) throw new Error((j && j.message) || 'Vorlage');
            applyDoc(j.draft);
            return fromPng(j.draft.splat_b64 || '', splat).then(function () {
                return fromPng(j.draft.shade_b64 || '', shade);
            }).then(function () {
                detail = [null, null, null, null];
                paintGen++; dirty = true;
                touch();
                status('Vorlage als Entwurf übernommen. Speichern schreibt sie für diese Arena.');
            });
        }).catch(function () {
            applyLocalTemplate(t).then(function () {
                status('Vorlage in der Vorschau. Entwurf speichern schreibt sie für diese Arena.');
            });
        });
    }

    function renderTemplates(list) {
        var box = document.getElementById('terrain-templates');
        if (!box) return;
        box.innerHTML = '';
        (list || []).forEach(function (t) {
            var card = document.createElement('div');
            card.style.cssText = 'display:flex;gap:6px;align-items:center;';
            var img = document.createElement('div');
            img.title = t.name;
            img.style.cssText = 'width:72px;height:48px;flex:none;background:#6a5434 center/cover;border:1px solid #8a6a3a;';
            if (t.preview) img.style.backgroundImage = "url('" + t.preview + "')";
            var text = document.createElement('div');
            text.style.flex = '1';
            text.innerHTML = '<div style="font-size:11px;">' + t.name + '</div><div class="info-text">' + t.text + '</div>';
            var btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'retro-btn';
            btn.textContent = 'Übernehmen';
            btn.style.cssText = 'font-size:9px;padding:4px 6px;';
            btn.onclick = function () { takeTemplate(t); };
            card.appendChild(img);
            card.appendChild(text);
            card.appendChild(btn);
            box.appendChild(card);
        });
    }

    function loadTemplateList() {
        fetch('assets/terrain/templates/index.json').then(function (r) { return r.json(); }).then(function (j) {
            renderTemplates(j && j.templates);
        }).catch(function () {});
    }

    function mountEditor(h) {
        host = h;
        if (!host.THREE) return;
        var THREE = host.THREE;
        ring = new THREE.Mesh(
            new THREE.RingGeometry(0.92, 1, 40),
            new THREE.MeshBasicMaterial({ color: 0xffe28a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.visible = false;
        host.scene.add(ring);
        api('api/terrain.php?catalog=1').then(function (j) {
            if (j && j.materials && j.materials.length) catalog = j.materials;
            buildPanel();
            return loadPublished();
        }).catch(function () { buildPanel(); touch(); });
    }

    function attachGame(floor, scene, renderer, arenaId, THREE) {
        if (!floor || !scene || !arenaId) return;
        host = { THREE: THREE, scene: scene, renderer: renderer, arenaId: arenaId, floor: floor };
        api('api/terrain.php?arena_id=' + arenaId).then(function (j) {
            if (!j || !j.ok || !j.terrain) return;
            applyDoc(j.terrain);
            return loadMapPair(j.terrain.splat_url, j.terrain.shade_url).then(function () { touch(); });
        }).catch(function () {});
    }

    global.LogTerrain = {
        mountEditor: mountEditor,
        attachGame: attachGame,
        pointer: pointer,
        movePaint: movePaint,
        pointerUp: function () { painting = false; },
        publishIfDirty: function () {
            if (!host || !dirty) return Promise.resolve({ ok: true, skipped: true });
            return publishNow();
        },
        hover: hover,
        showTemplate: applyLocalTemplate
    };
})(window);
