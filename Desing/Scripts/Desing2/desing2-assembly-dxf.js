/**
 * Plano de montaje → DXF (el servidor lo pasa a DWG con ODA, Desing_2/ExportAssemblyPlanDwg).
 * Solo líneas, polilíneas y textos, sin bloques: marco, columna, leyenda y sello como la hoja PDF;
 * vistas con escena 3D como aristas proyectadas y sus cotas como texto; imágenes (capturas, detalles,
 * leyendas, logo) como marco con su nombre. Unidades: mm de papel, origen abajo a la izquierda.
 * Funciones puras salvo viewVectors (necesita THREE).
 */
import { placedInside, stampDrawing, sheetScaleText } from './desing2-assembly-sheet.js?v=20261205c';
import { viewFrame } from './desing2-assembly-view-pdf.js?v=20261207a';

const PT_PER_MM = 72 / 25.4;
/** Alto de mayúscula respecto al tamaño de letra del PDF. */
const CAP_K = 0.7;
export const DXF_LAYERS = [
    ['MARCO', 7],
    ['SELLO', 5],
    ['VISTAS', 7],
    ['COTAS', 1],
    ['TEXTOS', 7],
    ['IMAGENES', 8],
];

/** Aristas de una malla con las normales de sus dos caras (vértices unidos por posición). Se cachea por geometría. */
function meshEdges(THREE, geo, cosFeature) {
    const pos = geo.attributes.position;
    const idx = geo.index;
    const triCount = idx ? idx.count / 3 : pos.count / 3;
    const ids = new Map();
    const vid = new Int32Array(pos.count);
    for (let i = 0; i < pos.count; i++) {
        const key = Math.round(pos.getX(i) * 100) + ',' + Math.round(pos.getY(i) * 100) + ',' + Math.round(pos.getZ(i) * 100);
        let id = ids.get(key);
        if (id === undefined) { id = ids.size; ids.set(key, id); }
        vid[i] = id;
    }
    const map = new Map();
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(3 * t) : 3 * t;
        const i1 = idx ? idx.getX(3 * t + 1) : 3 * t + 1;
        const i2 = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
        a.fromBufferAttribute(pos, i0);
        b.fromBufferAttribute(pos, i1);
        c.fromBufferAttribute(pos, i2);
        n.subVectors(c, b).cross(a.clone().sub(b));
        if (n.lengthSq() < 1e-12) continue;
        n.normalize();
        const tri = [i0, i1, i2];
        for (let k = 0; k < 3; k++) {
            const p = tri[k];
            const q = tri[(k + 1) % 3];
            if (vid[p] === vid[q]) continue;
            const key = vid[p] < vid[q] ? vid[p] + '_' + vid[q] : vid[q] + '_' + vid[p];
            const e = map.get(key);
            if (!e) map.set(key, { p: p, q: q, n1: [n.x, n.y, n.z], n2: null, count: 1 });
            else { e.count++; if (!e.n2) e.n2 = [n.x, n.y, n.z]; }
        }
    }
    const out = [];
    map.forEach(function (e) {
        const feature = !e.n2 || e.count > 2 || (e.n1[0] * e.n2[0] + e.n1[1] * e.n2[1] + e.n1[2] * e.n2[2]) < cosFeature;
        out.push({
            a: [pos.getX(e.p), pos.getY(e.p), pos.getZ(e.p)],
            b: [pos.getX(e.q), pos.getY(e.q), pos.getZ(e.q)],
            n1: e.n1, n2: e.n2, feature: feature,
        });
    });
    return out;
}

const DEPTH_VS = 'void main() {\n#include <begin_vertex>\n#include <project_vertex>\n}';
const DEPTH_FS = 'void main() {\n float d = gl_FragCoord.z;\n vec3 enc = fract(d * vec3(1.0, 255.0, 65025.0));\n'
    + ' enc -= enc.yzz * vec3(1.0 / 255.0, 1.0 / 255.0, 0.0);\n gl_FragColor = vec4(enc, 1.0);\n}';

/**
 * Profundidad (0 = cerca, 1 = lejos, 2 = fondo) de las mallas vistas con `camera`, en una rejilla w × h
 * (fila 0 abajo). Las cotas y líneas no tapan: se ocultan durante la pasada.
 */
