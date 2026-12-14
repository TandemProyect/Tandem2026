/**
 * Detalles (PDF) y leyendas (Word .docx) para la hoja de «Generar PDF» (US «Generar plano de montaje»).
 * Son globales (salen en todos los diseños): Desing_2/ListAssemblyAttachments, UploadAssemblyAttachment,
 * DeleteAssemblyAttachment, AssemblyAttachmentFile. Cada documento se pasa a imagen en el navegador para
 * arrastrarlo a la hoja como una vista sin escala: PDF con pdf.js (una imagen por página), Word con
 * mammoth (a HTML) + html2canvas. Las librerías se cargan solo al abrir la pestaña.
 */

const loaded = new Map();
const PDF_MAX_PAGES = 20;
const PDF_RENDER_PX = 2000;
const DOCX_WIDTH_PX = 794;

function loadScript(src) {
    if (!src) return Promise.reject(new Error('Falta la librería'));
    if (!loaded.has(src)) {
        loaded.set(src, new Promise(function (resolve, reject) {
            const s = document.createElement('script');
            s.src = src;
            s.onload = function () { resolve(); };
            s.onerror = function () {
                loaded.delete(src);
                reject(new Error('No se pudo cargar ' + src));
            };
            document.head.appendChild(s);
        }));
    }
    return loaded.get(src);
}

/** Id de cada imagen en la hoja: «d<id>-p<n>» (página n de un detalle) o «l<id>» (leyenda). */
export function attachmentItemId(att, page) {
    return att.kind === 'detail' ? 'd' + att.id + '-p' + (page || 1) : 'l' + att.id;
}

/** Nombre de la imagen: el del documento y, si el PDF tiene varias páginas, «· p. n». */
export function attachmentItemTitle(att, page, pages) {
    return pages > 1 ? att.name + ' · p. ' + page : att.name;
}

/** Ancho en px para pintar una página de `w × h` puntos con el lado largo a `target` px. */
export function pdfRenderScale(w, h, target) {
    const longSide = Math.max(Number(w) || 0, Number(h) || 0, 1);
    return (Number(target) || PDF_RENDER_PX) / longSide;
}

export function listAttachments(url) {
    return fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.message) || 'No se pudieron cargar los documentos');
            return data.items || [];
        });
}

export function uploadAttachment(url, kind, file) {
    const fd = new FormData();
    fd.append('kind', kind);
    fd.append('file', file, file.name);
    return fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.message) || 'No se pudo subir el documento');
            return data.item;
        });
}

export function deleteAttachment(url, id) {
    const fd = new FormData();
    fd.append('id', String(id));
    return fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.message) || 'No se pudo borrar');
            return true;
        });
}

function fetchBytes(url) {
    return fetch(url, { credentials: 'same-origin' }).then(function (r) {
        if (!r.ok) throw new Error('No se pudo leer el documento');
        return r.arrayBuffer();
    });
}

/** Páginas del PDF como imágenes: [{ page, pages, dataUrl, width, height }]. */
export function renderPdfPages(att, libs) {
    return loadScript(libs.pdf).then(function () {
        const pdfjs = window.pdfjsLib;
        if (!pdfjs) throw new Error('pdf.js no disponible');
        pdfjs.GlobalWorkerOptions.workerSrc = libs.pdfWorker;
        return fetchBytes(att.url).then(function (bytes) {
            return pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
        }).then(function (doc) {
            const pages = Math.min(doc.numPages, PDF_MAX_PAGES);
            const out = [];
            let chain = Promise.resolve();
            for (let n = 1; n <= pages; n++) {
                chain = chain.then(function () {
                    return doc.getPage(n).then(function (page) {
                        const base = page.getViewport({ scale: 1 });
                        const viewport = page.getViewport({ scale: pdfRenderScale(base.width, base.height, PDF_RENDER_PX) });
                        const canvas = document.createElement('canvas');
                        canvas.width = Math.round(viewport.width);
                        canvas.height = Math.round(viewport.height);
                        const ctx = canvas.getContext('2d');
                        ctx.fillStyle = '#fff';
                        ctx.fillRect(0, 0, canvas.width, canvas.height);
                        return page.render({ canvasContext: ctx, viewport: viewport }).promise.then(function () {
                            out.push({ page: n, pages: pages, dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height });
                        });
                    });
                });
            }
            return chain.then(function () {
                if (typeof doc.destroy === 'function') doc.destroy();
                return out;
            });
        });
    });
}

