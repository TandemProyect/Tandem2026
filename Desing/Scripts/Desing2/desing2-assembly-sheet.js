/**
 * Plano general del montaje (US «Generar plano de montaje»): hojas A0–A4 apaisadas con las vistas a escala.
 * Todo en mm de papel con origen arriba a la izquierda. A la derecha, columna con leyenda de paneles y cajetín,
 * como el plano de referencia. Funciones puras: el editor (desing2-assembly-sheet-editor.js) las usa.
 */

export const SHEET_SIZES = {
    A0: { width: 1189, height: 841 },
    A1: { width: 841, height: 594 },
    A2: { width: 594, height: 420 },
    A3: { width: 420, height: 297 },
    A4: { width: 297, height: 210 },
};
export const SHEET_SCALES = [20, 25, 50, 75, 100, 125, 150, 200];

const PT_PER_MM = 72 / 25.4;
const GAP_MM = 12;
const CAPTION_MM = 7;
/** Sello: alto total en filas (r = alto de una fila de datos) y r respecto al ancho de la columna. */
const STAMP_ROWS = 16.2;
const STAMP_ROW_K = 0.07;
const STAMP_BLUE = '#1f3c88';
const STAMP_LINE = '#1f2933';

/** Zonas de la hoja: marco, dibujo (izquierda) y columna (leyenda arriba, cajetín abajo). */
export function sheetLayout(sizeKey) {
    const size = SHEET_SIZES[sizeKey] || SHEET_SIZES.A1;
    const margin = size.width >= 800 ? 10 : 7;
    const columnW = Math.round(Math.max(70, size.width * 0.15));
    const frame = { x: margin, y: margin, w: size.width - 2 * margin, h: size.height - 2 * margin };
    const column = { x: frame.x + frame.w - columnW, y: frame.y, w: columnW, h: frame.h };
    const inner = 6;
    const draw = { x: frame.x + inner, y: frame.y + inner, w: frame.w - columnW - 2 * inner, h: frame.h - 2 * inner };
    const blockH = Math.round(Math.min(frame.h * 0.62, columnW * STAMP_ROWS * STAMP_ROW_K));
    return {
        key: SHEET_SIZES[sizeKey] ? sizeKey : 'A1',
        width: size.width,
        height: size.height,
        frame: frame,
        draw: draw,
        column: column,
        legend: { x: column.x + 4, y: column.y + 4, w: column.w - 8, h: column.h - blockH - 8 },
        block: { x: column.x, y: column.y + column.h - blockH, w: column.w, h: blockH },
    };
}

/**
 * Tamaño en papel de una vista. Con escala: medida real / escala. La perspectiva no tiene escala: ocupa como mucho
 * el 40 % del ancho y el 45 % del alto de la zona de dibujo.
 */
export function itemPaperSize(item, scale, draw) {
    const w = Number(item.realWidthMm) || 0;
    const h = Number(item.realHeightMm) || 0;
    if (item.noScale) {
        const k = Math.min((draw.w * 0.4) / Math.max(w, 1), (draw.h * 0.45) / Math.max(h, 1));
        return { width: w * k, height: h * k };
    }
    const s = Number(scale) > 0 ? Number(scale) : 50;
    return { width: w / s, height: h / s };
}

/**
 * Coloca las vistas por filas dentro de la zona de dibujo, en el orden recibido. Las que no caben se apilan fuera,
 * a la derecha de la hoja, para que se puedan arrastrar. Devuelve [{ id, x, y, width, height, inside }] (x, y de la imagen).
 */
export function autoLayout(items, layout, scale) {
    const draw = layout.draw;
    const out = [];
    let x = draw.x;
    let y = draw.y;
    let rowH = 0;
    let outsideY = layout.frame.y;
    for (let i = 0; i < items.length; i++) {
        const size = itemPaperSize(items[i], scale, draw);
        const boxH = size.height + CAPTION_MM;
        if (x > draw.x && x + size.width > draw.x + draw.w) {
            x = draw.x;
            y += rowH + GAP_MM;
            rowH = 0;
        }
        const fits = size.width <= draw.w && y + boxH <= draw.y + draw.h;
        if (fits) {
            out.push({ id: items[i].id, x: x, y: y, width: size.width, height: size.height, inside: true });
            x += size.width + GAP_MM;
            rowH = Math.max(rowH, boxH);
        } else {
            out.push({ id: items[i].id, x: layout.width + GAP_MM, y: outsideY, width: size.width, height: size.height, inside: false });
            outsideY += boxH + GAP_MM;
        }
    }
    return out;
}