function depthGrid(THREE, renderer, copy, camera, W, H) {
    const maxSide = Math.min(4096, (renderer.capabilities && renderer.capabilities.maxTextureSize) || 4096);
    const k = maxSide / Math.max(W, H, 1);
    const w = Math.max(1, Math.round(W * k));
    const h = Math.max(1, Math.round(H * k));
    const rt = new THREE.WebGLRenderTarget(w, h);
    const mat = new THREE.ShaderMaterial({ vertexShader: DEPTH_VS, fragmentShader: DEPTH_FS, side: THREE.DoubleSide });
    const hidden = [];
    copy.traverse(function (o) {
        if (o.visible && (o.isLine || o.isPoints || o.isSprite || (o.userData && o.userData.assemblyDimLabel != null))) {
            o.visible = false;
            hidden.push(o);
        }
    });
    const scene = new THREE.Scene();
    scene.overrideMaterial = mat;
    scene.add(copy);
    const prevTarget = renderer.getRenderTarget();
    const prevColor = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const buf = new Uint8Array(w * h * 4);
    try {
        renderer.setRenderTarget(rt);
        renderer.setClearColor(0xffffff, 1);
        renderer.clear();
        renderer.render(scene, camera);
        renderer.readRenderTargetPixels(rt, 0, 0, w, h, buf);
    } finally {
        renderer.setRenderTarget(prevTarget);
        renderer.setClearColor(prevColor, prevAlpha);
        scene.remove(copy);
        hidden.forEach(function (o) { o.visible = true; });
        rt.dispose();
        mat.dispose();
    }
    const depth = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) {
        const r = buf[4 * i];
        const g = buf[4 * i + 1];
        const bb = buf[4 * i + 2];
        depth[i] = r === 255 && g === 255 && bb === 255 ? 2 : r / 255 + g / 65025 + bb / 16581375;
    }
    return { w: w, h: h, depth: depth };
}

/**
 * Aristas y textos de cota de una vista vistos con la misma cámara que renderView (mismo encuadre).
 * Aristas = vivas (> 25°), bordes y siluetas (una cara mira a la cámara y la otra no). Con `opts.renderer`
 * (WebGL) se quitan las partes ocultas con un mapa de profundidad: sale lo mismo que se ve en la imagen.
 * Devuelve { segments: [u1,v1,u2,v2,…], texts: [{ u, v, h, rot, text }] } en fracciones del rectángulo de la
 * vista (u → derecha, v → abajo; h = alto del texto / alto de la vista) o null si no hay nada.
 */
