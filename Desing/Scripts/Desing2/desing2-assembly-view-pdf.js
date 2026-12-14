/**
 * Plano de montaje: vista a escala y PDF (US «Generar plano de montaje»).
 * La escena está en mm: en papel, 1 mm = `scale` mm reales. La imagen se coloca en el PDF con ese tamaño exacto.
 * `renderViewAtScale` también sirve para componer después el plano general con vistas a escala.
 */

export const ASSEMBLY_SCALES = [10, 20, 25, 50, 75, 100, 200];
export const DEFAULT_SCALE = 50;

const PT_PER_MM = 72 / 25.4;
const MARGIN_MM = 10;
const CAPTION_MM = 14;
const MAX_PX = 8192;
const PX_PER_MM = 8;

/** Medida en papel (mm) de un dibujo de `realW × realH` mm a escala 1:scale. */
export function paperSizeMm(realW, realH, scale) {
    const s = Number(scale) > 0 ? Number(scale) : DEFAULT_SCALE;
    return { width: Math.max(0, Number(realW) || 0) / s, height: Math.max(0, Number(realH) || 0) / s };
}

/** Píxeles por mm de papel: 8 (≈ 200 ppp) salvo que la imagen pase de 8192 px; el tamaño en papel no cambia. */
export function pixelsPerMm(paperW, paperH) {
    const side = Math.max(Number(paperW) || 0, Number(paperH) || 0, 1);
    return Math.min(PX_PER_MM, MAX_PX / side);
}

/**
 * Pinta `group` con cámara ortogonal mirando según `dir` (por defecto de frente, desde +Z). Encaja la imagen
 * con las cajas de cada malla vistas desde la cámara. Devuelve { dataUrl, realWidthMm, realHeightMm, pxWidth, pxHeight }
 * o null si está vacío. `pxPerMm` = píxeles por mm real (con tope de `maxPx` por lado). El grupo se clona.
 */
export function renderView(THREE, group, opts, sharedRenderer) {
    const o = opts || {};
    const copy = group.clone(true);
    copy.updateMatrixWorld(true);
    const f = viewFrame(THREE, copy, o.dir);
    if (!f) return null;
    const { camera, center, radius, dir } = f;
    const realW = f.x1 - f.x0;
    const realH = f.y1 - f.y0;
    const maxPx = o.maxPx || MAX_PX;
    const ppm = Math.min(Number(o.pxPerMm) || 0.4, maxPx / Math.max(realW, realH, 1));
    const pxW = Math.max(1, Math.round(realW * ppm));
    const pxH = Math.max(1, Math.round(realH * ppm));
    return paintView(THREE, copy, camera, center, radius, dir, realW, realH, pxW, pxH, sharedRenderer);
}

/**
 * Encuadre de renderView (también lo usa la exportación a DWG para que líneas e imagen coincidan): cámara
 * ortogonal según `dir` y caja vista desde la cámara con un 2 % de margen. `copy` ya con matrixWorld al día.
 */
export function viewFrame(THREE, copy, dirArr) {
    const box = new THREE.Box3().setFromObject(copy);
    if (box.isEmpty()) return null;
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 1);
    const d = dirArr || [0, 0, 1];
    const dir = new THREE.Vector3(d[0], d[1], d[2]).normalize();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, radius * 4 + 1000);
    camera.up.set(0, 1, 0);
    camera.position.copy(center).addScaledVector(dir, radius * 2 + 500);
    camera.lookAt(center);
    camera.updateMatrixWorld(true);
    const inv = camera.matrixWorldInverse;
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    const corner = new THREE.Vector3();
    copy.traverse(function (obj) {
        if (!obj.geometry || obj.visible === false) return;
        if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
        const b = obj.geometry.boundingBox;
        if (!b || b.isEmpty()) return;
        for (let i = 0; i < 8; i++) {
            corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z)
                .applyMatrix4(obj.matrixWorld).applyMatrix4(inv);
            x0 = Math.min(x0, corner.x); x1 = Math.max(x1, corner.x);
            y0 = Math.min(y0, corner.y); y1 = Math.max(y1, corner.y);
        }
    });
    if (!Number.isFinite(x0)) return null;
    const pad = Math.max(x1 - x0, y1 - y0) * 0.02;
    x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
    camera.left = x0; camera.right = x1; camera.top = y1; camera.bottom = y0;
    camera.updateProjectionMatrix();
    return { camera: camera, center: center, radius: radius, dir: dir, x0: x0, x1: x1, y0: y0, y1: y1 };
}

