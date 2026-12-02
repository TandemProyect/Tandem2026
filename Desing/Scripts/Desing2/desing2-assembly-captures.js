/**
 * Plano de montaje: vistas 3D capturadas del diseño (US «Generar plano de montaje»).
 * Se guardan en el navegador (IndexedDB, por diseño) y salen en la lista de vistas, en su PDF y en el plano general.
 */

const DB_NAME = 'desing2-assembly';
const STORE = 'captures';
const PT_PER_MM = 72 / 25.4;

function openDb() {
    return new Promise(function (resolve, reject) {
        if (!window.indexedDB) {
            reject(new Error('IndexedDB no disponible'));
            return;
        }
        const req = window.indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains(STORE)) {
                const os = db.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
                os.createIndex('designId', 'designId', { unique: false });
            }
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error || new Error('IndexedDB')); };
    });
}

function run(mode, fn) {
    return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
            const tx = db.transaction(STORE, mode);
            const out = fn(tx.objectStore(STORE));
            tx.oncomplete = function () {
                db.close();
                resolve(out && 'result' in out ? out.result : out);
            };
            tx.onerror = function () {
                db.close();
                reject(tx.error || new Error('IndexedDB'));
            };
        });
    });
}

/** Capturas del diseño, por orden de creación. */
export function listCaptures(designId) {
    return run('readonly', function (os) {
        return os.index('designId').getAll(Number(designId));
    }).then(function (rows) {
        return (rows || []).sort(function (a, b) { return a.id - b.id; });
    });
}

/** Guarda { designId, name, dataUrl, width, height, mmPerPx } y devuelve la fila con su id. mmPerPx > 0 = captura a escala. */
export function addCapture(capture) {
    const row = {
        designId: Number(capture.designId),
        name: String(capture.name || ''),
        dataUrl: capture.dataUrl,
        width: Number(capture.width) || 0,
        height: Number(capture.height) || 0,
        mmPerPx: Number(capture.mmPerPx) > 0 ? Number(capture.mmPerPx) : 0,
        signature: String(capture.signature || ''),
        createdAt: new Date().toISOString(),
    };
    return run('readwrite', function (os) {
        return os.add(row);
    }).then(function (id) {
        row.id = id;
        return row;
    });
}

/** Borra todas las capturas del diseño (el diseño cambió: ya no valen). */
export function clearCaptures(designId) {
    return listCaptures(designId).then(function (rows) {
        if (!rows.length) return 0;
        return run('readwrite', function (os) {
            rows.forEach(function (row) { os.delete(row.id); });
        }).then(function () { return rows.length; });
    });
}

export function deleteCapture(id) {
    return run('readwrite', function (os) {
        return os.delete(Number(id));
    });
}

/** Siguiente nombre libre: «Vista 3D 1», «Vista 3D 2»… (sigue al número más alto, aunque se hayan borrado otras). */
export function nextCaptureName(existing, base) {
    const prefix = String(base || 'Vista 3D') + ' ';
    let max = 0;
    (existing || []).forEach(function (c) {
        const name = String((c && c.name) || '');
        if (name.indexOf(prefix) !== 0) return;
        const n = Number(name.slice(prefix.length));
        if (Number.isInteger(n) && n > max) max = n;
    });
    return prefix + (max + 1);
}

/**
 * Ventana marcada con dos puntos (px de pantalla relativos al lienzo, `cssW × cssH`) pasada a píxeles de una imagen
 * `imgW × imgH` del mismo lienzo. Da igual el orden de las esquinas; se recorta al lienzo. null si es muy pequeña (< 8 px).
 */