export function viewVectors(THREE, group, opts) {
    const o = opts || {};
    const copy = group.clone(true);
    copy.updateMatrixWorld(true);
    const f = viewFrame(THREE, copy, o.dir);
    if (!f) return null;
    const W = f.x1 - f.x0;
    const H = f.y1 - f.y0;
    const cam = f.camera;
    const inv = cam.matrixWorldInverse;
    const range = Math.max(cam.far - cam.near, 1);
    let grid = null;
    if (o.renderer) {
        try {
            grid = depthGrid(THREE, o.renderer, copy, cam, W, H);
        } catch (err) {
            console.warn('[plano de montaje] DWG sin quitar líneas ocultas:', err);
        }
    }
    const pxMm = grid ? W / grid.w : 0;
    const bias = (Math.max(2, pxMm * 1.5)) / range;
    const segments = [];
    const texts = [];
    const seen = new Set();
    const edgeCache = new Map();
    const cosFeature = Math.cos(25 * Math.PI / 180);
    const toCam = f.dir.clone().normalize();
    const pa = new THREE.Vector3();
    const pb = new THREE.Vector3();
    const n1 = new THREE.Vector3();
    const n2 = new THREE.Vector3();
    const m = new THREE.Matrix4();
    const im = new THREE.Matrix4();
    const nm = new THREE.Matrix3();
    function uvOf(x, y) { return [(x - f.x0) / W, (f.y1 - y) / H]; }
    function emit(ax, ay, bx, by) {
        const p = uvOf(ax, ay);
        const q = uvOf(bx, by);
        if (Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6) return;
        const r = function (v) { return Math.round(v * 1e5); };
        const k1 = r(p[0]) + ',' + r(p[1]);
        const k2 = r(q[0]) + ',' + r(q[1]);
        const key = k1 < k2 ? k1 + ';' + k2 : k2 + ';' + k1;
        if (seen.has(key)) return;
        seen.add(key);
        segments.push(p[0], p[1], q[0], q[1]);
    }
    function visibleAt(x, y, d) {
        const gx = Math.floor((x - f.x0) / W * grid.w);
        const gy = Math.floor((y - f.y0) / H * grid.h);
        let far = -1;
        for (let j = gy - 1; j <= gy + 1; j++) {
            if (j < 0 || j >= grid.h) { far = 2; continue; }
            for (let i = gx - 1; i <= gx + 1; i++) {
                if (i < 0 || i >= grid.w) { far = 2; continue; }
                const v = grid.depth[j * grid.w + i];
                if (v > far) far = v;
            }
        }
        return d <= far + bias;
    }
    /** a, b en coordenadas de cámara. Sin rejilla, entera; con rejilla, solo los tramos visibles. */
    function segment(a, b, always) {
        if (!grid || always) { emit(a.x, a.y, b.x, b.y); return; }
        const da = (-a.z - cam.near) / range;
        const db = (-b.z - cam.near) / range;
        const lenPx = Math.hypot((b.x - a.x) / pxMm, (b.y - a.y) / pxMm);
        const n = Math.max(1, Math.ceil(lenPx));
        let start = -1;
        for (let i = 0; i <= n + 1; i++) {
            const t = i / n;
            const vis = i <= n && visibleAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, da + (db - da) * t);
            if (vis && start < 0) start = i;
            if (!vis && start >= 0) {
                const end = i - 1;
                if (end > start) {
                    const t0 = start / n;
                    const t1 = end / n;
                    emit(a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1);
                }
                start = -1;
            }
        }
    }
    function lineObject(geo, matrix, strip) {
        const pos = geo.attributes.position;
        const step = strip ? 1 : 2;
        for (let i = 0; i + 1 < pos.count; i += step) {
            pa.fromBufferAttribute(pos, i).applyMatrix4(matrix).applyMatrix4(inv);
            pb.fromBufferAttribute(pos, i + 1).applyMatrix4(matrix).applyMatrix4(inv);
            segment(pa, pb, true);
        }
    }
    function meshObject(edges, matrix) {
        nm.getNormalMatrix(matrix);
        for (let i = 0; i < edges.length; i++) {
            const e = edges[i];
            let keep = e.feature;
            if (!keep) {
                n1.fromArray(e.n1).applyMatrix3(nm);
                n2.fromArray(e.n2).applyMatrix3(nm);
                keep = (n1.dot(toCam) > 0) !== (n2.dot(toCam) > 0);
            }
            if (!keep) continue;
            pa.fromArray(e.a).applyMatrix4(matrix).applyMatrix4(inv);
            pb.fromArray(e.b).applyMatrix4(matrix).applyMatrix4(inv);
            segment(pa, pb, false);
        }
    }
    copy.traverseVisible(function (obj) {
        const ud = obj.userData || {};
        if (ud.assemblyDimLabel != null && obj.geometry) {
            const gp = obj.geometry.parameters || {};
            const h = Number(gp.height) || 1;
            const c = new THREE.Vector3(0, 0, 0).applyMatrix4(obj.matrixWorld).applyMatrix4(inv);
            const top = new THREE.Vector3(0, h / 2, 0).applyMatrix4(obj.matrixWorld).applyMatrix4(inv);
            const right = new THREE.Vector3(1, 0, 0).applyMatrix4(obj.matrixWorld).applyMatrix4(inv);
            const p = uvOf(c.x, c.y);
            const hh = Math.hypot(top.x - c.x, top.y - c.y) * 2;
            texts.push({ u: p[0], v: p[1], h: (hh * 0.56) / H, rot: Math.atan2(right.y - c.y, right.x - c.x) * 180 / Math.PI, text: String(ud.assemblyDimLabel) });
            return;
        }
        const geo = obj.geometry;
        if (!geo || !geo.attributes || !geo.attributes.position) return;
        if (obj.isLineSegments) { lineObject(geo, obj.matrixWorld, false); return; }
        if (obj.isLine) { lineObject(geo, obj.matrixWorld, true); return; }
        if (!obj.isMesh) return;
        let edges = edgeCache.get(geo);
        if (!edges) {
            edges = meshEdges(THREE, geo, cosFeature);
            edgeCache.set(geo, edges);
        }
        if (obj.isInstancedMesh) {
            for (let k = 0; k < obj.count; k++) {
                obj.getMatrixAt(k, im);
                m.multiplyMatrices(obj.matrixWorld, im);
                meshObject(edges, m);
            }
        } else {
            meshObject(edges, obj.matrixWorld);
        }
    });
    if (!segments.length && !texts.length) return null;
    return { segments: segments, texts: texts };
}
function rectPoly(x, y, w, h, layer) {
    return { t: 'poly', closed: true, layer: layer, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] };
}

/** Texto de una línea con su caja (x, y arriba, w) y alineación, centrado en vertical en `boxH`. */
function boxText(text, x, top, w, boxH, capH, align, layer) {
    const ax = align === 'center' ? x + w / 2 : (align === 'right' ? x + w : x);
    return { t: 'text', x: ax, y: top + boxH / 2, h: capH, text: String(text), align: align || 'left', rot: 0, layer: layer };
}