/** ¿La vista (imagen + rótulo) queda dentro de la zona de dibujo? */
export function placedInside(p, layout) {
    const d = layout.draw;
    return p.x >= d.x - 0.5 && p.y >= d.y - 0.5 && p.x + p.width <= d.x + d.w + 0.5 && p.y + p.height + CAPTION_MM <= d.y + d.h + 0.5;
}

/** Vista soltada en la hoja: centrada en el punto (mm de papel) donde se suelta. */
export function dropPosition(xMm, yMm, size) {
    return { x: xMm - size.width / 2, y: yMm - size.height / 2 };
}

/** Texto de escala del cajetín: la de todas las vistas con escala si es una sola; si hay varias, `various`; si ninguna, «-». */
export function sheetScaleText(items, various) {
    const set = new Set();
    (items || []).forEach(function (it) {
        if (it && !it.noScale && Number(it.scale) > 0) set.add(Number(it.scale));
    });
    if (!set.size) return '-';
    if (set.size > 1) return various || 'Varias';
    return '1/' + Array.from(set)[0];
}

/** Escala más detallada de la lista con la que caben todas las vistas; si ninguna, la mayor. */
export function fitScale(items, layout, scales) {
    const list = scales || SHEET_SCALES;
    for (let i = 0; i < list.length; i++) {
        const placed = autoLayout(items, layout, list[i]);
        if (placed.every(function (p) { return p.inside; })) return list[i];
    }
    return list[list.length - 1];
}

/** Clave de una pieza: la misma (pasante, esquina) sale en varias caras. */
export function pieceKey(el, fallback) {
    if (el && el.ArticleId != null) return 'a' + el.ArticleId;
    const x = Number(el && el.X);
    const y = Number(el && el.Y);
    const z = Number(el && el.Z);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
        return 'p' + String(el.Code || '') + '@' + Math.round(x) + ',' + Math.round(y) + ',' + Math.round(z);
    }
    return 'f' + fallback;
}