function paintView(THREE, copy, camera, center, radius, dir, realW, realH, pxW, pxH, sharedRenderer) {
    const renderer = sharedRenderer || new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    try {
        renderer.setPixelRatio(1);
        renderer.setSize(pxW, pxH, false);
        renderer.setClearColor(0xffffff, 1);
        const scene = new THREE.Scene();
        scene.add(copy);
        scene.add(new THREE.AmbientLight(0xffffff, 0.6));
        const key = new THREE.DirectionalLight(0xffe8c0, 1.1);
        key.position.copy(center).add(new THREE.Vector3(0.5, 0.8, 0.6).add(dir).multiplyScalar(radius * 3));
        scene.add(key);
        const fill = new THREE.DirectionalLight(0xeef2ff, 0.35);
        fill.position.copy(center).addScaledVector(dir, radius * 3).add(new THREE.Vector3(-radius, -radius, 0));
        scene.add(fill);
        renderer.render(scene, camera);
        return {
            dataUrl: renderer.domElement.toDataURL('image/png'),
            realWidthMm: realW,
            realHeightMm: realH,
            pxWidth: pxW,
            pxHeight: pxH,
        };
    } finally {
        if (!sharedRenderer) {
            renderer.dispose();
            if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
        }
    }
}

/**
 * Vista de frente a escala para su PDF. Devuelve { dataUrl, paperWidthMm, paperHeightMm, realWidthMm, realHeightMm } o null.
 */
export function renderViewAtScale(THREE, group, scale) {
    const s = Number(scale) > 0 ? Number(scale) : DEFAULT_SCALE;
    const copy = group.clone(true);
    copy.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(copy).getSize(new THREE.Vector3());
    const paperGuess = paperSizeMm(size.x * 1.04, size.y * 1.04, s);
    const image = renderView(THREE, copy, { pxPerMm: pixelsPerMm(paperGuess.width, paperGuess.height) / s });
    if (!image) return null;
    const paper = paperSizeMm(image.realWidthMm, image.realHeightMm, s);
    image.paperWidthMm = paper.width;
    image.paperHeightMm = paper.height;
    return image;
}

/**
 * Documento pdfmake de una vista: página del tamaño del dibujo + márgenes, imagen a su tamaño en papel,
 * rótulo «VISTA: … · E 1:50» y barra de escala de 1 m.
 */
export function viewPdfDefinition(image, title, scale, texts) {
    const t = texts || {};
    const s = Number(scale) > 0 ? Number(scale) : DEFAULT_SCALE;
    const imgW = image.paperWidthMm * PT_PER_MM;
    const imgH = image.paperHeightMm * PT_PER_MM;
    const margin = MARGIN_MM * PT_PER_MM;
    const barMm = 1000 / s;
    const barW = barMm * PT_PER_MM;
    const pageW = Math.max(imgW, barW + 120) + 2 * margin;
    const pageH = imgH + CAPTION_MM * PT_PER_MM + 2 * margin;
    return {
        pageSize: { width: pageW, height: pageH },
        pageMargins: [margin, margin, margin, margin],
        info: { title: (t.view || 'VISTA') + ' ' + title },
        content: [
            { image: image.dataUrl, width: imgW, height: imgH },
            {
                margin: [0, 6, 0, 0],
                columns: [
                    { width: 'auto', text: [{ text: (t.view || 'VISTA') + ': ', bold: true }, String(title || '')], fontSize: 9 },
                    { width: '*', text: (t.scale || 'Escala') + ' 1:' + s, fontSize: 9, alignment: 'right' },
                ],
            },
            {
                margin: [0, 3, 0, 0],
                columns: [
                    {
                        width: barW + 2,
                        canvas: [
                            { type: 'rect', x: 0, y: 0, w: barW / 2, h: 4, color: '#1f2933', lineColor: '#1f2933' },
                            { type: 'rect', x: barW / 2, y: 0, w: barW / 2, h: 4, color: '#ffffff', lineColor: '#1f2933' },
                        ],
                    },
                    { width: 'auto', text: '1 m', fontSize: 8, margin: [4, -2, 0, 0] },
                ],
            },
        ],
    };
}

/** Nombre de archivo sin caracteres raros: «Plano-montaje-40021-F-1-Exterior-1-50.pdf». */
export function pdfFileName(designId, title, scale) {
    const clean = String(title || 'vista').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
    return 'Plano-montaje-' + (designId || '') + '-' + clean + '-1-' + scale + '.pdf';
}

let pdfMakeReady = null;

function loadScript(src) {
    return new Promise(function (resolve, reject) {
        const s = document.createElement('script');
        s.src = src;
        s.onload = function () { resolve(); };
        s.onerror = function () { reject(new Error('No se pudo cargar ' + src)); };
        document.head.appendChild(s);
    });
}

/** Carga pdfmake (ya está en Scripts/datatables) solo cuando hace falta. */
export function loadPdfMake(libUrl, fontsUrl) {
    if (window.pdfMake && window.pdfMake.vfs) return Promise.resolve(window.pdfMake);
    if (!pdfMakeReady) {
        pdfMakeReady = (window.pdfMake ? Promise.resolve() : loadScript(libUrl))
            .then(function () { return window.pdfMake && window.pdfMake.vfs ? null : loadScript(fontsUrl); })
            .then(function () {
                if (!window.pdfMake) throw new Error('pdfmake no disponible');
                return window.pdfMake;
            })
            .catch(function (err) {
                pdfMakeReady = null;
                throw err;
            });
    }
    return pdfMakeReady;
}