export function windowCropRect(a, b, cssW, cssH, imgW, imgH) {
    const clamp = function (v, max) { return Math.max(0, Math.min(max, v)); };
    const x0 = clamp(Math.min(a.x, b.x), cssW);
    const x1 = clamp(Math.max(a.x, b.x), cssW);
    const y0 = clamp(Math.min(a.y, b.y), cssH);
    const y1 = clamp(Math.max(a.y, b.y), cssH);
    if (x1 - x0 < 8 || y1 - y0 < 8 || !(cssW > 0) || !(cssH > 0)) return null;
    const kx = imgW / cssW;
    const ky = imgH / cssH;
    const sx = Math.round(x0 * kx);
    const sy = Math.round(y0 * ky);
    return {
        sx: sx,
        sy: sy,
        sw: Math.max(1, Math.min(imgW - sx, Math.round((x1 - x0) * kx))),
        sh: Math.max(1, Math.min(imgH - sy, Math.round((y1 - y0) * ky))),
    };
}

/** Lado largo con el que hay que capturar el lienzo para que la ventana salga con `target` px (tope `cap`). */
export function captureLongFor(windowLongCss, canvasLongCss, target, cap) {
    const want = (Number(target) || 2400) * (Number(canvasLongCss) || 1) / Math.max(Number(windowLongCss) || 1, 1);
    return Math.round(Math.min(Number(cap) || 6000, Math.max(Number(target) || 2400, want)));
}

/** Recorta una imagen en data URL a `rect` (px de la imagen). Devuelve { dataUrl, width, height }. */
export function cropDataUrl(dataUrl, rect) {
    return new Promise(function (resolve, reject) {
        const img = new Image();
        img.onload = function () {
            const c = document.createElement('canvas');
            c.width = rect.sw;
            c.height = rect.sh;
            c.getContext('2d').drawImage(img, rect.sx, rect.sy, rect.sw, rect.sh, 0, 0, rect.sw, rect.sh);
            resolve({ dataUrl: c.toDataURL('image/png'), width: rect.sw, height: rect.sh });
        };
        img.onerror = function () { reject(new Error('No se pudo recortar la captura')); };
        img.src = dataUrl;
    });
}

/**
 * Captura a escala: mm reales por px de la imagen. El visor da mm por px de pantalla (`mmPerCssPx`) y la imagen
 * del lienzo (`cssW` px de pantalla) sale con `imgW` px. 0 si falta algún dato.
 */
export function capturedMmPerPx(mmPerCssPx, cssW, imgW) {
    if (!(mmPerCssPx > 0) || !(cssW > 0) || !(imgW > 0)) return 0;
    return mmPerCssPx * cssW / imgW;
}

/** Medidas en px de una imagen en data URL. */
export function imageSize(dataUrl) {
    return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () { resolve({ width: img.naturalWidth, height: img.naturalHeight }); };
        img.onerror = function () { resolve({ width: 0, height: 0 }); };
        img.src = dataUrl;
    });
}

/**
 * PDF de una captura (sin escala: es una perspectiva). Hoja A4 o A3 apaisada; la imagen ocupa el ancho útil
 * sin pasarse del alto, y debajo el rótulo «VISTA: …».
 */
export function capturePdfDefinition(capture, texts, paper) {
    const t = texts || {};
    const size = paper === 'A3' ? { w: 420, h: 297 } : { w: 297, h: 210 };
    const margin = 10;
    const captionMm = 10;
    const maxW = size.w - 2 * margin;
    const maxH = size.h - 2 * margin - captionMm;
    const ratio = (Number(capture.width) || 1) / (Number(capture.height) || 1);
    let w = maxW;
    let h = w / ratio;
    if (h > maxH) {
        h = maxH;
        w = h * ratio;
    }
    return {
        pageSize: { width: size.w * PT_PER_MM, height: size.h * PT_PER_MM },
        pageMargins: [margin * PT_PER_MM, margin * PT_PER_MM, margin * PT_PER_MM, margin * PT_PER_MM],
        info: { title: (t.view || 'VISTA') + ' ' + capture.name },
        content: [
            { image: capture.dataUrl, width: w * PT_PER_MM, height: h * PT_PER_MM, alignment: 'center' },
            { text: [{ text: (t.view || 'VISTA') + ': ', bold: true }, String(capture.name || '')], fontSize: 9, margin: [0, 6, 0, 0] },
        ],
    };
}