/** Leyenda: paneles y remates distintos (ancho × alto en cm) con su color y cuántos hay, sin repetir piezas. */
export function panelLegend(views) {
    const seen = new Set();
    const rows = new Map();
    (views || []).forEach(function (view, v) {
        const els = Array.isArray(view && view.Elements) ? view.Elements : [];
        for (let i = 0; i < els.length; i++) {
            const el = els[i] || {};
            if (!el.IsPanel && !el.IsFiller) continue;
            const key = pieceKey(el, v + '-' + i);
            if (seen.has(key)) continue;
            seen.add(key);
            const w = Math.round((Number(el.NominalWidthMm) || 0) / 10);
            const h = Math.round((Number(el.NominalHeightMm) || 0) / 10);
            const kind = el.IsPanel ? 'panel' : 'filler';
            const id = kind + '|' + w + '|' + h;
            const row = rows.get(id) || { kind: kind, widthCm: w, heightCm: h, color: '', count: 0 };
            row.count++;
            const c = String(el.Color || '').trim();
            if (!row.color && /^#?[0-9a-fA-F]{6}$/.test(c)) row.color = '#' + c.replace('#', '').toLowerCase();
            rows.set(id, row);
        }
    });
    return Array.from(rows.values()).sort(function (a, b) {
        if (a.kind !== b.kind) return a.kind === 'panel' ? -1 : 1;
        return b.heightCm - a.heightCm || b.widthCm - a.widthCm;
    });
}

/**
 * Sello (cajetín) en la parte baja de la columna, de arriba abajo:
 *  4 revisiones (fijo) · 3 cliente, obra, sector, sistema, fecha, escala (A–F) · nº oferta, plano, revisión (G–I) ·
 *  2 logo propio del sello sobre su color · 1 pie propio del sello (HTML con estilos, ver stampHtmlLines).
 * Devuelve primitivas en mm de papel: { t:'rect', x,y,w,h, fill } · { t:'line', x1,y1,x2,y2, width } ·
 * { t:'text', x,y,w, size, text, runs?, bold, italic, color, align } (y = arriba del texto; runs = tramos con estilo) ·
 * { t:'image', x,y,w,h }.
 * data: { client, jobside, sector, system, date, scale, offerNumber, planNumber, revision, addressHtml | addressLines, logoBack,
 * logo: { w, h } (px de la imagen; sin logo no hay primitiva image) }.
 */
export function stampDrawing(block, data, texts) {
    const d = data || {};
    const t = texts || {};
    const W = block.w;
    const r = block.h / STAMP_ROWS;
    const x0 = block.x;
    const out = [];
    let y = block.y;
    function hline(yy, width) { out.push({ t: 'line', x1: x0, y1: yy, x2: x0 + W, y2: yy, width: width || 0.25 }); }
    function vline(xx, ya, yb) { out.push({ t: 'line', x1: xx, y1: ya, x2: xx, y2: yb, width: 0.25 }); }
    function text(value, x, top, h, w, size, opt) {
        const o = opt || {};
        out.push({
            t: 'text', x: x, y: top + (h - size * 1.2) / 2, w: w, size: size, text: String(value == null ? '' : value),
            bold: !!o.bold, italic: !!o.italic, color: o.color || STAMP_LINE, align: o.align || 'left',
        });
    }

    // Apartado 4: revisiones (fijo).
    const revH = r * 0.8;
    const revCols = [0, 0.1, 0.6, 0.8, 1];
    for (let i = 0; i < 4; i++) {
        hline(y + revH * i);
        for (let c = 1; c < revCols.length - 1; c++) vline(x0 + W * revCols[c], y + revH * i, y + revH * (i + 1));
    }
    const revSize = revH * 0.42;
    text('0', x0, y + revH * 2, revH, W * 0.1, revSize, { align: 'center' });
    text(t.stampConstruction || 'CONSTRUCCIÓN', x0 + W * 0.12, y + revH * 2, revH, W * 0.48, revSize);
    text(t.stampNumber || 'Nº', x0, y + revH * 3, revH, W * 0.1, revSize, { align: 'center' });
    text(t.stampRevision || 'REVISIÓN', x0 + W * 0.12, y + revH * 3, revH, W * 0.48, revSize);
    y += revH * 4;
    hline(y, 0.5);

    // Apartado 3: A–F.
    const rows = [
        [t.stampClient || 'CLIENTE:', d.client],
        [t.stampJobside || 'OBRA:', d.jobside],
        [t.stampSector || 'SECTOR:', d.sector],
        [t.stampSystem || 'SISTEMA:', d.system],
        [t.stampDate || 'FECHA:', d.date],
        [t.stampScale || 'ESCALA:', d.scale],
    ];
    const size = r * 0.4;
    for (let i = 0; i < rows.length; i++) {
        text(rows[i][0], x0 + W * 0.04, y, r, W * 0.3, size, { bold: true, color: STAMP_BLUE });
        text(rows[i][1] || '-', x0 + W * 0.34, y, r, W * 0.64, size);
        y += r;
        hline(y);
    }

    // G–I: nº oferta, plano, revisión.
    const headH = r * 0.7;
    const valH = r * 1.1;
    const heads = [t.stampOffer || 'Nº OFERTA', t.stampPlan || 'PLANO Nº', t.stampRev || 'REV. Nº'];
    const vals = [d.offerNumber, d.planNumber, d.revision];
    for (let c = 0; c < 3; c++) {
        const cx = x0 + (W / 3) * c;
        if (c > 0) vline(cx, y, y + headH + valH);
        text(heads[c], cx, y, headH, W / 3, headH * 0.42, { bold: true, color: STAMP_BLUE, align: 'center' });
        text(vals[c] || '-', cx, y + headH, valH, W / 3, valH * 0.42, { bold: true, align: 'center' });
    }
    hline(y + headH);
    y += headH + valH;
    hline(y, 0.5);

    // Apartado 2: logo sobre el color de la empresa.
    const logoH = r * 2.6;
    if (/^#?[0-9a-fA-F]{6}$/.test(String(d.logoBack || ''))) {
        out.push({ t: 'rect', x: x0, y: y, w: W, h: logoH, fill: '#' + String(d.logoBack).replace('#', '') });
    }
    const lw = Number(d.logo && d.logo.w);
    const lh = Number(d.logo && d.logo.h);
    if (lw > 0 && lh > 0) {
        const pad = r * 0.3;
        const k = Math.min((W - 2 * pad) / lw, (logoH - 2 * pad) / lh);
        out.push({ t: 'image', x: x0 + (W - lw * k) / 2, y: y + (logoH - lh * k) / 2, w: lw * k, h: lh * k });
    }
    y += logoH;
    hline(y, 0.5);

    // Apartado 1: pie propio del sello (líneas con negrita / cursiva / subrayado y alineación).
    const lines = (Array.isArray(d.addressLines) ? d.addressLines : stampHtmlLines(d.addressHtml || ''))
        .filter(function (l) { return l && l.runs && l.runs.some(function (r) { return r.text.trim(); }); })
        .slice(0, STAMP_FOOTER_MAX_LINES);
    const footH = block.y + block.h - y;
    const lineH = Math.min(r * 0.55, footH / Math.max(lines.length, 1));
    let fy = y + (footH - lineH * lines.length) / 2;
    for (let i = 0; i < lines.length; i++) {
        const size = lineH * 0.72;
        out.push({
            t: 'text', x: x0 + W * 0.04, y: fy + (lineH - size * 1.2) / 2, w: W * 0.92, size: size,
            text: lines[i].runs.map(function (run) { return run.text; }).join(''), runs: lines[i].runs,
            bold: false, italic: false, color: STAMP_BLUE, align: lines[i].align || 'left',
        });
        fy += lineH;
    }
    return out;
}

const STAMP_FOOTER_MAX_LINES = 6;

function decodeEntities(s) {
    return s.replace(/&(nbsp|amp|lt|gt|quot|#39|#(\d+));/g, function (m, name, code) {
        if (code) return String.fromCharCode(Number(code));
        return { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[name];
    });
}

/**
 * HTML del pie del sello (editor de Empresa: b/strong, i/em, u, br, div/p con text-align) → líneas
 * [{ align, runs: [{ text, bold, italic, underline }] }]. Sin DOM: también corre en Node (tests).
 */
export function stampHtmlLines(html) {
    const lines = [];
    let line = { align: 'left', runs: [] };
    const style = { b: 0, i: 0, u: 0 };
    const aligns = [];
    function curAlign() { return aligns.length ? aligns[aligns.length - 1] : 'left'; }
    function breakLine() {
        lines.push(line);
        line = { align: curAlign(), runs: [] };
    }
    const re = /<(\/?)([a-zA-Z0-9]+)([^>]*)>|([^<]+)/g;
    let m;
    while ((m = re.exec(String(html || ''))) !== null) {
        if (m[4] != null) {
            const text = decodeEntities(m[4].replace(/[\r\n\t]+/g, ' '));
            if (text) line.runs.push({ text: text, bold: style.b > 0, italic: style.i > 0, underline: style.u > 0 });
            continue;
        }
        const close = m[1] === '/';
        const tag = m[2].toLowerCase();
        const name = tag === 'strong' ? 'b' : (tag === 'em' ? 'i' : tag);
        if (name === 'b' || name === 'i' || name === 'u') {
            style[name] = Math.max(0, style[name] + (close ? -1 : 1));
        } else if (name === 'br') {
            breakLine();
        } else if (name === 'div' || name === 'p') {
            if (close) {
                // El salto lo pone la etiqueta que se cierra; una línea vacía previa no se duplica.
                if (line.runs.length) breakLine();
                aligns.pop();
                line.align = curAlign();
            } else {
                if (line.runs.length) breakLine();
                const a = /text-align\s*:\s*(left|center|right)/i.exec(m[3]);
                aligns.push(a ? a[1].toLowerCase() : curAlign());
                line.align = curAlign();
            }
        }
    }
    if (line.runs.length) lines.push(line);
    return lines;
}

/** Texto pdfmake de una primitiva: con tramos (negrita / cursiva / subrayado) si los tiene. */
function pdfRuns(p) {
    if (!Array.isArray(p.runs)) return p.text;
    return p.runs.map(function (r) {
        const o = { text: r.text, bold: !!r.bold, italics: !!r.italic };
        if (r.underline) o.decoration = 'underline';
        return o;
    });
}

function pt(mm) {
    return mm * PT_PER_MM;
}

/**
 * Documento pdfmake de la hoja a tamaño real. model: { layout, scale (por defecto), items: [{ title, dataUrl, x, y, width, height, noScale, scale }],
 * legend, texts, context, designId, date, logoDataUrl }. Solo entran las vistas dentro de la zona de dibujo.
 */
export function sheetPdfDefinition(model) {
    const L = model.layout;
    const t = model.texts || {};
    const fs = Math.max(7, Math.min(12, L.width / 95));
    const content = [];
    content.push({
        absolutePosition: { x: 0, y: 0 },
        canvas: [
            { type: 'rect', x: pt(L.frame.x), y: pt(L.frame.y), w: pt(L.frame.w), h: pt(L.frame.h), lineWidth: 1.2, lineColor: '#1f2933' },
            { type: 'line', x1: pt(L.column.x), y1: pt(L.column.y), x2: pt(L.column.x), y2: pt(L.column.y + L.column.h), lineWidth: 0.8, lineColor: '#1f2933' },
            { type: 'line', x1: pt(L.block.x), y1: pt(L.block.y), x2: pt(L.block.x + L.block.w), y2: pt(L.block.y), lineWidth: 0.8, lineColor: '#1f2933' },
        ],
    });
    const items = model.items || [];
    for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (!it.dataUrl || !placedInside(it, L)) continue;
        content.push({ absolutePosition: { x: pt(it.x), y: pt(it.y) }, image: it.dataUrl, width: pt(it.width), height: pt(it.height) });
        content.push({
            absolutePosition: { x: pt(it.x), y: pt(it.y + it.height + 1.5) },
            text: [{ text: (t.view || 'VISTA') + ': ', bold: true }, String(it.title || '') + (it.noScale ? '' : '  ·  1/' + (Number(it.scale) > 0 ? it.scale : model.scale))],
            fontSize: fs,
        });
    }
    const legend = model.legend || [];
    if (legend.length) {
        const swW = Math.min(14, L.legend.w * 0.2);
        const body = [[{ text: t.legend || 'Leyenda de paneles', bold: true, colSpan: 3, fontSize: fs }, {}, {}]];
        for (let i = 0; i < legend.length; i++) {
            const r = legend[i];
            body.push([
                { canvas: [{ type: 'rect', x: 0, y: 1, w: pt(swW), h: pt(4), color: r.color || '#efb608', lineColor: '#1f2933' }] },
                { text: (r.kind === 'panel' ? (t.panel || 'Panel') : (t.filler || 'Remate')) + ' (' + r.widthCm + 'x' + r.heightCm + ')', fontSize: fs * 0.9 },
                { text: String(r.count), fontSize: fs * 0.9, alignment: 'right', bold: true },
            ]);
        }
        content.push({
            absolutePosition: { x: pt(L.legend.x), y: pt(L.legend.y) },
            table: { widths: [pt(swW) + 2, pt(L.legend.w - swW - 16) - 30, 24], body: body },
            layout: 'noBorders',
        });
    }
    const stampData = Object.assign({}, model.stamp || {});
    if (!stampData.date) stampData.date = String(model.date || '');
    stampData.scale = sheetScaleText(items.filter(function (it) { return it.dataUrl && placedInside(it, L); }), t.various);
    if (!model.logoDataUrl) stampData.logo = null;
    const prims = stampDrawing(L.block, stampData, t);
    const strokes = [];
    for (let i = 0; i < prims.length; i++) {
        const p = prims[i];
        if (p.t === 'rect') strokes.unshift({ type: 'rect', x: pt(p.x), y: pt(p.y), w: pt(p.w), h: pt(p.h), color: p.fill, lineWidth: 0 });
        else if (p.t === 'line') strokes.push({ type: 'line', x1: pt(p.x1), y1: pt(p.y1), x2: pt(p.x2), y2: pt(p.y2), lineWidth: p.width * 2, lineColor: STAMP_LINE });
    }
    content.push({ absolutePosition: { x: 0, y: 0 }, canvas: strokes });
    for (let i = 0; i < prims.length; i++) {
        const p = prims[i];
        if (p.t === 'image' && model.logoDataUrl) {
            content.push({ absolutePosition: { x: pt(p.x), y: pt(p.y) }, image: model.logoDataUrl, width: pt(p.w), height: pt(p.h) });
        } else if (p.t === 'text') {
            content.push({
                absolutePosition: { x: pt(p.x), y: pt(p.y) },
                columns: [{ width: pt(p.w), text: pdfRuns(p), fontSize: pt(p.size), bold: p.bold, italics: p.italic, color: p.color, alignment: p.align, noWrap: true }],
            });
        }
    }
    return {
        pageSize: { width: pt(L.width), height: pt(L.height) },
        pageMargins: [0, 0, 0, 0],
        info: { title: (t.title || 'Plano de montaje') + ' ' + (model.designId || '') },
        content: content,
    };
}

/**
 * Planos (páginas) de la hoja de un diseño: [{ paper, placed }] y la página actual. Las hojas guardadas antes de
 * tener páginas (store.placed / store.paper sueltos) pasan a ser la página 1. Nunca devuelve una lista vacía.
 */
export function normalizePages(store) {
    const s = store || {};
    let pages = Array.isArray(s.pages) ? s.pages.filter(function (p) { return p && typeof p === 'object'; }) : [];
    pages = pages.map(function (p) {
        return { paper: SHEET_SIZES[p.paper] ? p.paper : 'A1', placed: p.placed && typeof p.placed === 'object' ? p.placed : {} };
    });
    if (!pages.length) {
        pages.push({ paper: SHEET_SIZES[s.paper] ? s.paper : 'A1', placed: s.placed && typeof s.placed === 'object' ? s.placed : {} });
    }
    const n = Math.floor(Number(s.page));
    return { pages: pages, page: n >= 0 && n < pages.length ? n : 0 };
}

/** Página nueva vacía al final, con el formato dado. Devuelve su índice. */
export function addPage(pages, paper) {
    pages.push({ paper: SHEET_SIZES[paper] ? paper : 'A1', placed: {} });
    return pages.length - 1;
}

/** Quita la página `index` (si hay más de una) y devuelve la página que queda activa. */
export function removePage(pages, index) {
    if (pages.length <= 1 || index < 0 || index >= pages.length) return Math.max(0, Math.min(index, pages.length - 1));
    pages.splice(index, 1);
    return Math.min(index, pages.length - 1);
}

/** Números (desde 1) de las páginas, salvo `except`, donde ya está colocada la vista `id`. */
export function pagesWithItem(pages, id, except) {
    const out = [];
    for (let i = 0; i < pages.length; i++) {
        if (i !== except && pages[i].placed && pages[i].placed[id]) out.push(i + 1);
    }
    return out;
}

/**
 * Huella del diseño para el plano de montaje: caras (extremos, largo, alto) y piezas (código y posición a 1 mm).
 * Si cambia, las vistas, capturas y hojas guardadas ya no valen. El orden de piezas dentro de una cara no cuenta.
 */
export function designSignature(views) {
    const r = function (v) { return Math.round(Number(v) || 0); };
    const parts = (views || []).map(function (v) {
        const els = (Array.isArray(v.Elements) ? v.Elements : []).map(function (e) {
            return String(e.Code || '') + '@' + r(e.X) + ',' + r(e.Y) + ',' + r(e.Z);
        }).sort();
        return [v.FaceId, r(v.P1X), r(v.P1Z), r(v.P2X), r(v.P2Z), r(v.LengthMm), r(v.HeightMm)].join(',') + ':' + els.join(';');
    }).sort();
    const text = parts.join('|');
    let h1 = 5381;
    let h2 = 52711;
    for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        h1 = ((h1 * 33) ^ c) >>> 0;
        h2 = ((h2 * 31) + c) >>> 0;
    }
    return parts.length + '-' + h1.toString(36) + h2.toString(36);
}