/** El Word como una imagen: { dataUrl, width, height }. Ancho de una hoja A4 a 96 ppp, alto el que ocupe. */
export function renderDocx(att, libs) {
    return Promise.all([loadScript(libs.mammoth), loadScript(libs.html2canvas)]).then(function () {
        if (!window.mammoth || !window.html2canvas) throw new Error('mammoth / html2canvas no disponibles');
        return fetchBytes(att.url);
    }).then(function (bytes) {
        return window.mammoth.convertToHtml({ arrayBuffer: bytes });
    }).then(function (result) {
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + DOCX_WIDTH_PX + 'px;padding:32px 40px;background:#fff;color:#111;' +
            'font:13px/1.45 Arial,Helvetica,sans-serif;box-sizing:border-box';
        box.innerHTML = '<style>.d2-docx table{border-collapse:collapse}.d2-docx td,.d2-docx th{border:1px solid #888;padding:2px 6px}' +
            '.d2-docx img{max-width:100%}.d2-docx p{margin:0 0 6px}</style><div class="d2-docx">' + (result.value || '') + '</div>';
        document.body.appendChild(box);
        return window.html2canvas(box, { backgroundColor: '#ffffff', scale: 2, logging: false }).then(function (canvas) {
            box.remove();
            return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
        }, function (err) {
            box.remove();
            throw err;
        });
    });
}

/** Crea (id vacío) o cambia una leyenda escrita en la aplicación. Devuelve la fila como la lista. */
export function saveLegendText(url, id, name, html) {
    const fd = new FormData();
    if (id) fd.append('id', String(id));
    fd.append('name', name || '');
    fd.append('html', html || '');
    return fetch(url, { method: 'POST', body: fd, credentials: 'same-origin' })
        .then(function (r) { return r.json(); })
        .then(function (data) {
            if (!data || !data.ok) throw new Error((data && data.message) || 'No se pudo guardar el texto');
            return data.item;
        });
}

/** Ancho del texto pintado (px) y margen: el alto es el que ocupe. */
const TEXT_WIDTH_PX = 600;

/**
 * Leyenda de texto (HTML ya limpio en el servidor) como una imagen: { dataUrl, width, height }.
 * Fondo transparente para que en la hoja solo se vea el texto.
 */
export function renderHtmlText(html, libs) {
    return loadScript(libs.html2canvas).then(function () {
        if (!window.html2canvas) throw new Error('html2canvas no disponible');
        const box = document.createElement('div');
        box.style.cssText = 'position:fixed;left:-10000px;top:0;width:' + TEXT_WIDTH_PX + 'px;padding:8px 10px;background:transparent;color:#111;' +
            'font:13px/1.4 Arial,Helvetica,sans-serif;box-sizing:border-box;word-wrap:break-word';
        box.innerHTML = '<style>.d2-text p,.d2-text div{margin:0}.d2-text ul,.d2-text ol{margin:2px 0 2px 22px;padding:0}</style>' +
            '<div class="d2-text">' + (html || '') + '</div>';
        document.body.appendChild(box);
        return window.html2canvas(box, { backgroundColor: null, scale: 3, logging: false }).then(function (canvas) {
            box.remove();
            return { dataUrl: canvas.toDataURL('image/png'), width: canvas.width, height: canvas.height };
        }, function (err) {
            box.remove();
            throw err;
        });
    });
}