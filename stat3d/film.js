// ==========================================================
// 🎬 영상 만들기 (stat3d/film.js) — 한 장면씩 그려서 MP4(H.264)로 묶음. 「영상 저장」을 누를 때만 받음
//   · 휴대폰 안의 영상 만드는 칩(WebCodecs)을 써서 화면을 녹화하지 않고 한 장씩 → 느린 폰에서도 끊기지 않는 30fps
//   · 안 되는 브라우저는 화면 녹화(MediaRecorder)로 대신함. 서버로 보내는 것 없음
// ==========================================================
(function () {
    'use strict';
    // ---------- MP4 상자 만들기 ----------
    const u8 = (...a) => Uint8Array.from(a), str = s => Uint8Array.from(s, c => c.charCodeAt(0)), u16 = v => u8(v >> 8 & 255, v & 255), u32 = v => u8(v >>> 24 & 255, v >>> 16 & 255, v >>> 8 & 255, v & 255);
    function cat(L) { let n = 0; for (const a of L) n += a.byteLength; const o = new Uint8Array(n); let p = 0; for (const a of L) { o.set(a, p); p += a.byteLength; } return o; }
    const box = (t, ...L) => { const b = cat(L); return cat([u32(b.byteLength + 8), str(t), b]); }, full = (t, v, f, ...L) => box(t, u8(v, f >> 16 & 255, f >> 8 & 255, f & 255), ...L), zero = n => new Uint8Array(n);
    // samples: [{ d: Uint8Array, key }] — 모두 같은 길이(1/fps)
    function mp4(samples, o) {
        const ts = 90000, step = Math.round(ts / o.fps), n = samples.length, dur = step * n, mat = cat([u32(0x10000), zero(12), u32(0x10000), zero(12), u32(0x40000000)]), ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
        const cs = o.color || {}, PR = { bt709: 1, bt470bg: 5, smpte170m: 6 }, TR = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 }, MX = { rgb: 0, bt709: 1, bt470bg: 5, smpte170m: 6 };
        const colr = box('colr', str('nclx'), u16(PR[cs.primaries] || 1), u16(TR[cs.transfer] || 1), u16(MX[cs.matrix] == null ? 1 : MX[cs.matrix]), u8(cs.fullRange ? 128 : 0));
        const avc1 = box('avc1', zero(6), u16(1), zero(16), u16(o.w), u16(o.h), u32(0x480000), u32(0x480000), zero(4), u16(1), zero(32), u16(24), u16(0xffff), box('avcC', o.desc), colr);
        const keys = []; samples.forEach((s, i) => { if (s.key) keys.push(i + 1); });
        const moov = at => box('moov',
            full('mvhd', 0, 0, zero(8), u32(ts), u32(dur), u32(0x10000), u16(0x100), zero(10), mat, zero(24), u32(2)),
            box('trak', full('tkhd', 0, 3, zero(8), u32(1), zero(4), u32(dur), zero(8), u16(0), u16(0), u16(0), zero(2), mat, u32(o.w * 65536), u32(o.h * 65536)),
                box('mdia', full('mdhd', 0, 0, zero(8), u32(ts), u32(dur), u16(0x55c4), u16(0)), full('hdlr', 0, 0, zero(4), str('vide'), zero(12), str('video'), u8(0)),
                    box('minf', full('vmhd', 0, 1, zero(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
                        box('stbl', full('stsd', 0, 0, u32(1), avc1), full('stts', 0, 0, u32(1), u32(n), u32(step)), full('stss', 0, 0, u32(keys.length), ...keys.map(u32)), full('stsc', 0, 0, u32(1), u32(1), u32(n), u32(1)), full('stsz', 0, 0, u32(0), u32(n), ...samples.map(s => u32(s.d.byteLength))), full('stco', 0, 0, u32(1), u32(at)))))));
        const head = ftyp.byteLength + moov(0).byteLength + 8; let size = 8; samples.forEach(s => { size += s.d.byteLength; });
        return new Blob([ftyp, moov(head), u32(size), str('mdat'), ...samples.map(s => s.d)], { type: 'video/mp4' });
    }

    const rest = ms => new Promise(r => setTimeout(r, ms || 0));
    async function pick(w, h, fps, bitrate) {
        if (typeof VideoEncoder !== 'function' || typeof VideoFrame !== 'function') return null;
        for (const codec of ['avc1.64001f', 'avc1.640028', 'avc1.4d001f', 'avc1.42001f', 'avc1.42e01f']) for (const hardwareAcceleration of ['prefer-hardware', 'no-preference']) {
            const c = { codec, width: w, height: h, bitrate, framerate: fps, hardwareAcceleration, avc: { format: 'avc' } }; try { const r = await VideoEncoder.isConfigSupported(c); if (r.supported) return c; } catch (e) {}
        }
        return null;
    }
    // canvas 에 draw(i) 로 한 장씩 그리면 → { blob, ext }. stop() 이 참이면 그만두고 null
    async function record(cv, o) {
        const w = cv.width, h = cv.height, cfg = o.noWC ? null : await pick(w, h, o.fps, o.bitrate || 8e6); if (!cfg) return tape(cv, o);
        const S = []; let desc = null, color = null, bad = null;
        const enc = new VideoEncoder({ output(ch, meta) { const d = new Uint8Array(ch.byteLength); ch.copyTo(d); S.push({ d, key: ch.type === 'key' }); const q = meta && meta.decoderConfig; if (q && q.description && !desc) { const b = q.description; desc = new Uint8Array(b.buffer ? b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) : b.slice(0)); color = q.colorSpace; } }, error(e) { bad = e; } });
        try {
            enc.configure(cfg);
            for (let i = 0; i < o.frames; i++) {
                if (bad) throw bad; if (o.stop && o.stop()) return null; o.draw(i); const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / o.fps), duration: Math.round(1e6 / o.fps) }); enc.encode(f, { keyFrame: i % (o.fps * 2) === 0 }); f.close();
                if (i % 2) await rest(); let g = 0; while (enc.encodeQueueSize > 5 && g++ < 400) await rest(5);
            }
            await enc.flush(); if (bad) throw bad;
        } catch (e) { if (S.length > 20 || o.noTape) throw e; console.warn('WebCodecs', e); return tape(cv, o); } finally { try { enc.close(); } catch (e) {} }
        if (!desc || !S.length) throw new Error('영상 조각이 없음'); return { blob: mp4(S, { w, h, fps: o.fps, desc, color }), ext: 'mp4' };
    }
    // 대신 쓰는 방법: 그리는 캔버스를 실제 시간대로 녹화
    async function tape(cv, o) {
        if (typeof MediaRecorder !== 'function' || !cv.captureStream) throw new Error('영상 만들기를 못 씀'); const type = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)); if (!type) throw new Error('영상 만들기를 못 씀');
        o.draw(0); const st = cv.captureStream(o.fps), R = new MediaRecorder(st, { mimeType: type, videoBitsPerSecond: o.bitrate || 8e6 }), P = []; R.ondataavailable = e => { if (e.data && e.data.size) P.push(e.data); }; const end = new Promise((ok, no) => { R.onstop = ok; R.onerror = e => no(e.error || e); }); R.start(500); const t0 = performance.now(); let off = false;
        for (let i = 0; i < o.frames;) { if (o.stop && o.stop()) { off = true; break; } o.draw(i); i = Math.max(i + 1, Math.floor((performance.now() - t0) * o.fps / 1000)); await rest(Math.max(0, t0 + i * 1000 / o.fps - performance.now())); }   // 그리는 게 늦으면 장면을 건너뛰어 원래 빠르기를 지킴
        R.stop(); await end; st.getTracks().forEach(t => t.stop()); return off ? null : { blob: new Blob(P, { type: type.split(';')[0] }), ext: /mp4/.test(type) ? 'mp4' : 'webm' };
    }
    window.S3F = { record, mp4 };
})();
