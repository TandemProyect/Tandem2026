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

/** Zonas de la hoja: marco, dibujo (izquierda) y columna (leyenda arriba, cajetín abajo). */
export function sheetLayout(sizeKey) {
    const size = SHEET_SIZES[sizeKey] || SHEET_SIZES.A1;
    const margin = size.width >= 800 ? 10 : 7;
    const columnW = Math.round(Math.max(70, size.width * 0.15));
    const frame = { x: margin, y: margin, w: size.width - 2 * margin, h: size.height - 2 * margin };
    const column = { x: frame.x + frame.w - columnW, y: frame.y, w: columnW, h: frame.h };
    const inner = 6;
    const draw = { x: frame.x + inner, y: frame.y + inner, w: frame.w - columnW - 2 * inner, h: frame.h - 2 * inner };
    const blockH = Math.round(Math.min(frame.h * 0.32, 60 + columnW * 0.4));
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
    const B = L.block;
    const rows = [
        [t.design || 'Diseño', String(model.designId || '')],
        [t.date || 'Fecha', String(model.date || '')],
        [t.scale || 'Escala', sheetScaleText(items.filter(function (it) { return it.dataUrl && placedInside(it, L); }), t.various)],
        [t.paper || 'Papel', L.key],
    ];
    const blockStack = [];
    if (model.logoDataUrl) blockStack.push({ image: model.logoDataUrl, fit: [pt(B.w - 8), pt(B.h * 0.22)], margin: [0, 0, 0, 4] });
    blockStack.push({ text: t.title || 'PLANO DE MONTAJE', bold: true, fontSize: fs * 1.4 });
    if (model.context) blockStack.push({ text: String(model.context), fontSize: fs * 0.85, margin: [0, 2, 0, 4] });
    blockStack.push({
        table: { widths: [pt(B.w * 0.32), pt(B.w * 0.68 - 8) - 12], body: rows.map(function (r) { return [{ text: r[0], color: '#52606d', fontSize: fs * 0.9 }, { text: r[1], fontSize: fs * 0.9 }]; }) },
        layout: 'lightHorizontalLines',
    });
    content.push({ absolutePosition: { x: pt(B.x + 4), y: pt(B.y + 4) }, stack: blockStack, width: pt(B.w - 8) });
    return {
        pageSize: { width: pt(L.width), height: pt(L.height) },
        pageMargins: [0, 0, 0, 0],
        info: { title: (t.title || 'Plano de montaje') + ' ' + (model.designId || '') },
        content: content,
    };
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