/**
 * Hoja → entidades en mm de papel (origen arriba a la izquierda, como el PDF):
 * { t:'line', x1,y1,x2,y2, layer } · { t:'poly', pts, closed, layer } · { t:'text', x,y (centro vertical), h, text, align, rot, layer }.
 * model: { layout, scale, items: [{ title, x, y, width, height, noScale, scale, vectors? }], legend, texts, stamp, date }.
 */
export function sheetDrawing(model) {
    const L = model.layout;
    const t = model.texts || {};
    const out = [];
    out.push(rectPoly(L.frame.x, L.frame.y, L.frame.w, L.frame.h, 'MARCO'));
    out.push({ t: 'line', x1: L.column.x, y1: L.column.y, x2: L.column.x, y2: L.column.y + L.column.h, layer: 'MARCO' });
    out.push({ t: 'line', x1: L.block.x, y1: L.block.y, x2: L.block.x + L.block.w, y2: L.block.y, layer: 'MARCO' });

    const fsMm = Math.max(7, Math.min(12, L.width / 95)) / PT_PER_MM;
    const items = (model.items || []).filter(function (it) { return placedInside(it, L); });
    items.forEach(function (it) {
        const v = it.vectors;
        if (v && (v.segments.length || v.texts.length)) {
            const s = v.segments;
            for (let i = 0; i + 3 < s.length; i += 4) {
                out.push({ t: 'line', x1: it.x + s[i] * it.width, y1: it.y + s[i + 1] * it.height, x2: it.x + s[i + 2] * it.width, y2: it.y + s[i + 3] * it.height, layer: 'VISTAS' });
            }
            v.texts.forEach(function (tx) {
                out.push({ t: 'text', x: it.x + tx.u * it.width, y: it.y + tx.v * it.height, h: tx.h * it.height, text: tx.text, align: 'center', rot: tx.rot || 0, layer: 'COTAS' });
            });
        } else {
            out.push(rectPoly(it.x, it.y, it.width, it.height, 'IMAGENES'));
            const h = Math.min(fsMm * 1.4, it.height * 0.2);
            out.push(boxText(it.title || '', it.x, it.y, it.width, it.height, h * CAP_K, 'center', 'IMAGENES'));
        }
        const caption = (t.view || 'VISTA') + ': ' + String(it.title || '') + (it.noScale ? '' : '  ·  1/' + (Number(it.scale) > 0 ? it.scale : model.scale));
        out.push(boxText(caption, it.x, it.y + it.height + 1.5, it.width, fsMm * 1.2, fsMm * CAP_K, 'left', 'TEXTOS'));
    });

    const legend = model.legend || [];
    if (legend.length) {
        const swW = Math.min(14, L.legend.w * 0.2);
        const rowH = fsMm * 1.6;
        let y = L.legend.y;
        out.push(boxText(t.legend || 'Leyenda de paneles', L.legend.x, y, L.legend.w, rowH, fsMm * CAP_K, 'left', 'TEXTOS'));
        y += rowH;
        legend.forEach(function (r) {
            out.push(rectPoly(L.legend.x, y + (rowH - 4) / 2, swW, 4, 'TEXTOS'));
            const name = (r.kind === 'panel' ? (t.panel || 'Panel') : (t.filler || 'Remate')) + ' (' + r.widthCm + 'x' + r.heightCm + ')';
            out.push(boxText(name, L.legend.x + swW + 3, y, L.legend.w - swW - 16, rowH, fsMm * 0.9 * CAP_K, 'left', 'TEXTOS'));
            out.push(boxText(String(r.count), L.legend.x, y, L.legend.w, rowH, fsMm * 0.9 * CAP_K, 'right', 'TEXTOS'));
            y += rowH;
        });
    }

    const stampData = Object.assign({}, model.stamp || {});
    if (!stampData.date) stampData.date = String(model.date || '');
    stampData.scale = sheetScaleText(items, t.various);
    stampDrawing(L.block, stampData, t).forEach(function (p) {
        if (p.t === 'line') out.push({ t: 'line', x1: p.x1, y1: p.y1, x2: p.x2, y2: p.y2, layer: 'SELLO' });
        else if (p.t === 'image') out.push(boxText(t.stampLogo || 'LOGO', p.x, p.y, p.w, p.h, Math.min(p.h * 0.3, fsMm) * CAP_K, 'center', 'IMAGENES'));
        else if (p.t === 'text' && String(p.text).trim()) out.push(boxText(p.text, p.x, p.y, p.w, p.size * 1.2, p.size * CAP_K, p.align, 'SELLO'));
    });
    return { width: L.width, height: L.height, entities: out };
}

