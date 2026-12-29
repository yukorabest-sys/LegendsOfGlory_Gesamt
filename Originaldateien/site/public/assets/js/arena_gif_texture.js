/**
 * Arena GIF → animierte Three.js CanvasTexture.
 * Benötigt omggif (GifReader) und THREE (global oder als Argument).
 */
(function (global) {
    'use strict';

    var cache = Object.create(null);
    var active = [];

    function getTHREE(explicit) {
        if (explicit) return explicit;
        return global.THREE || null;
    }

    function isGifUrl(url) {
        return /\.gif(?:\?|#|$)/i.test(String(url || ''));
    }

    function clearRectRGBA(pixels, strideW, x, y, w, h) {
        var x0 = Math.max(0, x | 0);
        var y0 = Math.max(0, y | 0);
        var x1 = Math.min(strideW, x0 + (w | 0));
        var y1 = Math.min((pixels.length / (strideW * 4)) | 0, y0 + (h | 0));
        for (var yy = y0; yy < y1; yy++) {
            var row = (yy * strideW + x0) * 4;
            for (var xx = x0; xx < x1; xx++) {
                pixels[row++] = 0;
                pixels[row++] = 0;
                pixels[row++] = 0;
                pixels[row++] = 0;
            }
        }
    }

    function frameDelayMs(info) {
        // omggif: delay in 1/100 s; 0 → Browser-üblich ~100 ms
        var cs = info && info.delay != null ? (info.delay | 0) : 0;
        if (cs <= 0) return 100;
        return Math.max(20, cs * 10);
    }

    function configureTexture(tex, THREE) {
        if (!tex || !THREE) return tex;
        try { tex.colorSpace = THREE.SRGBColorSpace; } catch (_) {}
        tex.wrapS = THREE.ClampToEdgeWrapping;
        tex.wrapT = THREE.ClampToEdgeWrapping;
        tex.generateMipmaps = false;
        tex.minFilter = THREE.LinearFilter;
        tex.magFilter = THREE.LinearFilter;
        tex.premultiplyAlpha = false;
        tex.needsUpdate = true;
        return tex;
    }

    function composeFrames(reader) {
        var w = reader.width;
        var h = reader.height;
        var n = reader.numFrames();
        var pixels = new Uint8ClampedArray(w * h * 4);
        var frames = [];
        var prevBackup = null;

        for (var i = 0; i < n; i++) {
            var info = reader.frameInfo(i);
            if (i > 0) {
                var prev = reader.frameInfo(i - 1);
                if (prev.disposal === 2) {
                    clearRectRGBA(pixels, w, prev.x, prev.y, prev.width, prev.height);
                } else if (prev.disposal === 3 && prevBackup) {
                    pixels.set(prevBackup);
                }
            }
            if (info.disposal === 3) {
                prevBackup = new Uint8ClampedArray(pixels);
            } else {
                prevBackup = null;
            }
            reader.decodeAndBlitFrameRGBA(i, pixels);
            frames.push({
                delay: frameDelayMs(info),
                data: new Uint8ClampedArray(pixels)
            });
        }
        return frames;
    }

    function removeActive(entry) {
        var idx = active.indexOf(entry);
        if (idx >= 0) active.splice(idx, 1);
    }

    function makeEntry(url, frames, canvas, ctx, imageData, texture) {
        var entry = {
            url: url,
            texture: texture,
            canvas: canvas,
            ctx: ctx,
            imageData: imageData,
            frames: frames,
            frameIndex: 0,
            acc: 0,
            refs: 1,
            disposed: false,
            tick: function (dt) {
                if (entry.disposed || !entry.frames || entry.frames.length < 2) return;
                var d = Math.max(0, Number(dt) || 0);
                entry.acc += d;
                var guard = 0;
                while (guard++ < 8) {
                    var fr = entry.frames[entry.frameIndex];
                    var need = (fr.delay || 100) / 1000;
                    if (entry.acc < need) break;
                    entry.acc -= need;
                    entry.frameIndex = (entry.frameIndex + 1) % entry.frames.length;
                    fr = entry.frames[entry.frameIndex];
                    entry.imageData.data.set(fr.data);
                    entry.ctx.putImageData(entry.imageData, 0, 0);
                    entry.texture.needsUpdate = true;
                }
            },
            dispose: function () {
                if (entry.disposed) return;
                entry.disposed = true;
                removeActive(entry);
                if (cache[entry.url] === entry) delete cache[entry.url];
                try {
                    if (entry.texture) entry.texture.dispose();
                } catch (_) {}
                entry.texture = null;
                entry.frames = null;
                entry.canvas = null;
                entry.ctx = null;
                entry.imageData = null;
            }
        };
        return entry;
    }

    /**
     * @param {string} url
     * @param {object} [THREE]
     * @returns {Promise<{texture:object,tick:Function,dispose:Function,url:string}>}
     */
    function load(url, THREE) {
        var path = String(url || '').trim();
        if (!path) return Promise.reject(new Error('GIF: leere URL'));
        var T = getTHREE(THREE);
        if (!T) return Promise.reject(new Error('GIF: THREE fehlt'));
        if (typeof global.GifReader !== 'function') {
            return Promise.reject(new Error('GIF: GifReader (omggif) fehlt'));
        }

        if (cache[path] && !cache[path].disposed) {
            cache[path].refs++;
            return Promise.resolve(cache[path]);
        }

        return fetch(path, { credentials: 'same-origin' })
            .then(function (res) {
                if (!res.ok) throw new Error('GIF HTTP ' + res.status);
                return res.arrayBuffer();
            })
            .then(function (buf) {
                var reader = new global.GifReader(new Uint8Array(buf));
                if (!reader.numFrames()) throw new Error('GIF ohne Frames');
                var frames = composeFrames(reader);
                var canvas = document.createElement('canvas');
                canvas.width = reader.width;
                canvas.height = reader.height;
                var ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (!ctx) throw new Error('GIF: Canvas-Context');
                var imageData = ctx.createImageData(reader.width, reader.height);
                imageData.data.set(frames[0].data);
                ctx.putImageData(imageData, 0, 0);

                var texture = new T.CanvasTexture(canvas);
                configureTexture(texture, T);
                try {
                    texture.userData = texture.userData || {};
                    texture.userData.isArenaGif = true;
                    texture.userData.gifUrl = path;
                } catch (_) {}

                var entry = makeEntry(path, frames, canvas, ctx, imageData, texture);
                cache[path] = entry;
                active.push(entry);
                return entry;
            });
    }

    function release(urlOrTexture) {
        var url = null;
        if (urlOrTexture && typeof urlOrTexture === 'object' && urlOrTexture.userData) {
            url = urlOrTexture.userData.gifUrl || null;
        } else {
            url = String(urlOrTexture || '').trim();
        }
        if (!url || !cache[url]) return;
        var entry = cache[url];
        entry.refs = Math.max(0, (entry.refs | 0) - 1);
        if (entry.refs <= 0) entry.dispose();
    }

    function tickAll(dt) {
        if (!active.length) return;
        for (var i = 0; i < active.length; i++) {
            try { active[i].tick(dt); } catch (_) {}
        }
    }

    function disposeAll() {
        var list = active.slice();
        for (var i = 0; i < list.length; i++) {
            try { list[i].dispose(); } catch (_) {}
        }
        active.length = 0;
        cache = Object.create(null);
    }

    global.ArenaGifTexture = {
        isGifUrl: isGifUrl,
        load: load,
        release: release,
        tickAll: tickAll,
        disposeAll: disposeAll,
        configureTexture: configureTexture
    };
})(typeof window !== 'undefined' ? window : this);