function num(n) {
    const v = Math.round(Number(n) * 1000) / 1000;
    return String(Object.is(v, -0) ? 0 : v);
}

/** Texto DXF: sin saltos ni controles; lo que no es ASCII como \U+XXXX (lo leen AutoCAD y ODA). */
export function dxfText(s) {
    let out = '';
    const str = String(s == null ? '' : s).replace(/[\r\n\t]+/g, ' ');
    for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        if (c < 32) continue;
        out += c > 126 ? '\\U+' + ('000' + c.toString(16).toUpperCase()).slice(-4) : str[i];
    }
    return out;
}

/** DXF R12 (AC1009) ASCII de un dibujo de sheetDrawing. Y se invierte: en DXF crece hacia arriba. */
export function toDxf(drawing) {
    const H = drawing.height;
    const L = [];
    function g(code, value) { L.push(String(code), String(value)); }
    function Y(y) { return num(H - y); }
    g(0, 'SECTION'); g(2, 'HEADER');
    g(9, '$ACADVER'); g(1, 'AC1009');
    g(9, '$DWGCODEPAGE'); g(3, 'ANSI_1252');
    g(9, '$INSBASE'); g(10, 0); g(20, 0); g(30, 0);
    g(9, '$EXTMIN'); g(10, 0); g(20, 0); g(30, 0);
    g(9, '$EXTMAX'); g(10, num(drawing.width)); g(20, num(H)); g(30, 0);
    g(9, '$LIMMIN'); g(10, 0); g(20, 0);
    g(9, '$LIMMAX'); g(10, num(drawing.width)); g(20, num(H));
    g(9, '$MEASUREMENT'); g(70, 1);
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'TABLES');
    g(0, 'TABLE'); g(2, 'LTYPE'); g(70, 1);
    g(0, 'LTYPE'); g(2, 'CONTINUOUS'); g(70, 0); g(3, 'Solid line'); g(72, 65); g(73, 0); g(40, 0);
    g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'LAYER'); g(70, DXF_LAYERS.length + 1);
    g(0, 'LAYER'); g(2, '0'); g(70, 0); g(62, 7); g(6, 'CONTINUOUS');
    DXF_LAYERS.forEach(function (l) { g(0, 'LAYER'); g(2, l[0]); g(70, 0); g(62, l[1]); g(6, 'CONTINUOUS'); });
    g(0, 'ENDTAB');
    g(0, 'TABLE'); g(2, 'STYLE'); g(70, 1);
    g(0, 'STYLE'); g(2, 'STANDARD'); g(70, 0); g(40, 0); g(41, 1); g(50, 0); g(71, 0); g(42, 2.5); g(3, 'arial.ttf'); g(4, '');
    g(0, 'ENDTAB');
    g(0, 'ENDSEC');
    g(0, 'SECTION'); g(2, 'ENTITIES');
    drawing.entities.forEach(function (e) {
        if (e.t === 'line') {
            g(0, 'LINE'); g(8, e.layer); g(10, num(e.x1)); g(20, Y(e.y1)); g(30, 0); g(11, num(e.x2)); g(21, Y(e.y2)); g(31, 0);
        } else if (e.t === 'poly') {
            g(0, 'POLYLINE'); g(8, e.layer); g(66, 1); g(10, 0); g(20, 0); g(30, 0); g(70, e.closed ? 1 : 0);
            e.pts.forEach(function (p) { g(0, 'VERTEX'); g(8, e.layer); g(10, num(p[0])); g(20, Y(p[1])); g(30, 0); });
            g(0, 'SEQEND'); g(8, e.layer);
        } else if (e.t === 'text') {
            const text = dxfText(e.text);
            if (!text.trim() || !(e.h > 0)) return;
            const hal = e.align === 'center' ? 1 : (e.align === 'right' ? 2 : 0);
            g(0, 'TEXT'); g(8, e.layer); g(10, num(e.x)); g(20, Y(e.y)); g(30, 0); g(40, num(e.h)); g(1, text);
            if (e.rot) g(50, num(e.rot));
            g(7, 'STANDARD'); g(72, hal); g(11, num(e.x)); g(21, Y(e.y)); g(31, 0); g(73, 2);
        }
    });
    g(0, 'ENDSEC');
    g(0, 'EOF');
    return L.join('\r\n') + '\r\n';
}
