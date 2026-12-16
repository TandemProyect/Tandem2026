/**
 * «Generar PDF» del plano de montaje (US «Generar plano de montaje»).
 * Izquierda: la hoja (A0–A4, por defecto A1) con su formato debajo. Derecha: todas las vistas en miniatura,
 * con desplazamiento y la escala por defecto debajo. Cada vista colocada tiene su escala (selector debajo de ella). Las vistas se arrastran a la hoja; ahí se mueven o se quitan.
 * El PDF sale a tamaño real. Lo colocado se guarda en el navegador por diseño.
 */
import { SHEET_SIZES, SHEET_SCALES, sheetLayout, itemPaperSize, placedInside, dropPosition, sheetScaleText, panelLegend, sheetPdfDefinition, stampDrawing, normalizePages, addPage, removePage, pagesWithItem } from './desing2-assembly-sheet.js?v=20261205c';
import { renderView, loadPdfMake, viewPdfDefinition } from './desing2-assembly-view-pdf.js?v=20261207a';
import { viewVectors, sheetDrawing, toDxf } from './desing2-assembly-dxf.js?v=20261207b';
import { capturePdfDefinition } from './desing2-assembly-captures.js?v=20261202b';
import { listAttachments, uploadAttachment, deleteAttachment, renderPdfPages, renderDocx, renderHtmlText, saveLegendText, attachmentItemId, attachmentItemTitle } from './desing2-assembly-attachments.js?v=20261205a';

const STORE_PREFIX = 'desing2-assembly-sheet:';
const CAPTION_MM = 7;
const DRAG_TYPE = 'text/plain';
const COUNT_ITEM_ID = 'counts-main';
let styleAdded = false;

function addStyle() {
    if (styleAdded) return;
    styleAdded = true;
    const css = document.createElement('style');
    css.textContent =
        '.d2-sheet{position:fixed;z-index:2050;display:flex;flex-direction:column;background:#fff;border:1px solid #9aa5b1;border-radius:.6rem;box-shadow:0 12px 40px rgba(15,23,42,.35);overflow:hidden;resize:both;min-width:480px;min-height:320px}' +
        '.d2-sheet__bar{cursor:move}.d2-sheet__bar button,.d2-sheet__bar select{cursor:pointer}' +
        '.d2-sheet__bar{display:flex;align-items:center;gap:.6rem;padding:.5rem .8rem;background:#fff;border-bottom:1px solid #d5dbe3;font-size:.85rem}' +
        '.d2-sheet__status{margin-left:auto;color:#52606d}.d2-sheet__status.is-warn{color:#b42318;font-weight:600}' +
        '.d2-sheet__body{flex:1;display:flex;gap:1rem;min-height:0;padding:1rem;background:#eef1f4}' +
        '.d2-sheet__left{flex:1;display:flex;flex-direction:column;min-width:0;position:relative}' +
        '.d2-sheet__newpage{position:absolute;top:.5rem;right:.75rem;z-index:6}.d2-sheet__pager{margin-left:auto;display:flex;align-items:center;gap:.3rem}' +
        '.d2-sheet__pagelabel{background:#3b82f6;color:#fff;font-weight:600;padding:.2rem .9rem;border-radius:.25rem;white-space:nowrap}.d2-sheet__elsewhere{color:#2563eb;font-size:.72rem;font-weight:600}' +
        '.d2-sheet__main{flex:1;overflow:hidden;min-height:0;position:relative;cursor:grab;touch-action:none}.d2-sheet__main.is-pan{cursor:grabbing}' +
        '.d2-sheet__foot{display:flex;align-items:center;gap:.4rem;padding-top:.5rem;font-size:.8rem}' +
        '.d2-sheet__foot select{font-size:.8rem;padding:.1rem .3rem;border:1px solid #9aa5b1;border-radius:.25rem;background:#fff}' +
        '.d2-sheet__right{width:17rem;display:flex;flex-direction:column;min-height:0}' +
        '.d2-sheet__tabs{display:flex;gap:2px;border-bottom:1px solid #1f2933;margin-bottom:-1px}' +
        '.d2-sheet__tab{flex:1;border:1px solid #9aa5b1;border-bottom:none;border-radius:.35rem .35rem 0 0;background:#eef1f4;font-size:.72rem;padding:.25rem .1rem;cursor:pointer;color:#334155;white-space:nowrap}' +
        '.d2-sheet__tab.is-on{background:#fff;border-color:#1f2933;font-weight:700;color:#0f172a}' +
        '.d2-sheet__tabtools{display:flex;gap:.4rem;align-items:center;padding:.4rem .5rem;background:#fff;border-left:1px solid #1f2933;border-right:1px solid #1f2933}' +
        '.d2-sheet__tabtools[hidden]{display:none}.d2-sheet__tabmsg{font-size:.75rem;color:#52606d}' +
        '.d2-sheet__del{position:absolute;left:.3rem;top:.3rem;font-size:.75rem;line-height:1;padding:.15rem .3rem;border:1px solid #d92d20;border-radius:.25rem;background:#fff;color:#d92d20;cursor:pointer}' +
        '.d2-sheet__list{flex:1;overflow-y:auto;min-height:0;background:#fff;border:1px solid #1f2933;padding:.5rem;display:flex;flex-direction:column;gap:.5rem}' +
        '.d2-sheet__thumb{border:1px solid #1f2933;background:#fff;padding:.3rem;cursor:grab;font-size:.75rem}' +
        '.d2-sheet__thumb img{display:block;width:100%;max-height:9rem;object-fit:contain;pointer-events:none}' +
        '.d2-sheet__thumb small{color:#52606d}.d2-sheet__thumb.is-placed{opacity:.55}' +
        '.d2-sheet__busy{color:#52606d;font-size:.8rem;padding:.3rem}' +
        '.d2-sheet__stamp{position:absolute;pointer-events:none;font-family:Roboto,Arial,sans-serif}.d2-sheet__sector{width:14rem;display:inline-block}' +
        '.d2-sheet__tabload{order:-1;display:flex;align-items:center;gap:.6rem;padding:.6rem;color:#1f2933;font-size:.85rem;font-weight:600}' +
        '.d2-sheet__tabload .d2-sheet__spin{width:1.6rem;height:1.6rem;border-width:.22rem;flex:0 0 auto}' +
        '.d2-sheet__stage{position:absolute;left:0;top:0;transform-origin:0 0}' +
        '.d2-sheet__paper{position:absolute;left:0;top:0;background:#fff;box-shadow:0 4px 18px rgba(0,0,0,.25)}' +
        '.d2-sheet__stage.is-over .d2-sheet__paper{box-shadow:0 0 0 3px #f59e0b}' +
        '.d2-sheet__zone{position:absolute;border:1px solid #1f2933;pointer-events:none}.d2-sheet__stampzone{pointer-events:auto;cursor:pointer;z-index:2}' +
        '.d2-sheet__stamppanel{position:absolute;right:.75rem;bottom:3.2rem;z-index:8;width:22rem;background:#fff;border:1px solid #cbd2d9;border-radius:.4rem;box-shadow:0 .5rem 1.5rem rgba(0,0,0,.18);padding:.75rem;font-size:.8rem}' +
        '.d2-sheet__stamptitle{font-weight:700;margin-bottom:.5rem}.d2-sheet__stamprow{display:grid;grid-template-columns:7.5rem 1fr;align-items:center;gap:.4rem;margin-bottom:.35rem}' +
        '.d2-sheet__stampactions{display:flex;gap:.4rem;justify-content:flex-end;flex-wrap:wrap;margin-top:.5rem}' +
        '.d2-sheet__textpanel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;width:min(40rem,92%);background:#fff;border:1px solid #cbd2d9;border-radius:.4rem;box-shadow:0 .75rem 2rem rgba(0,0,0,.25);padding:.9rem;font-size:.85rem}' +
        '.d2-sheet__textsurface{min-height:12rem;max-height:50vh;overflow:auto;font:13px/1.4 Arial,Helvetica,sans-serif;color:#111}.d2-sheet__textsurface ul,.d2-sheet__textsurface ol{margin:2px 0 2px 22px;padding:0}' +
        '.d2-sheet__textsize{width:auto;margin-left:.3rem}.d2-sheet__edit{position:absolute;left:2.1rem;top:.3rem;font-size:.75rem;line-height:1;padding:.15rem .3rem;border:1px solid #d92d20;border-radius:.25rem;background:#fff;color:#d92d20;cursor:pointer;border-color:#2563eb;color:#2563eb}' +
        '.d2-sheet__block{position:absolute;padding:.3rem;overflow:hidden;color:#1f2933;pointer-events:none}' +
        '.d2-sheet__item{position:absolute;cursor:move;user-select:none;outline:1px dashed transparent}' +
        '.d2-sheet__item:hover,.d2-sheet__item.is-drag{outline-color:#f59e0b}.d2-sheet__item.is-out{outline:2px solid #d92d20}' +
        '.d2-sheet__item img{display:block;width:100%;pointer-events:none}.d2-sheet__cap{white-space:nowrap;color:#1f2933;cursor:text}' +
        '.d2-sheet__cap input{font:inherit;width:100%;min-width:8em;padding:0 .2em;border:1px solid #2563eb}' +
        '.d2-sheet__rs{position:absolute;right:-8px;width:16px;height:16px;background:#2563eb;border:2px solid #fff;border-radius:3px;box-shadow:0 0 0 1px #2563eb;cursor:nwse-resize;display:block;z-index:2}' +
        '.d2-sheet__item.is-noscale{outline:1px dashed #93c5fd}' +
        '.d2-sheet__stage.is-clean .d2-sheet__opts,.d2-sheet__stage.is-clean .d2-sheet__x,.d2-sheet__stage.is-clean .d2-sheet__rs{display:none!important}' +
        '.d2-sheet__stage.is-clean .d2-sheet__item,.d2-sheet__stage.is-clean .d2-sheet__item:hover,.d2-sheet__stage.is-clean .d2-sheet__item.is-sel,.d2-sheet__stage.is-clean .d2-sheet__item.is-noscale,.d2-sheet__stage.is-clean .d2-sheet__item.is-out{outline:none!important}' +
        '.d2-sheet__opts{display:flex;gap:4px;margin-top:2px}.d2-sheet__scale{display:block;font-size:11px;padding:0 .2rem;border:1px solid #9aa5b1;border-radius:.2rem;background:#fff;cursor:pointer}' +
        '.d2-sheet__x{position:absolute;left:2px;top:2px;width:1.3rem;height:1.3rem;border-radius:50%;border:1px solid #d92d20;background:#fff;color:#d92d20;font-size:.8rem;line-height:1;display:none;cursor:pointer;padding:0}' +
        '.d2-sheet__item:hover .d2-sheet__x,.d2-sheet__item.is-sel .d2-sheet__x{display:block}.d2-sheet__item.is-sel{outline:2px solid #2563eb}' +
        '.d2-sheet__thumb{position:relative}.d2-sheet__unplace{position:absolute;right:.3rem;top:.3rem;font-size:.7rem;padding:0 .35rem;border:1px solid #d92d20;border-radius:.25rem;background:#fff;color:#d92d20;cursor:pointer}' +
        '.d2-sheet__loader{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.7rem;background:rgba(255,255,255,.78);color:#1f2933;font-size:.95rem;font-weight:600}' +
        '.d2-sheet__loader[hidden]{display:none}.d2-sheet__body{position:relative}' +
        '.d2-sheet__spin{width:2.6rem;height:2.6rem;border:.3rem solid #d5dbe3;border-top-color:#f59e0b;border-radius:50%;animation:d2-sheet-spin .8s linear infinite}' +
        '@keyframes d2-sheet-spin{to{transform:rotate(360deg)}}';
    document.head.appendChild(css);
}

function readStore(designId) {
    try {
        return JSON.parse(window.localStorage.getItem(STORE_PREFIX + designId) || '{}') || {};
    } catch (_e) {
        return {};
    }
}

function writeStore(designId, data) {
    try {
        window.localStorage.setItem(STORE_PREFIX + designId, JSON.stringify(data));
    } catch (_e) { /* sin espacio: no se guarda */ }
}

/** Borra la hoja guardada del diseño: queda un solo plano vacío con el formato del primero; conserva la escala. */
export function clearSheet(designId) {
    const store = readStore(designId);
    const first = normalizePages(store).pages[0];
    store.pages = [{ paper: first.paper, placed: {} }];
    store.page = 0;
    store.placed = {};
    store.paper = first.paper;
    writeStore(designId, store);
}

function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
}

function fmt(template, values) {
    return String(template || '').replace(/\{(\d+)\}/g, function (all, i) {
        const v = values[Number(i)];
        return v == null ? all : String(v);
    });
}

function escHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
}

function todayText() {
    const d = new Date();
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
}

function toFinite(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

function fmtNum(value) {
    const n = toFinite(value);
    return n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function clampText(ctx, text, maxPx) {
    const value = String(text == null ? '' : text);
    if (!value) return '';
    if (ctx.measureText(value).width <= maxPx) return value;
    const dots = '…';
    let out = value;
    while (out.length > 1 && ctx.measureText(out + dots).width > maxPx) {
        out = out.slice(0, -1);
    }
    return out + dots;
}

/**
 * Recuento para arrastrar a la hoja (pestaña Recuentos): tabla de código, nombre, cantidades, peso y m2 con totales.
 * Devuelve una imagen PNG en mm de papel para que entre en el ancho del sello.
 */
function renderCountTableImage(rows, widthMm, texts) {
    const list = (Array.isArray(rows) ? rows : [])
        .map(function (row) {
            const qty = Math.max(0, Math.round(toFinite(row && row.qty)));
            const unitWeight = toFinite(row && row.unitWeight);
            const unitM2 = toFinite(row && row.unitMts2);
            return {
                code: String((row && row.code) || '').trim(),
                name: String((row && row.name) || '').trim(),
                qty: qty,
                unitWeight: unitWeight,
                totalWeight: toFinite(row && row.totalWeight) || unitWeight * qty,
                unitM2: unitM2,
                totalM2: toFinite(row && row.totalMts2) || unitM2 * qty,
            };
        })
        .filter(function (row) { return row.code || row.name || row.qty > 0; });
    if (!list.length) return null;

    const pxPerMm = 6;
    const wMm = Math.max(70, widthMm || 110);
    const headH = 4.8;
    const rowH = 3.9;
    const cardGapY = 1.4;
    const cardH = 6.4;
    const padX = 1.2;
    const padY = 1.2;
    const bodyH = list.length * rowH;
    const tableH = headH + bodyH;
    const hMm = padY + tableH + cardGapY + cardH + padY;
    const wPx = Math.max(1, Math.round(wMm * pxPerMm));
    const hPx = Math.max(1, Math.round(hMm * pxPerMm));
    const canvas = document.createElement('canvas');
    canvas.width = wPx;
    canvas.height = hPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const x0 = padX;
    const y0 = padY;
    const gridW = wMm - padX * 2;
    const tableY2 = y0 + tableH;
    const cols = [0.18, 0.24, 0.1, 0.13, 0.14, 0.09, 0.12];
    const labels = [
        texts.countCode || 'Código',
        texts.countName || 'Nombre',
        texts.countQty || 'Cantidad',
        texts.countUnitWeight || 'Peso uds',
        texts.countTotalWeight || 'Peso total',
        texts.countUnitM2 || 'M2',
        texts.countTotalM2 || 'M2 total',
    ];
    const rightCols = new Set([2, 3, 4, 5, 6]);

    const xCols = [x0];
    for (let i = 0; i < cols.length; i++) xCols.push(xCols[i] + (gridW * cols[i]));

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, wPx, hPx);
    ctx.fillStyle = '#3f6fba';
    ctx.fillRect(Math.round(x0 * pxPerMm), Math.round(y0 * pxPerMm), Math.round(gridW * pxPerMm), Math.round(headH * pxPerMm));

    for (let i = 0; i < list.length; i++) {
        const rowTop = y0 + headH + rowH * i;
        ctx.fillStyle = i % 2 ? '#f3f5fa' : '#ffffff';
        ctx.fillRect(Math.round(x0 * pxPerMm), Math.round(rowTop * pxPerMm), Math.round(gridW * pxPerMm), Math.round(rowH * pxPerMm));
    }

    ctx.strokeStyle = '#d7deea';
    ctx.lineWidth = Math.max(1, Math.round(0.15 * pxPerMm));
    ctx.strokeRect(Math.round(x0 * pxPerMm), Math.round(y0 * pxPerMm), Math.round(gridW * pxPerMm), Math.round(tableH * pxPerMm));
    for (let r = 1; r < list.length + 1; r++) {
        const yy = y0 + headH + rowH * r;
        ctx.beginPath();
        ctx.moveTo(Math.round(x0 * pxPerMm), Math.round(yy * pxPerMm) + 0.5);
        ctx.lineTo(Math.round((x0 + gridW) * pxPerMm), Math.round(yy * pxPerMm) + 0.5);
        ctx.stroke();
    }
    for (let c = 1; c < xCols.length - 1; c++) {
        ctx.beginPath();
        ctx.moveTo(Math.round(xCols[c] * pxPerMm) + 0.5, Math.round(y0 * pxPerMm));
        ctx.lineTo(Math.round(xCols[c] * pxPerMm) + 0.5, Math.round(tableY2 * pxPerMm));
        ctx.stroke();
    }

    ctx.textBaseline = 'middle';
    function drawCell(text, col, cy, right, color, font) {
        ctx.font = font;
        ctx.fillStyle = color;
        const left = xCols[col] + 0.65;
        const end = xCols[col + 1] - 0.65;
        const maxPx = Math.max(0, (end - left) * pxPerMm);
        const txt = clampText(ctx, text, maxPx);
        if (right) {
            const m = ctx.measureText(txt);
            ctx.fillText(txt, Math.round(end * pxPerMm - m.width), Math.round(cy * pxPerMm));
        } else {
            ctx.fillText(txt, Math.round(left * pxPerMm), Math.round(cy * pxPerMm));
        }
    }

    const headFont = '700 ' + Math.round(1.72 * pxPerMm) + 'px Arial, sans-serif';
    for (let c = 0; c < labels.length; c++) {
        drawCell(String(labels[c] || '').toUpperCase(), c, y0 + headH * 0.5, rightCols.has(c), '#ffffff', headFont);
    }

    const rowFont = '400 ' + Math.round(1.84 * pxPerMm) + 'px Arial, sans-serif';
    const rowCodeFont = '600 ' + Math.round(1.84 * pxPerMm) + 'px Arial, sans-serif';
    let sumQty = 0;
    let sumWeight = 0;
    let sumM2 = 0;
    for (let i = 0; i < list.length; i++) {
        const row = list[i];
        const cy = y0 + headH + rowH * i + rowH * 0.5;
        const values = [
            row.code,
            row.name,
            String(row.qty),
            fmtNum(row.unitWeight),
            fmtNum(row.totalWeight),
            fmtNum(row.unitM2),
            fmtNum(row.totalM2),
        ];
        sumQty += row.qty;
        sumWeight += row.totalWeight;
        sumM2 += row.totalM2;
        drawCell(values[0], 0, cy, false, '#646b7c', rowCodeFont);
        drawCell(values[1], 1, cy, false, '#6d7384', rowFont);
        drawCell(values[2], 2, cy, true, '#5d6474', rowFont);
        drawCell(values[3], 3, cy, true, '#5d6474', rowFont);
        drawCell(values[4], 4, cy, true, '#5d6474', rowFont);
        drawCell(values[5], 5, cy, true, '#5d6474', rowFont);
        drawCell(values[6], 6, cy, true, '#5d6474', rowFont);
    }

    const cardY = tableY2 + cardGapY;
    const cardGapX = 1.2;
    const cardW = (gridW - cardGapX * 2) / 3;
    const cards = [
        { label: texts.countSumArticles || 'Nº artículos', value: String(sumQty) },
        { label: texts.countSumWeight || 'Peso total', value: fmtNum(sumWeight) + ' kg' },
        { label: texts.countSumM2 || 'M2 total', value: fmtNum(sumM2) + ' m²' },
    ];
    for (let i = 0; i < cards.length; i++) {
        const cx = x0 + (cardW + cardGapX) * i;
        ctx.fillStyle = '#f6f8fc';
        ctx.fillRect(Math.round(cx * pxPerMm), Math.round(cardY * pxPerMm), Math.round(cardW * pxPerMm), Math.round(cardH * pxPerMm));
        ctx.strokeStyle = '#d5deef';
        ctx.lineWidth = Math.max(1, Math.round(0.15 * pxPerMm));
        ctx.strokeRect(Math.round(cx * pxPerMm), Math.round(cardY * pxPerMm), Math.round(cardW * pxPerMm), Math.round(cardH * pxPerMm));
        ctx.font = '600 ' + Math.round(1.6 * pxPerMm) + 'px Arial, sans-serif';
        ctx.fillStyle = '#7a8091';
        ctx.fillText(clampText(ctx, cards[i].label, Math.max(0, (cardW - 1.2) * pxPerMm)), Math.round((cx + 0.6) * pxPerMm), Math.round((cardY + cardH * 0.35) * pxPerMm));
        ctx.font = '700 ' + Math.round(2.3 * pxPerMm) + 'px Arial, sans-serif';
        ctx.fillStyle = '#2c3f72';
        const value = clampText(ctx, cards[i].value, Math.max(0, (cardW - 1.2) * pxPerMm));
        const measure = ctx.measureText(value);
        ctx.fillText(value, Math.round((cx + cardW - 0.6) * pxPerMm - measure.width), Math.round((cardY + cardH * 0.74) * pxPerMm));
    }

    return { dataUrl: canvas.toDataURL('image/png'), widthMm: wMm, heightMm: hMm };
}

function imageToDataUrl(url) {
    if (!url) return Promise.resolve('');
    return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () {
            try {
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || 400;
                c.height = img.naturalHeight || 120;
                const ctx = c.getContext('2d');
                ctx.fillStyle = '#fff';
                ctx.fillRect(0, 0, c.width, c.height);
                ctx.drawImage(img, 0, 0, c.width, c.height);
                resolve(c.toDataURL('image/png'));
            } catch (_e) {
                resolve('');
            }
        };
        img.onerror = function () { resolve(''); };
        img.src = url;
    });
}

/** Logo del sello: PNG con transparencia (va sobre el color de la empresa) y su tamaño en px. */
function loadLogo(url) {
    if (!url) return Promise.resolve(null);
    return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () {
            try {
                const c = document.createElement('canvas');
                c.width = img.naturalWidth || 400;
                c.height = img.naturalHeight || 120;
                c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
                resolve({ dataUrl: c.toDataURL('image/png'), w: c.width, h: c.height });
            } catch (_e) {
                resolve(null);
            }
        };
        img.onerror = function () { resolve(null); };
        img.src = url;
    });
}

function labeledSelect(label, values, text) {
    const foot = el('div', 'd2-sheet__foot');
    foot.appendChild(el('span', '', label));
    const sel = el('select');
    values.forEach(function (v) {
        const o = el('option', '', text(v));
        o.value = String(v);
        sel.appendChild(o);
    });
    foot.appendChild(sel);
    return { foot: foot, select: sel };
}

/**
 * opts: { THREE, sources: [{ id, title, noScale, dir, build: () => Promise<{ group, holders }> } |
 * { id, title, noScale, image: { dataUrl, width, height } }], style(holders), views, texts, designId, context,
 * logoUrl, pdfLib, pdfFonts, notify, countRows }. Imagen con escala: width/height en mm reales; sin escala, en px.
 */
export function openSheetEditor(opts) {
    addStyle();
    const t = opts.texts || {};
    const notify = opts.notify || function () {};
    const store = readStore(opts.designId);
    // Varios planos por diseño: store.pages [{ paper, placed }]; store.placed / store.paper = los de la página actual.
    const norm = normalizePages(store);
    store.pages = norm.pages;
    store.page = norm.page;
    store.placed = store.pages[store.page].placed;
    store.paper = store.pages[store.page].paper;
    // «Hoja limpia» no se guarda: al abrir, los tiradores y selectores se ven.
    store.hideControls = false;
    // La hoja es de un diseño concreto: si el diseño cambió (otra huella), se empieza vacía.
    if (opts.signature && store.signature !== opts.signature) {
        store.pages = [{ paper: store.paper, placed: {} }];
        store.page = 0;
        store.placed = store.pages[0].placed;
        store.signature = opts.signature;
        writeStore(opts.designId, store);
    }

    const root = el('div', 'd2-sheet');
    root.setAttribute('role', 'dialog');
    const bar = el('div', 'd2-sheet__bar');
    bar.appendChild(el('b', '', t.title || 'Generar PDF'));
    const status = el('span', 'd2-sheet__status', t.dropHint || 'Arrastra las vistas de la derecha a la hoja');
    const pdfBtn = el('button', 'btn btn-sm btn-primary', 'PDF');
    pdfBtn.type = 'button';
    pdfBtn.disabled = true;
    const closeBtn = el('button', 'btn btn-sm btn-icon btn-text-secondary rounded-pill');
    closeBtn.type = 'button';
    closeBtn.innerHTML = '<i class="icon-base ri ri-close-line" aria-hidden="true"></i>';
    closeBtn.setAttribute('aria-label', t.close || 'Cerrar');
    bar.appendChild(status);
    const undoBtn = el('button', 'btn btn-sm btn-outline-secondary');
    undoBtn.type = 'button';
    undoBtn.innerHTML = '<i class="icon-base ri ri-arrow-go-back-line" aria-hidden="true"></i>';
    undoBtn.title = t.undo || 'Deshacer (Ctrl+Z)';
    undoBtn.setAttribute('aria-label', undoBtn.title);
    const redoBtn = el('button', 'btn btn-sm btn-outline-secondary');
    redoBtn.type = 'button';
    redoBtn.innerHTML = '<i class="icon-base ri ri-arrow-go-forward-line" aria-hidden="true"></i>';
    redoBtn.title = t.redo || 'Rehacer (Ctrl+Y)';
    redoBtn.setAttribute('aria-label', redoBtn.title);
    bar.insertBefore(undoBtn, status.nextSibling);
    bar.insertBefore(redoBtn, undoBtn.nextSibling);
    const cleanBtn = el('button', 'btn btn-sm btn-outline-secondary');
    cleanBtn.type = 'button';
    bar.insertBefore(cleanBtn, redoBtn.nextSibling);
    function syncCleanBtn() {
        const on = !!store.hideControls;
        cleanBtn.innerHTML = '<i class="icon-base ri ' + (on ? 'ri-eye-off-line' : 'ri-eye-line') + '" aria-hidden="true"></i>';
        cleanBtn.title = on ? (t.showControls || 'Mostrar escala y tipo de vista') : (t.hideControls || 'Ocultar escala y tipo de vista');
        cleanBtn.setAttribute('aria-label', cleanBtn.title);
        cleanBtn.classList.toggle('active', on);
        if (stageEl) stageEl.classList.toggle('is-clean', on);
    }
    cleanBtn.addEventListener('click', function () {
        store.hideControls = !store.hideControls;
        syncCleanBtn();
    });
    const saveBtn = el('button', 'btn btn-sm btn-success');
    saveBtn.type = 'button';
    saveBtn.innerHTML = '<i class="icon-base ri ri-save-3-line" aria-hidden="true"></i> ' + escHtml(t.save || 'Guardar');
    saveBtn.title = t.saveHint || 'Guardar el plano y sus vistas en PDF (se ven en la oferta)';
    saveBtn.disabled = true;
    if (opts.saveUrl) bar.appendChild(saveBtn);
    bar.appendChild(pdfBtn);
    const dwgBtn = el('button', 'btn btn-sm btn-outline-primary', 'DWG');
    dwgBtn.type = 'button';
    dwgBtn.title = t.dwgHint || 'Descargar el plano en DWG (solo líneas y textos, sin bloques)';
    dwgBtn.disabled = true;
    if (opts.dwgUrl) bar.appendChild(dwgBtn);
    bar.appendChild(closeBtn);

    const bodyEl = el('div', 'd2-sheet__body');
    const left = el('div', 'd2-sheet__left');
    const main = el('div', 'd2-sheet__main');
    const paper = labeledSelect(t.format || 'Formato', Object.keys(SHEET_SIZES), function (k) { return k; });
    left.appendChild(main);
    left.appendChild(paper.foot);
    const fitBtn = el('button', 'btn btn-sm btn-outline-secondary', t.fit || 'Encuadrar');
    fitBtn.type = 'button';
    paper.foot.appendChild(fitBtn);
    paper.foot.appendChild(el('small', '', t.navHint || 'Rueda: zoom · Arrastrar el papel o botón central: mover'));

    /*
     * Sello: pie y logo de la empresa (Desing_2/AssemblyStamp) + valores propios del sello por diseño, editables
     * (botón «Sello» o doble clic en el sello). Las ayudas (datos actuales del cliente, obra, oferta…) solo se copian
     * con «Rellenar con los datos del diseño»; lo guardado no cambia aunque cambie el cliente.
     */
    const STAMP_FIELDS = [
        ['client', t.stampClientLabel || 'Cliente'],
        ['jobside', t.stampJobsideLabel || 'Obra'],
        ['sector', t.sector || 'Sector'],
        ['system', t.stampSystemLabel || 'Sistema'],
        ['date', t.stampDateLabel || 'Fecha (vacía = hoy)'],
        ['offerNumber', t.stampOfferLabel || 'Nº oferta'],
        ['revision', t.stampRevisionLabel || 'Revisión'],
    ];
    const stamp = { data: {}, values: {}, helpers: {}, logoDataUrl: '', logoSize: null };
    const stampBtn = el('button', 'btn btn-sm btn-outline-primary');
    stampBtn.type = 'button';
    stampBtn.innerHTML = '<i class="icon-base ri ri-file-edit-line" aria-hidden="true"></i> ' + escHtml(t.stampEdit || 'Sello');
    stampBtn.title = t.stampEditHint || 'Editar los datos del sello (también con doble clic en el sello)';
    stampBtn.disabled = true;
    if (opts.stampUrl) bar.insertBefore(stampBtn, opts.saveUrl ? saveBtn : pdfBtn);
    const stampPanel = el('div', 'd2-sheet__stamppanel');
    stampPanel.hidden = true;
    stampPanel.appendChild(el('div', 'd2-sheet__stamptitle', t.stampEditTitle || 'Datos del sello'));
    const stampInputs = {};
    STAMP_FIELDS.forEach(function (f) {
        const row = el('label', 'd2-sheet__stamprow');
        row.appendChild(el('span', '', f[1]));
        const input = el('input', 'form-control form-control-sm');
        input.type = 'text';
        input.maxLength = f[0] === 'date' || f[0] === 'revision' ? 30 : 250;
        row.appendChild(input);
        stampInputs[f[0]] = input;
        stampPanel.appendChild(row);
    });
    const stampActions = el('div', 'd2-sheet__stampactions');
    const fillBtn = el('button', 'btn btn-sm btn-outline-secondary', t.stampFill || 'Rellenar con los datos del diseño');
    fillBtn.type = 'button';
    fillBtn.title = t.stampFillHint || 'Copia cliente, obra, sector, sistema y nº de oferta actuales (no guarda hasta pulsar Guardar)';
    const stampCancel = el('button', 'btn btn-sm btn-outline-secondary', t.cancel || 'Cancelar');
    stampCancel.type = 'button';
    const stampSave = el('button', 'btn btn-sm btn-primary', t.save || 'Guardar');
    stampSave.type = 'button';
    stampActions.appendChild(fillBtn);
    stampActions.appendChild(stampCancel);
    stampActions.appendChild(stampSave);
    stampPanel.appendChild(stampActions);
    left.appendChild(stampPanel);
    function openStampPanel() {
        if (stampBtn.disabled) return;
        STAMP_FIELDS.forEach(function (f) { stampInputs[f[0]].value = stamp.values[f[0]] || ''; });
        stampPanel.hidden = false;
        stampInputs.client.focus();
    }
    stampBtn.addEventListener('click', function () {
        if (stampPanel.hidden) openStampPanel();
        else stampPanel.hidden = true;
    });
    stampCancel.addEventListener('click', function () { stampPanel.hidden = true; });
    fillBtn.addEventListener('click', function () {
        STAMP_FIELDS.forEach(function (f) {
            if (f[0] === 'date' || f[0] === 'revision') return;
            stampInputs[f[0]].value = stamp.helpers[f[0]] || '';
        });
    });
    stampSave.addEventListener('click', function () {
        const values = {};
        STAMP_FIELDS.forEach(function (f) { values[f[0]] = stampInputs[f[0]].value.trim(); });
        stampSave.disabled = true;
        const fd = new FormData();
        fd.append('designId', String(opts.designId));
        fd.append('values', JSON.stringify(values));
        fetch(opts.stampSaveUrl, { method: 'POST', body: fd, credentials: 'same-origin' })
            .then(function (r) { return r.json(); })
            .then(function (res) {
                if (!res || !res.ok) throw new Error((res && res.message) || (t.stampSaveFailed || 'No se pudo guardar el sello'));
                stamp.values = res.values || values;
                stampPanel.hidden = true;
                draw();
            })
            .catch(function (err) { notify((err && err.message) || (t.stampSaveFailed || 'No se pudo guardar el sello')); })
            .then(function () { stampSave.disabled = false; });
    });
    function stampNow(layout, placed) {
        const v = stamp.values || {};
        return Object.assign({}, v, {
            addressHtml: stamp.data.addressHtml || '',
            logoBack: stamp.data.logoBack || '',
            date: v.date || todayText(),
            planNumber: String(store.page + 1),
            revision: v.revision || '0',
            logo: stamp.logoDataUrl ? stamp.logoSize : null,
            scale: sheetScaleText(placed.filter(function (p) { return placedInside(p, layout); }).map(function (p) { return { scale: p.scale, noScale: p.item.noScale }; }), t.various),
        });
    }
    function loadStamp() {
        const url = opts.stampUrl ? opts.stampUrl + (opts.stampUrl.indexOf('?') >= 0 ? '&' : '?') + 'designId=' + encodeURIComponent(opts.designId) : '';
        const req = url
            ? fetch(url, { credentials: 'same-origin' }).then(function (r) { return r.json(); }).catch(function () { return null; })
            : Promise.resolve(null);
        return req.then(function (res) {
            if (res && res.ok) {
                stamp.data = res;
                stamp.values = res.values || {};
                stamp.helpers = res.helpers || {};
                stampBtn.disabled = !opts.stampSaveUrl;
            } else if (url) {
                notify((res && res.message) || (t.stampLoadFailed || 'No se pudieron leer los datos del sello'));
            }
            // Logo propio del sello: sin él, el sello va sin logo (no se usa el de la empresa).
            return loadLogo(res && res.ok ? res.logoUrl : '');
        }).then(function (logo) {
            stamp.logoDataUrl = logo ? logo.dataUrl : '';
            stamp.logoSize = logo ? { w: logo.w, h: logo.h } : null;
            draw();
        });
    }
    /* Vista de la hoja: zoom y desplazamiento (px dentro del área de la hoja). */
    const VIEW_ZOOM_MIN = 0.3;
    const VIEW_ZOOM_MAX = 25;
    const view = { zoom: 1, x: 0, y: 0, ready: false };
    let fitK = 1;
    let stageEl = null;
    function fitViewport(layout) {
        view.zoom = 1;
        view.x = (main.clientWidth - layout.width * fitK) / 2;
        view.y = Math.max(0, (main.clientHeight - layout.height * fitK) / 2);
        view.ready = true;
    }
    function applyView() {
        if (stageEl) stageEl.style.transform = 'translate(' + view.x + 'px,' + view.y + 'px) scale(' + view.zoom + ')';
    }
    const right = el('div', 'd2-sheet__right');
    const list = el('div', 'd2-sheet__list');
    const busyEl = el('div', 'd2-sheet__busy', t.building || 'Preparando vistas…');
    list.appendChild(busyEl);
    const scale = labeledSelect(t.defaultScale || 'Escala por defecto', SHEET_SCALES, function (s) { return '1/' + s; });
    /* Pestañas: Vistas (las de siempre), Detalles (PDF), Leyendas (Word) y Recuentos (más adelante). */
    const TABS = [
        { id: 'views', label: t.tabViews || 'Vistas' },
        { id: 'details', label: t.tabDetails || 'Detalles', kind: 'detail', accept: '.pdf,application/pdf' },
        // Leyendas: se escriben aquí (editor con formato); ya no se adjuntan Word.
        { id: 'legends', label: t.tabLegends || 'Leyendas', kind: 'legend', write: true },
        { id: 'counts', label: t.tabCounts || 'Recuentos' },
    ];
    let activeTab = 'views';
    /** Texto del cargador de Detalles / Leyendas mientras se convierten los documentos (null = cargados). */
    const attachLoading = { detail: null, legend: null };
    if (opts.attachments) {
        attachLoading.detail = t.detailsLoading || 'Cargando detalles…';
        attachLoading.legend = t.legendsLoading || 'Cargando leyendas…';
    }
    const tabBar = el('div', 'd2-sheet__tabs');
    const tabBtns = {};
    TABS.forEach(function (tab) {
        const b = el('button', 'd2-sheet__tab', tab.label);
        b.type = 'button';
        b.addEventListener('click', function () { setTab(tab.id); });
        tabBtns[tab.id] = b;
        tabBar.appendChild(b);
    });
    const tabTools = el('div', 'd2-sheet__tabtools');
    const attachBtn = el('button', 'btn btn-sm btn-primary');
    attachBtn.type = 'button';
    const attachInput = el('input');
    attachInput.type = 'file';
    attachInput.multiple = true;
    attachInput.hidden = true;
    const tabMsg = el('span', 'd2-sheet__tabmsg');
    tabTools.appendChild(attachBtn);
    tabTools.appendChild(attachInput);
    tabTools.appendChild(tabMsg);
    right.appendChild(tabBar);
    right.appendChild(tabTools);
    right.appendChild(list);
    right.appendChild(scale.foot);
    const loader = el('div', 'd2-sheet__loader');
    loader.appendChild(el('div', 'd2-sheet__spin'));
    const loaderText = el('div', '', t.building || 'Preparando vistas…');
    loader.appendChild(loaderText);
    bodyEl.appendChild(loader);
    /** Cargador sobre la hoja y las vistas. Devuelve una promesa que se resuelve cuando ya se ha pintado. */
    function setLoading(on, text) {
        loader.hidden = !on;
        if (text) loaderText.textContent = text;
        return new Promise(function (resolve) {
            requestAnimationFrame(function () { setTimeout(resolve, 0); });
        });
    }
    bodyEl.appendChild(left);
    bodyEl.appendChild(right);
    root.appendChild(bar);
    root.appendChild(bodyEl);
    document.body.appendChild(root);

    /* Ventana emergente: se mueve por la barra, se redimensiona por la esquina y recuerda dónde estaba. */
    const win = store.win && store.win.w > 0 ? store.win : null;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w0 = win ? Math.min(win.w, vw) : Math.round(vw * 0.86);
    const h0 = win ? Math.min(win.h, vh) : Math.round(vh * 0.86);
    root.style.width = w0 + 'px';
    root.style.height = h0 + 'px';
    root.style.left = Math.max(0, Math.min(win ? win.x : (vw - w0) / 2, vw - 80)) + 'px';
    root.style.top = Math.max(0, Math.min(win ? win.y : (vh - h0) / 2, vh - 40)) + 'px';
    function saveWin() {
        const r = root.getBoundingClientRect();
        store.win = { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
        writeStore(opts.designId, store);
    }
    bar.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0 || (ev.target.closest && ev.target.closest('button, select, input'))) return;
        ev.preventDefault();
        const r = root.getBoundingClientRect();
        const dx = ev.clientX - r.left;
        const dy = ev.clientY - r.top;
        bar.setPointerCapture(ev.pointerId);
        function move(e) {
            root.style.left = Math.max(-r.width + 120, Math.min(e.clientX - dx, window.innerWidth - 120)) + 'px';
            root.style.top = Math.max(0, Math.min(e.clientY - dy, window.innerHeight - 40)) + 'px';
        }
        function up() {
            bar.removeEventListener('pointermove', move);
            bar.removeEventListener('pointerup', up);
            saveWin();
        }
        bar.addEventListener('pointermove', move);
        bar.addEventListener('pointerup', up);
    });

    paper.select.value = SHEET_SIZES[store.paper] ? store.paper : 'A1';
    scale.select.value = SHEET_SCALES.indexOf(Number(store.scale)) >= 0 ? String(store.scale) : '50';

    let closed = false;
    let saving = false;
    let exportingDwg = false;
    function close() {
        closed = true;
        if (renderer) {
            renderer.dispose();
            if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss();
            renderer = null;
        }
        if (ro) ro.disconnect();
        window.removeEventListener('resize', draw);
        document.removeEventListener('keydown', onKey);
        if (root.parentNode) root.parentNode.removeChild(root);
    }
    function onKey(ev) {
        const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        if (tag === 'select' || tag === 'input') return;
        const key = String(ev.key || '').toLowerCase();
        if ((ev.ctrlKey || ev.metaKey) && key === 'z' && !ev.shiftKey) { ev.preventDefault(); undo(); return; }
        if ((ev.ctrlKey || ev.metaKey) && (key === 'y' || (key === 'z' && ev.shiftKey))) { ev.preventDefault(); redo(); return; }
        if ((key === 'delete' || key === 'backspace') && selectedId && store.placed[selectedId]) {
            ev.preventDefault();
            removePlaced(selectedId);
            return;
        }
        if (ev.key === 'Escape') close();
    }
    closeBtn.addEventListener('click', close);
    document.addEventListener('keydown', onKey);

    const items = [];
    const byId = new Map();
    const legend = panelLegend(opts.views || []);
    let countRows = Array.isArray(opts.countRows) ? opts.countRows.slice() : [];

    function findItem(id) {
        for (let i = 0; i < items.length; i++) {
            if (items[i].id === id) return items[i];
        }
        return null;
    }

    function setCountSource() {
        const layout = sheetLayout(paper.select.value);
        const widthMm = Math.max(70, layout.block.w - 6);
        const built = renderCountTableImage(countRows, widthMm, t);
        const old = findItem(COUNT_ITEM_ID);
        if (!built) {
            if (old) {
                const idx = items.indexOf(old);
                if (idx >= 0) items.splice(idx, 1);
                byId.delete(COUNT_ITEM_ID);
                delete store.placed[COUNT_ITEM_ID];
                if (selectedId === COUNT_ITEM_ID) selectedId = null;
                save();
            }
            return;
        }
        const item = {
            id: COUNT_ITEM_ID,
            title: t.countTitle || 'Recuento de materiales',
            noScale: true,
            dataUrl: built.dataUrl,
            realWidthMm: built.widthMm,
            realHeightMm: built.heightMm,
            paperWidthMm: built.widthMm,
            paperHeightMm: built.heightMm,
            built: null,
            variants: {},
            group: 'counts',
        };
        if (old) {
            Object.assign(old, item);
        } else {
            items.push(item);
            byId.set(item.id, item);
        }
    }

    const THREE = opts.THREE;
    const STYLES = ['normal', 'colors', 'lines'];
    let renderer = null;
    function getRenderer() {
        // Contexto WebGL perdido (el navegador limita cuántos hay a la vez): se tira y se crea otro.
        if (renderer && typeof renderer.getContext === 'function' && renderer.getContext().isContextLost && renderer.getContext().isContextLost()) {
            try { renderer.dispose(); } catch (_e) { /* ya perdido */ }
            renderer = null;
        }
        if (!renderer) renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        return renderer;
    }
    function dropRenderer() {
        if (!renderer) return;
        try { renderer.dispose(); if (typeof renderer.forceContextLoss === 'function') renderer.forceContextLoss(); } catch (_e) { /* nada */ }
        renderer = null;
    }
    function styleOf(pos) {
        return STYLES.indexOf(pos && pos.style) >= 0 ? pos.style : 'normal';
    }
    /** Imagen de la vista en un estilo: las capturas son siempre la suya; el resto se pinta una vez por estilo. */
    function variantUrl(item, style) {
        if (!item.built || style === 'normal') return item.dataUrl;
        if (!item.variants[style]) {
            if (opts.style) opts.style(item.built.holders, style);
            const image = renderView(THREE, item.built.group, { dir: item.dir, pxPerMm: 0.4, maxPx: 4096 }, getRenderer());
            if (opts.style) opts.style(item.built.holders, 'normal');
            item.variants[style] = image ? image.dataUrl : item.dataUrl;
        }
        return item.variants[style];
    }
    function save() {
        store.paper = paper.select.value;
        store.scale = Number(scale.select.value);
        store.pages[store.page].paper = store.paper;
        store.pages[store.page].placed = store.placed;
        writeStore(opts.designId, store);
    }

    /* Planos (páginas): cada uno con su formato y sus vistas. Deshacer / rehacer es del plano abierto. */
    const newPageBtn = el('button', 'btn btn-sm btn-primary d2-sheet__newpage');
    newPageBtn.type = 'button';
    newPageBtn.innerHTML = '<i class="icon-base ri ri-add-line" aria-hidden="true"></i> ' + escHtml(t.newPage || 'Nuevo plano');
    newPageBtn.title = t.newPageHint || 'Añadir un plano vacío para las vistas que no caben';
    left.appendChild(newPageBtn);
    const pager = el('div', 'd2-sheet__pager');
    const prevBtn = el('button', 'btn btn-sm btn-primary');
    prevBtn.type = 'button';
    prevBtn.innerHTML = '<i class="icon-base ri ri-arrow-left-s-line" aria-hidden="true"></i>';
    prevBtn.setAttribute('aria-label', t.prevPage || 'Plano anterior');
    const pageLabel = el('span', 'd2-sheet__pagelabel');
    const nextBtn = el('button', 'btn btn-sm btn-primary');
    nextBtn.type = 'button';
    nextBtn.innerHTML = '<i class="icon-base ri ri-arrow-right-s-line" aria-hidden="true"></i>';
    nextBtn.setAttribute('aria-label', t.nextPage || 'Plano siguiente');
    const delPageBtn = el('button', 'btn btn-sm btn-outline-danger');
    delPageBtn.type = 'button';
    delPageBtn.innerHTML = '<i class="icon-base ri ri-delete-bin-line" aria-hidden="true"></i>';
    delPageBtn.title = t.deletePage || 'Borrar este plano';
    delPageBtn.setAttribute('aria-label', delPageBtn.title);
    pager.appendChild(prevBtn);
    pager.appendChild(pageLabel);
    pager.appendChild(nextBtn);
    pager.appendChild(delPageBtn);
    paper.foot.appendChild(pager);
    function syncPager() {
        pageLabel.textContent = fmt(t.pageOf || 'Página {0}/{1}', [store.page + 1, store.pages.length]);
        prevBtn.disabled = store.page <= 0;
        nextBtn.disabled = store.page >= store.pages.length - 1;
        delPageBtn.disabled = store.pages.length <= 1;
    }
    function goPage(index) {
        if (index < 0 || index >= store.pages.length) return;
        save();
        store.page = index;
        store.placed = store.pages[index].placed;
        store.paper = store.pages[index].paper;
        paper.select.value = store.paper;
        undoStack.length = 0;
        redoStack.length = 0;
        syncHistoryButtons();
        selectedId = null;
        view.ready = false;
        save();
        syncPager();
        setLoading(true, t.rendering || 'Pintando la vista…').then(function () {
            draw();
            paintList();
            setLoading(false);
        });
    }
    prevBtn.addEventListener('click', function () { goPage(store.page - 1); });
    nextBtn.addEventListener('click', function () { goPage(store.page + 1); });
    newPageBtn.addEventListener('click', function () {
        save();
        goPage(addPage(store.pages, paper.select.value));
    });
    delPageBtn.addEventListener('click', function () {
        if (store.pages.length <= 1) return;
        if (!window.confirm(fmt(t.deletePageConfirm || '¿Borrar el plano {0} y sus vistas colocadas?', [store.page + 1]))) return;
        const next = removePage(store.pages, store.page);
        store.page = next;
        store.placed = store.pages[next].placed;
        goPage(next);
    });
    syncPager();

    /* Deshacer / rehacer: fotos de las vistas colocadas (posición, escala y estilo). */
    const undoStack = [];
    const redoStack = [];
    const HISTORY_MAX = 100;
    let selectedId = null;
    function snapshot() {
        return JSON.stringify(store.placed);
    }
    function syncHistoryButtons() {
        undoBtn.disabled = !undoStack.length;
        redoBtn.disabled = !redoStack.length;
    }
    /** Llamar antes de cambiar store.placed. */
    function remember() {
        undoStack.push(snapshot());
        if (undoStack.length > HISTORY_MAX) undoStack.shift();
        redoStack.length = 0;
        syncHistoryButtons();
    }
    function restore(from, to) {
        if (!from.length) return;
        to.push(snapshot());
        store.placed = JSON.parse(from.pop());
        if (selectedId && !store.placed[selectedId]) selectedId = null;
        save();
        syncHistoryButtons();
        setLoading(true, t.rendering || 'Pintando la vista…').then(function () {
            draw();
            paintList();
            setLoading(false);
        });
    }
    function undo() { restore(undoStack, redoStack); }
    function redo() { restore(redoStack, undoStack); }
    function removePlaced(id) {
        if (!store.placed[id]) return;
        remember();
        delete store.placed[id];
        if (selectedId === id) selectedId = null;
        save();
        draw();
        paintList();
    }
    undoBtn.addEventListener('click', undo);
    redoBtn.addEventListener('click', redo);
    syncHistoryButtons();
    setCountSource();

    /** Escala de una vista colocada: la suya; las antiguas sin escala guardada usan la de por defecto. */
    function scaleOf(pos) {
        const s = Number(pos && pos.scale);
        return SHEET_SCALES.indexOf(s) >= 0 ? s : Number(scale.select.value);
    }

    /** Tamaño en papel: con escala, medida real / escala; sin escala, el ancho que le haya dado el usuario (o el de por defecto). */
    function sizeOn(item, pos, s, layout) {
        if (item.noScale && Number(item.paperWidthMm) > 0 && Number(item.paperHeightMm) > 0 && !(pos && Number(pos.w) > 0)) {
            return { width: Number(item.paperWidthMm), height: Number(item.paperHeightMm) };
        }
        if (item.noScale && pos && Number(pos.w) > 0) {
            const ratio = (Number(item.realHeightMm) || 1) / (Number(item.realWidthMm) || 1);
            return { width: Number(pos.w), height: Number(pos.w) * ratio };
        }
        return itemPaperSize(item, s, layout.draw);
    }

    /** Vistas colocadas, con su tamaño en papel a su escala. */
    function placedList() {
        const layout = sheetLayout(paper.select.value);
        const out = [];
        Object.keys(store.placed).forEach(function (id) {
            const item = byId.get(id);
            const pos = store.placed[id];
            if (!item || !pos) return;
            const s = scaleOf(pos);
            const style = styleOf(pos);
            const size = sizeOn(item, pos, s, layout);
            const title = pos.title != null && String(pos.title).trim() ? String(pos.title) : item.title;
            out.push({ id: id, item: item, title: title, x: pos.x, y: pos.y, width: size.width, height: size.height, scale: s, style: style, dataUrl: variantUrl(item, style) });
        });
        return out;
    }

    function sizeText(item) {
        if (item.noScale && Number(item.paperWidthMm) > 0 && Number(item.paperHeightMm) > 0) {
            return Math.round(Number(item.paperWidthMm)) + ' × ' + Math.round(Number(item.paperHeightMm)) + ' mm';
        }
        if (item.noScale) return t.noScale || 'sin escala';
        const size = itemPaperSize(item, Number(scale.select.value), sheetLayout(paper.select.value).draw);
        return Math.round(size.width) + ' × ' + Math.round(size.height) + ' mm';
    }

    function tabOf(id) {
        for (let i = 0; i < TABS.length; i++) if (TABS[i].id === id) return TABS[i];
        return TABS[0];
    }

    function setTab(id) {
        activeTab = tabOf(id).id;
        const tab = tabOf(activeTab);
        Object.keys(tabBtns).forEach(function (k) { tabBtns[k].classList.toggle('is-on', k === activeTab); });
        tabTools.hidden = !tab.kind;
        if (tab.kind) {
            attachBtn.innerHTML = tab.write
                ? '<i class="icon-base ri ri-text" aria-hidden="true"></i> ' + escHtml(t.newText || 'Nuevo texto')
                : '<i class="icon-base ri ri-attachment-line" aria-hidden="true"></i> ' + escHtml(t.attachDetail || 'Adjuntar PDF');
            attachBtn.disabled = !!tab.write && !(att && att.legendTextUrl);
            if (tab.accept) attachInput.accept = tab.accept;
            tabMsg.textContent = attachState[tab.kind] || '';
        }
        paintList();
    }

    function paintList() {
        list.querySelectorAll('.d2-sheet__thumb, .d2-sheet__tabempty').forEach(function (n) { n.remove(); });
        busyEl.hidden = activeTab !== 'views' || !busyEl.textContent;
        // `group` es la pestaña (details / legends); sin texto, la miniatura va a «Vistas». El grupo 3D de la vista
        // está en `scene`: cuando compartían nombre, las caras y la perspectiva no salían en ninguna pestaña.
        const shown = items.filter(function (item) { return (typeof item.group === 'string' && item.group ? item.group : 'views') === activeTab; });
        const loadingText = attachLoading[tabOf(activeTab).kind] || '';
        if (loadingText) {
            const row = el('div', 'd2-sheet__tabempty d2-sheet__tabload');
            row.appendChild(el('div', 'd2-sheet__spin'));
            row.appendChild(el('div', '', loadingText));
            list.insertBefore(row, busyEl);
        } else if (activeTab !== 'views' && !shown.length) {
            const msg = activeTab === 'counts'
                ? (t.countsSoon || 'Recuentos: próximamente')
                : (activeTab === 'details' ? (t.detailsEmpty || 'No hay detalles: adjunta un PDF') : (t.legendsEmpty || 'No hay leyendas: pulsa «Nuevo texto»'));
            list.insertBefore(el('div', 'd2-sheet__tabempty d2-sheet__busy', msg), busyEl);
        }
        shown.forEach(function (item) {
            const th = el('div', 'd2-sheet__thumb' + (store.placed[item.id] ? ' is-placed' : ''));
            const elsewhere = pagesWithItem(store.pages, item.id, store.page);
            th.draggable = true;
            th.title = t.dragHint || 'Arrástrala a la hoja';
            const img = el('img');
            img.src = item.dataUrl;
            img.alt = '';
            th.appendChild(img);
            const name = el('div', '', item.title);
            name.appendChild(el('br'));
            name.appendChild(el('small', '', sizeText(item)));
            if (elsewhere.length) {
                name.appendChild(el('br'));
                name.appendChild(el('span', 'd2-sheet__elsewhere', fmt(t.inPages || 'En plano {0}', [elsewhere.join(', ')])));
            }
            th.appendChild(name);
            if (store.placed[item.id]) {
                const un = el('button', 'd2-sheet__unplace', t.remove || 'Quitar de la hoja');
                un.type = 'button';
                un.addEventListener('click', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    removePlaced(item.id);
                });
                th.appendChild(un);
            }
            if (item.attId && item.attHtml != null) {
                // Leyenda de texto: se edita aquí (cambia en todos los diseños).
                const edit = el('button', 'd2-sheet__edit');
                edit.type = 'button';
                edit.innerHTML = '<i class="icon-base ri ri-pencil-line" aria-hidden="true"></i>';
                edit.title = t.editText || 'Editar el texto (de todos los diseños)';
                edit.setAttribute('aria-label', edit.title);
                edit.addEventListener('click', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    openTextEditor(item.attId, item.attName, item.attHtml);
                });
                th.appendChild(edit);
            }
            if (item.attId) {
                // Detalle o leyenda: se borra del servidor y desaparece de todos los diseños.
                const del = el('button', 'd2-sheet__del');
                del.type = 'button';
                del.innerHTML = '<i class="icon-base ri ri-delete-bin-line" aria-hidden="true"></i>';
                del.title = t.deleteAttachment || 'Borrar el documento (de todos los diseños)';
                del.setAttribute('aria-label', del.title);
                del.addEventListener('click', function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    removeAttachment(item.attId, item.attName);
                });
                th.appendChild(del);
            }
            th.addEventListener('dragstart', function (ev) {
                ev.dataTransfer.setData(DRAG_TYPE, item.id);
                ev.dataTransfer.effectAllowed = 'copy';
            });
            list.insertBefore(th, busyEl);
        });
    }

    function draw() {
        if (closed) return;
        const layout = sheetLayout(paper.select.value);
        const s = Number(scale.select.value);
        const placed = placedList();
        main.innerHTML = '';
        const k = Math.min(Math.max(200, main.clientWidth - 8) / layout.width, Math.max(200, main.clientHeight - 8) / layout.height);
        fitK = k;
        if (!view.ready) fitViewport(layout);
        const stage = el('div', 'd2-sheet__stage');
        stage.style.width = (layout.width * k) + 'px';
        stage.style.height = (layout.height * k) + 'px';
        const sheet = el('div', 'd2-sheet__paper');
        sheet.style.width = (layout.width * k) + 'px';
        sheet.style.height = (layout.height * k) + 'px';
        stage.appendChild(sheet);
        function zone(cls, r) {
            const z = el('div', cls);
            z.style.left = (r.x * k) + 'px';
            z.style.top = (r.y * k) + 'px';
            z.style.width = (r.w * k) + 'px';
            z.style.height = (r.h * k) + 'px';
            stage.appendChild(z);
            return z;
        }
        zone('d2-sheet__zone', layout.frame);
        zone('d2-sheet__zone', layout.column);
        // Doble clic en el sello: editar sus datos.
        const blockZone = zone('d2-sheet__zone d2-sheet__stampzone', layout.block);
        blockZone.title = t.stampEditHint || 'Editar los datos del sello (también con doble clic en el sello)';
        blockZone.addEventListener('dblclick', function (ev) { ev.preventDefault(); ev.stopPropagation(); openStampPanel(); });
        const fontPx = Math.max(7, Math.min(12, layout.width / 95)) * 0.3528 * k;
        const prims = stampDrawing(layout.block, stampNow(layout, placed), t);
        prims.forEach(function (p) {
            let node;
            if (p.t === 'image') {
                if (!stamp.logoDataUrl) return;
                node = el('img', 'd2-sheet__stamp');
                node.src = stamp.logoDataUrl;
                node.alt = '';
            } else {
                node = el('div', 'd2-sheet__stamp');
            }
            if (p.t === 'line') {
                const lw = Math.max(1, p.width * k);
                node.style.left = (Math.min(p.x1, p.x2) * k) + 'px';
                node.style.top = (Math.min(p.y1, p.y2) * k) + 'px';
                node.style.width = Math.max(lw, Math.abs(p.x2 - p.x1) * k) + 'px';
                node.style.height = Math.max(lw, Math.abs(p.y2 - p.y1) * k) + 'px';
                node.style.background = '#1f2933';
            } else {
                node.style.left = (p.x * k) + 'px';
                node.style.top = (p.y * k) + 'px';
                node.style.width = (p.w * k) + 'px';
                if (p.t === 'rect') {
                    node.style.height = (p.h * k) + 'px';
                    node.style.background = p.fill;
                } else if (p.t === 'image') {
                    node.style.height = (p.h * k) + 'px';
                } else {
                    if (Array.isArray(p.runs)) {
                        p.runs.forEach(function (run) {
                            const span = el('span', '', run.text);
                            if (run.bold) span.style.fontWeight = '700';
                            if (run.italic) span.style.fontStyle = 'italic';
                            if (run.underline) span.style.textDecoration = 'underline';
                            node.appendChild(span);
                        });
                    } else {
                        node.textContent = p.text;
                    }
                    node.style.fontSize = (p.size * k) + 'px';
                    node.style.lineHeight = '1.2';
                    node.style.whiteSpace = 'nowrap';
                    node.style.overflow = 'hidden';
                    node.style.color = p.color;
                    node.style.textAlign = p.align;
                    if (p.bold) node.style.fontWeight = '700';
                    if (p.italic) node.style.fontStyle = 'italic';
                }
            }
            stage.appendChild(node);
        });
        if (legend.length) {
            const lg = zone('d2-sheet__block', layout.legend);
            lg.style.fontSize = (fontPx * 0.9) + 'px';
            let html = '<div style="font-weight:700">' + escHtml(t.legend || 'Leyenda de paneles') + '</div>';
            legend.forEach(function (r) {
                html += '<div><span style="display:inline-block;width:2.2em;height:.8em;margin-right:.4em;border:1px solid #1f2933;background:' + escHtml(r.color || '#efb608') + '"></span>' +
                    escHtml(r.kind === 'panel' ? (t.panel || 'Panel') : (t.filler || 'Remate')) + ' (' + r.widthCm + 'x' + r.heightCm + ') <b>' + r.count + '</b></div>';
            });
            lg.innerHTML = html;
        }

        stage.addEventListener('dragover', function (ev) {
            ev.preventDefault();
            ev.dataTransfer.dropEffect = 'copy';
            stage.classList.add('is-over');
        });
        stage.addEventListener('dragleave', function () { stage.classList.remove('is-over'); });
        stage.addEventListener('drop', function (ev) {
            ev.preventDefault();
            stage.classList.remove('is-over');
            const id = ev.dataTransfer.getData(DRAG_TYPE);
            const item = byId.get(id);
            if (!item) return;
            const r = stage.getBoundingClientRect();
            const prev = store.placed[id];
            // Una vista nueva entra con la escala por defecto; si ya estaba, conserva la suya.
            const viewScale = prev ? scaleOf(prev) : s;
            const size = sizeOn(item, prev, viewScale, layout);
            const pos = dropPosition((ev.clientX - r.left) / (k * view.zoom), (ev.clientY - r.top) / (k * view.zoom), size);
            remember();
            selectedId = id;
            store.placed[id] = Object.assign({}, prev, { x: Math.round(pos.x * 10) / 10, y: Math.round(pos.y * 10) / 10, scale: viewScale, style: styleOf(prev) });
            save();
            draw();
            paintList();
        });

        let outside = 0;
        placed.forEach(function (p) {
            const node = el('div', 'd2-sheet__item');
            node.style.left = (p.x * k) + 'px';
            node.style.top = (p.y * k) + 'px';
            node.style.width = (p.width * k) + 'px';
            const img = el('img');
            img.src = p.dataUrl;
            img.alt = '';
            node.appendChild(img);
            const cap = el('div', 'd2-sheet__cap');
            cap.style.fontSize = fontPx + 'px';
            cap.innerHTML = '<b>' + escHtml(t.view || 'VISTA') + ':</b> ' + escHtml(p.title);
            cap.title = t.renameHint || 'Doble clic para cambiar el nombre de la vista';
            cap.addEventListener('pointerdown', function (ev) { if (ev.detail > 1) ev.stopPropagation(); });
            cap.addEventListener('dblclick', function (ev) {
                ev.stopPropagation();
                const input = el('input');
                input.type = 'text';
                input.value = p.title;
                cap.innerHTML = '';
                cap.appendChild(input);
                input.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
                let done = false;
                function commit(keep) {
                    if (done) return;
                    done = true;
                    const value = String(input.value || '').trim();
                    if (keep && value !== p.title) {
                        remember();
                        store.placed[p.id] = Object.assign({}, store.placed[p.id], { title: value && value !== p.item.title ? value : null });
                        save();
                    }
                    draw();
                }
                input.addEventListener('keydown', function (e) {
                    e.stopPropagation();
                    if (e.key === 'Enter') commit(true);
                    else if (e.key === 'Escape') commit(false);
                });
                input.addEventListener('blur', function () { commit(true); });
                input.focus();
                input.select();
            });
            node.appendChild(cap);
            if (p.item.noScale) {
                // Vista sin escala: se dimensiona con el tirador (mantiene la proporción).
                node.classList.add('is-noscale');
                const rs = el('div', 'd2-sheet__rs');
                rs.style.top = (p.height * k - 8) + 'px';
                rs.title = t.resize || 'Arrastra para cambiar el tamaño';
                rs.addEventListener('pointerdown', function (ev) {
                    if (ev.button !== 0) return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    const startX = ev.clientX;
                    const w0 = p.width;
                    const ratio = p.height / Math.max(p.width, 1e-6);
                    rs.setPointerCapture(ev.pointerId);
                    function move(e) {
                        p.width = Math.max(10, w0 + (e.clientX - startX) / (k * view.zoom));
                        p.height = p.width * ratio;
                        node.style.width = (p.width * k) + 'px';
                        rs.style.top = (p.height * k - 8) + 'px';
                    }
                    function up() {
                        rs.removeEventListener('pointermove', move);
                        rs.removeEventListener('pointerup', up);
                        if (Math.abs(p.width - w0) < 0.05) return;
                        remember();
                        store.placed[p.id] = Object.assign({}, store.placed[p.id], { w: Math.round(p.width * 10) / 10 });
                        save();
                        draw();
                    }
                    rs.addEventListener('pointermove', move);
                    rs.addEventListener('pointerup', up);
                });
                node.appendChild(rs);
            }
            const opts2 = el('div', 'd2-sheet__opts');
            function viewSelect(values, label, current, title, onChange) {
                const sel = el('select', 'd2-sheet__scale');
                values.forEach(function (v, i) {
                    const o = el('option', '', label[i]);
                    o.value = String(v);
                    sel.appendChild(o);
                });
                sel.value = String(current);
                sel.title = title;
                sel.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
                sel.addEventListener('change', function () {
                    remember();
                    onChange(sel.value);
                    save();
                    // Pintar otro estilo tarda: el cargador se ve antes.
                    setLoading(true, t.rendering || 'Pintando la vista…').then(function () {
                        draw();
                        setLoading(false);
                    });
                });
                opts2.appendChild(sel);
            }
            if (!p.item.noScale) {
                // Escala de esta vista, debajo de ella. Cambiarla no mueve la esquina de arriba a la izquierda.
                viewSelect(SHEET_SCALES, SHEET_SCALES.map(function (v) { return '1/' + v; }), p.scale, t.viewScale || 'Escala de esta vista', function (v) {
                    store.placed[p.id] = Object.assign({}, store.placed[p.id], { scale: Number(v) });
                });
            }
            if (p.item.built) {
                // Estilo de esta vista: normal, colores (bastidor con el color del maestro) o líneas.
                viewSelect(STYLES, [t.styleNormal || 'Normal', t.styleColors || 'Colores', t.styleLines || 'Líneas'], p.style, t.viewStyle || 'Estilo de esta vista', function (v) {
                    store.placed[p.id] = Object.assign({}, store.placed[p.id], { style: v });
                });
            }
            if (opts2.childNodes.length) node.appendChild(opts2);
            const x = el('button', 'd2-sheet__x', '×');
            x.type = 'button';
            x.title = t.remove || 'Quitar de la hoja';
            x.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
            x.addEventListener('click', function (ev) {
                ev.stopPropagation();
                removePlaced(p.id);
            });
            if (p.id === selectedId) node.classList.add('is-sel');
            node.appendChild(x);
            if (!placedInside(p, layout)) {
                node.classList.add('is-out');
                outside++;
            }
            node.addEventListener('pointerdown', function (ev) {
                if (ev.button !== 0) return;
                ev.preventDefault();
                const startX = ev.clientX;
                const startY = ev.clientY;
                const x0 = p.x;
                const y0 = p.y;
                node.classList.add('is-drag');
                node.setPointerCapture(ev.pointerId);
                selectedId = p.id;
                stage.querySelectorAll('.d2-sheet__item.is-sel').forEach(function (n) { n.classList.remove('is-sel'); });
                node.classList.add('is-sel');
                function move(e) {
                    p.x = x0 + (e.clientX - startX) / (k * view.zoom);
                    p.y = y0 + (e.clientY - startY) / (k * view.zoom);
                    node.style.left = (p.x * k) + 'px';
                    node.style.top = (p.y * k) + 'px';
                }
                function up() {
                    node.removeEventListener('pointermove', move);
                    node.removeEventListener('pointerup', up);
                    node.classList.remove('is-drag');
                    const nx = Math.round(p.x * 10) / 10;
                    const ny = Math.round(p.y * 10) / 10;
                    const old = store.placed[p.id];
                    if (old && old.x === nx && old.y === ny) return;
                    remember();
                    store.placed[p.id] = Object.assign({}, store.placed[p.id], { x: nx, y: ny });
                    save();
                    draw();
                }
                node.addEventListener('pointermove', move);
                node.addEventListener('pointerup', up);
            });
            stage.appendChild(node);
        });
        main.appendChild(stage);
        stageEl = stage;
        syncCleanBtn();
        applyView();
        pdfBtn.disabled = !items.length;
        dwgBtn.disabled = !items.length || exportingDwg;
        saveBtn.disabled = !items.length || saving;
        status.classList.toggle('is-warn', outside > 0);
        if (outside > 0) status.textContent = fmt(t.outside || '{0} vistas se salen de la hoja: muévelas, quítalas o cambia escala o formato', [outside]);
        else if (placed.length) status.textContent = fmt(t.ready || '{0} vistas en la hoja', [placed.length]);
        else status.textContent = t.dropHint || 'Arrastra las vistas de la derecha a la hoja';
    }

    paper.select.addEventListener('change', function () { save(); setCountSource(); view.ready = false; draw(); paintList(); });

    /* Zoom con la rueda (centrado en el cursor) y desplazamiento arrastrando el papel o con el botón central. */
    main.addEventListener('wheel', function (ev) {
        ev.preventDefault();
        const r = main.getBoundingClientRect();
        const mx = ev.clientX - r.left;
        const my = ev.clientY - r.top;
        const next = Math.min(VIEW_ZOOM_MAX, Math.max(VIEW_ZOOM_MIN, view.zoom * Math.exp(-ev.deltaY * 0.0015)));
        const f = next / view.zoom;
        view.x = mx - (mx - view.x) * f;
        view.y = my - (my - view.y) * f;
        view.zoom = next;
        applyView();
    }, { passive: false });
    main.addEventListener('pointerdown', function (ev) {
        const onItem = ev.target.closest && ev.target.closest('.d2-sheet__item, select, button');
        if (!(ev.button === 1 || (ev.button === 0 && !onItem))) return;
        ev.preventDefault();
        const sx = ev.clientX - view.x;
        const sy = ev.clientY - view.y;
        main.classList.add('is-pan');
        main.setPointerCapture(ev.pointerId);
        function move(e) {
            view.x = e.clientX - sx;
            view.y = e.clientY - sy;
            applyView();
        }
        function up() {
            main.classList.remove('is-pan');
            main.removeEventListener('pointermove', move);
            main.removeEventListener('pointerup', up);
        }
        main.addEventListener('pointermove', move);
        main.addEventListener('pointerup', up);
    });
    fitBtn.addEventListener('click', function () { view.ready = false; draw(); });
    scale.select.addEventListener('change', function () { save(); draw(); paintList(); });
    // Al redimensionar la ventana, la hoja se vuelve a encuadrar en el hueco nuevo.
    let lastSize = '';
    let resizeTimer = 0;
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(function () {
        const size = main.clientWidth + 'x' + main.clientHeight;
        if (size === lastSize) return;
        lastSize = size;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(function () {
            view.ready = false;
            draw();
            saveWin();
        }, 60);
    }) : null;
    if (ro) ro.observe(main);
    else window.addEventListener('resize', draw);

    /** Documento pdfmake de la hoja tal como está. */
    function sheetDoc(layout, s, logoDataUrl) {
        return sheetPdfDefinition({
            layout: layout,
            scale: s,
            items: placedList().map(function (p) {
                return { title: p.title, dataUrl: p.dataUrl, x: p.x, y: p.y, width: p.width, height: p.height, noScale: p.item.noScale, scale: p.scale };
            }),
            legend: legend,
            texts: t,
            context: opts.context,
            designId: opts.designId,
            date: todayText(),
            stamp: stampNow(layout, placedList()),
            logoDataUrl: stamp.logoDataUrl,
        });
    }

    function kindOf(item) {
        if (item.group === 'details') return 'detail';
        if (item.group === 'legends') return 'legend';
        if (item.id === 'persp') return 'perspective';
        if (/^c/.test(item.id)) return item.noScale ? 'capture' : 'capture-scaled';
        return 'face';
    }

    function blobOf(pdfMake, doc) {
        return new Promise(function (resolve) { pdfMake.createPdf(doc).getBlob(resolve); });
    }

    /* Guardar: PDF de la hoja + PDF de cada vista colocada dentro de la hoja, al servidor (Desing_2/SaveAssemblyPlan). */
    saveBtn.addEventListener('click', function () {
        if (saving || !opts.saveUrl) return;
        const layout = sheetLayout(paper.select.value);
        const s = Number(scale.select.value);
        const inside = placedList().filter(function (p) { return placedInside(p, layout); });
        if (!inside.length) {
            notify(t.saveEmpty || 'Coloca al menos una vista dentro de la hoja antes de guardar');
            return;
        }
        const now = new Date();
        const defName = (t.saveDefaultName || 'Plano de montaje') + ' ' + (store.page + 1) + ' · ' + todayText() + ' ' + ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
        const name = window.prompt(t.saveAskName || 'Nombre del plano de montaje', defName);
        if (name == null) return;
        saving = true;
        saveBtn.disabled = true;
        setLoading(true, t.saving || 'Guardando el plano…')
            .then(function () { return Promise.all([loadPdfMake(opts.pdfLib, opts.pdfFonts), imageToDataUrl(opts.logoUrl)]); })
            .then(function (res) {
                const pdfMake = res[0];
                const texts = { view: t.view || 'VISTA', scale: t.scale || 'Escala' };
                const jobs = [blobOf(pdfMake, sheetDoc(layout, s, res[1]))];
                inside.forEach(function (p) {
                    const doc = p.item.noScale
                        ? capturePdfDefinition({ name: p.title, dataUrl: p.dataUrl, width: p.width, height: p.height }, texts, 'A4')
                        : viewPdfDefinition({ dataUrl: p.dataUrl, paperWidthMm: p.width, paperHeightMm: p.height }, p.title, p.scale, texts);
                    jobs.push(blobOf(pdfMake, doc));
                });
                return Promise.all(jobs);
            })
            .then(function (blobs) {
                const fd = new FormData();
                fd.append('designId', String(opts.designId));
                fd.append('name', String(name).trim());
                fd.append('paper', layout.key);
                fd.append('scale', sheetScaleText(inside.map(function (p) { return { scale: p.scale, noScale: p.item.noScale }; }), t.various));
                fd.append('signature', opts.signature || '');
                fd.append('layoutJson', JSON.stringify({ paper: layout.key, defaultScale: s, page: store.page + 1, pages: store.pages.length, placed: store.placed }));
                fd.append('plan', blobs[0], 'plan.pdf');
                const views = inside.map(function (p, i) {
                    fd.append('view' + i, blobs[i + 1], 'view' + i + '.pdf');
                    return { label: p.title, kind: kindOf(p.item), sourceId: p.id, scale: p.item.noScale ? null : p.scale, style: p.style, file: 'view' + i };
                });
                fd.append('views', JSON.stringify(views));
                return fetch(opts.saveUrl, { method: 'POST', body: fd, credentials: 'same-origin' }).then(function (r) { return r.json(); });
            })
            .then(function (data) {
                if (!data || !data.ok) throw new Error((data && data.message) || (t.saveFailed || 'No se pudo guardar el plano'));
                notify(fmt(t.saved || 'Plano «{0}» guardado con {1} vistas', [data.name, data.views]));
            })
            .catch(function (err) { notify((err && err.message) || (t.saveFailed || 'No se pudo guardar el plano')); })
            .then(function () {
                setLoading(false);
                saving = false;
                saveBtn.disabled = !items.length;
            });
    });

    pdfBtn.addEventListener('click', function () {
        const layout = sheetLayout(paper.select.value);
        const s = Number(scale.select.value);
        pdfBtn.disabled = true;
        setLoading(true, t.pdfBuilding || 'Generando el PDF…')
            .then(function () { return Promise.all([loadPdfMake(opts.pdfLib, opts.pdfFonts), imageToDataUrl(opts.logoUrl)]); })
            .then(function (res) {
                const doc = sheetPdfDefinition({
                    layout: layout,
                    scale: s,
                    items: placedList().map(function (p) {
                        return { title: p.title, dataUrl: p.dataUrl, x: p.x, y: p.y, width: p.width, height: p.height, noScale: p.item.noScale, scale: p.scale };
                    }),
                    legend: legend,
                    texts: t,
                    context: opts.context,
                    designId: opts.designId,
                    date: todayText(),
                    stamp: stampNow(layout, placedList()),
                    logoDataUrl: stamp.logoDataUrl,
                });
                return new Promise(function (resolve) {
                    res[0].createPdf(doc).download('Plano-montaje-' + opts.designId + '-plano' + (store.page + 1) + '-' + layout.key + '-' + s + '.pdf', resolve);
                });
            })
            .catch(function (err) { notify((err && err.message) || 'PDF'); })
            .then(function () {
                setLoading(false);
                pdfBtn.disabled = false;
            });
    });

    /* DWG: la hoja en líneas, polilíneas y textos (DXF en el navegador; el servidor lo pasa a DWG con ODA). */
    function vectorsOf(item) {
        if (item.vectors === undefined) {
            let v = null;
            if (item.scene) {
                try {
                    if (item.built && opts.style) opts.style(item.built.holders, 'normal');
                    v = viewVectors(THREE, item.scene, { dir: item.dir, renderer: getRenderer() });
                } catch (err) {
                    console.warn('[plano de montaje] DWG, vista «' + item.title + '» sin líneas:', err);
                }
            }
            item.vectors = v;
        }
        return item.vectors;
    }
    dwgBtn.addEventListener('click', function () {
        if (exportingDwg || !opts.dwgUrl) return;
        const layout = sheetLayout(paper.select.value);
        const s = Number(scale.select.value);
        const fileName = 'Plano-montaje-' + opts.designId + '-plano' + (store.page + 1) + '-' + layout.key + '-' + s + '.dwg';
        exportingDwg = true;
        dwgBtn.disabled = true;
        setLoading(true, t.dwgBuilding || 'Generando el DWG…')
            .then(function () {
                const placed = placedList();
                const drawing = sheetDrawing({
                    layout: layout,
                    scale: s,
                    items: placed.map(function (p) {
                        return { title: p.title, x: p.x, y: p.y, width: p.width, height: p.height, noScale: p.item.noScale, scale: p.scale, vectors: placedInside(p, layout) ? vectorsOf(p.item) : null };
                    }),
                    legend: legend,
                    texts: t,
                    date: todayText(),
                    stamp: Object.assign(stampNow(layout, placed), { logo: stamp.logoDataUrl ? (stamp.logoSize || { w: 1, h: 1 }) : null }),
                });
                const fd = new FormData();
                fd.append('designId', String(opts.designId));
                fd.append('name', fileName);
                fd.append('dxf', new Blob([toDxf(drawing)], { type: 'application/dxf' }), 'plano.dxf');
                return fetch(opts.dwgUrl, { method: 'POST', body: fd, credentials: 'same-origin' });
            })
            .then(function (r) {
                const type = r.headers.get('Content-Type') || '';
                if (!r.ok || type.indexOf('json') >= 0) {
                    return r.json().catch(function () { return null; }).then(function (data) {
                        throw new Error((data && data.message) || (t.dwgFailed || 'No se pudo generar el DWG'));
                    });
                }
                return r.blob();
            })
            .then(function (blob) {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = fileName;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
            })
            .catch(function (err) {
                console.error('[plano de montaje] DWG:', err);
                notify((err && err.message) || (t.dwgFailed || 'No se pudo generar el DWG'));
            })
            .then(function () {
                setLoading(false);
                exportingDwg = false;
                dwgBtn.disabled = !items.length;
            });
    });

    draw();
    loadStamp();

    /* Miniaturas: las capturas ya son imagen; el resto se pinta en normal con un único WebGL y se guarda para los otros estilos. */
    const sources = opts.sources || [];
    const failed = [];
    let chain = Promise.resolve();
    sources.forEach(function (src, i) {
        chain = chain.then(function () {
            if (closed) return null;
            busyEl.textContent = (t.building || 'Preparando vistas…') + ' ' + (i + 1) + '/' + sources.length;
            loaderText.textContent = busyEl.textContent;
            return setLoading(true).then(function () { return prepare(); });
        });
        function prepare() {
            function add(dataUrl, w, h, built, group) {
                const item = { id: src.id, title: src.title, noScale: !!src.noScale, dataUrl: dataUrl, realWidthMm: w, realHeightMm: h, built: built || null, scene: group || null, dir: src.dir, variants: {} };
                items.push(item);
                byId.set(item.id, item);
                paintList();
                draw();
            }
            if (src.image) {
                if (src.image.dataUrl && src.image.width > 0 && src.image.height > 0) add(src.image.dataUrl, src.image.width, src.image.height);
                return null;
            }
            // Hasta 3 intentos (con WebGL nuevo); si no sale, se avisa al final con su nombre.
            function attempt(n) {
                return Promise.resolve().then(function () { return src.build(); }).then(function (built) {
                    if (closed) return;
                    if (!built || !built.group) throw new Error('sin piezas');
                    if (built.holders && opts.style) opts.style(built.holders, 'normal');
                    const image = renderView(THREE, built.group, { dir: src.dir, pxPerMm: 0.4, maxPx: 4096 }, getRenderer());
                    if (!image || !image.dataUrl || image.dataUrl.length < 200) throw new Error('imagen vacía');
                    add(image.dataUrl, image.realWidthMm, image.realHeightMm, built.holders ? built : null, built.group);
                }).catch(function (err) {
                    if (closed) return;
                    console.warn('[plano de montaje] vista «' + src.title + '», intento ' + n + ':', err);
                    if (n >= 3) {
                        if (!src.optional) failed.push(src.title);
                        return;
                    }
                    dropRenderer();
                    return new Promise(function (resolve) { setTimeout(resolve, 250 * n); }).then(function () { return attempt(n + 1); });
                });
            }
            return attempt(1);
        }
    });
    chain.then(function () {
        setLoading(false);
        if (closed) return;
        const hasFaces = items.some(function (it) { return /^f/.test(it.id); });
        busyEl.textContent = opts.wallsOnly && !hasFaces
            ? (t.wallsOnly || 'Muro 3D: solo capturas. Para las vistas de caras, pulsa Encofrar y vuelve a generar el plano')
            : (items.length ? '' : (t.empty || 'No hay vistas'));
        busyEl.hidden = !busyEl.textContent;
        if (failed.length) {
            console.error('[plano de montaje] vistas sin pintar:', failed);
            notify(fmt(t.renderFailed || 'No se pudieron pintar {0} vistas: {1}. Cierra y vuelve a pulsar Generar PDF', [failed.length, failed.join(', ')]));
        }
        // Después de las vistas, los detalles y leyendas (las que ya estuvieran en la hoja vuelven a salir).
        loadAttachments('detail').then(function () { return loadAttachments('legend'); });
    }).catch(function (err) {
        // Un fallo inesperado no deja la lista vacía y el cargador puesto: se avisa y sigue lo que haya salido.
        console.error('[plano de montaje] miniaturas:', err);
        setLoading(false);
        if (closed) return;
        busyEl.textContent = items.length ? '' : (t.empty || 'No hay vistas');
        busyEl.hidden = !busyEl.textContent;
        paintList();
        notify(fmt(t.renderFailed || 'No se pudieron pintar {0} vistas: {1}. Cierra y vuelve a pulsar Generar PDF', [1, (err && err.message) || '?']));
        loadAttachments('detail').then(function () { return loadAttachments('legend'); });
    });

    /* ---------- detalles y leyendas (globales) ---------- */
    const attachState = { detail: '', legend: '' };
    const attachLoaded = new Set();
    const att = opts.attachments || null;
    if (!att) TABS.forEach(function (tab) { if (tab.kind) tabBtns[tab.id].disabled = true; });

    function setAttachMsg(kind, text) {
        attachState[kind] = text || '';
        if (tabOf(activeTab).kind === kind) tabMsg.textContent = attachState[kind];
    }

    /** Pasa el documento a imagen(es) y lo añade a su pestaña. */
    function addAttachment(a) {
        if (closed || attachLoaded.has(a.id)) return Promise.resolve();
        attachLoaded.add(a.id);
        const group = a.kind === 'detail' ? 'details' : 'legends';
        const one = function (img) { return [Object.assign({ page: 1, pages: 1 }, img)]; };
        const pages = a.kind === 'detail'
            ? renderPdfPages(a, att.libs)
            : (a.html != null ? renderHtmlText(a.html, att.libs).then(one) : renderDocx(a, att.libs).then(one));
        return pages.then(function (list) {
            if (closed) return;
            list.forEach(function (p) {
                const item = {
                    id: attachmentItemId(a, p.page),
                    title: attachmentItemTitle(a, p.page, p.pages),
                    noScale: true,
                    dataUrl: p.dataUrl,
                    realWidthMm: p.width,
                    realHeightMm: p.height,
                    built: null,
                    variants: {},
                    group: group,
                    attId: a.id,
                    attName: a.name,
                    attHtml: a.html != null ? a.html : null,
                };
                items.push(item);
                byId.set(item.id, item);
            });
            paintList();
            draw();
        }).catch(function (err) {
            attachLoaded.delete(a.id);
            notify(a.name + ': ' + ((err && err.message) || 'error'));
        });
    }

    function loadAttachments(kind) {
        if (!att || closed) return Promise.resolve();
        const base = kind === 'detail' ? (t.detailsLoading || 'Cargando detalles…') : (t.legendsLoading || 'Cargando leyendas…');
        function progress(text) {
            attachLoading[kind] = text;
            if (tabOf(activeTab).kind === kind) paintList();
        }
        progress(base);
        return listAttachments(att.listUrl + (att.listUrl.indexOf('?') >= 0 ? '&' : '?') + 'kind=' + kind)
            .then(function (rows) {
                let chain2 = Promise.resolve();
                rows.forEach(function (a, i) {
                    chain2 = chain2.then(function () {
                        progress(base + ' ' + (i + 1) + '/' + rows.length);
                        return addAttachment(a);
                    });
                });
                return chain2.then(function () { setAttachMsg(kind, ''); });
            })
            .catch(function (err) { setAttachMsg(kind, (err && err.message) || 'Error'); })
            .then(function () { progress(null); });
    }

    attachBtn.addEventListener('click', function () {
        if (tabOf(activeTab).write) { openTextEditor(0, '', ''); return; }
        attachInput.value = '';
        attachInput.click();
    });

    /* Editor de leyendas de texto: negrita, cursiva, subrayado, tamaño, alineación / justificado y listas. */
    const textPanel = el('div', 'd2-sheet__textpanel');
    textPanel.hidden = true;
    textPanel.appendChild(el('div', 'd2-sheet__stamptitle', t.textTitle || 'Texto de la leyenda'));
    const textName = el('input', 'form-control form-control-sm mb-2');
    textName.type = 'text';
    textName.maxLength = 500;
    textName.placeholder = t.textName || 'Nombre';
    textPanel.appendChild(textName);
    const textBar = el('div', 'btn-group btn-group-sm mb-2 flex-wrap d2-sheet__textbar');
    [
        ['bold', '<strong>B</strong>', t.bold || 'Negrita'],
        ['italic', '<em>I</em>', t.italic || 'Cursiva'],
        ['underline', '<u>U</u>', t.underline || 'Subrayado'],
        ['justifyLeft', '<i class="icon-base ri ri-align-left"></i>', t.alignLeft || 'Izquierda'],
        ['justifyCenter', '<i class="icon-base ri ri-align-center"></i>', t.alignCenter || 'Centrar'],
        ['justifyRight', '<i class="icon-base ri ri-align-right"></i>', t.alignRight || 'Derecha'],
        ['justifyFull', '<i class="icon-base ri ri-align-justify"></i>', t.alignJustify || 'Justificar'],
        ['insertUnorderedList', '<i class="icon-base ri ri-list-unordered"></i>', t.listBullets || 'Lista'],
        ['insertOrderedList', '<i class="icon-base ri ri-list-ordered"></i>', t.listNumbers || 'Lista numerada'],
    ].forEach(function (b) {
        const btn = el('button', 'btn btn-outline-secondary');
        btn.type = 'button';
        btn.innerHTML = b[1];
        btn.title = b[2];
        btn.setAttribute('data-cmd', b[0]);
        textBar.appendChild(btn);
    });
    const sizeSel = el('select', 'form-select form-select-sm d2-sheet__textsize');
    sizeSel.title = t.fontSize || 'Tamaño de letra';
    [['', t.fontSize || 'Tamaño'], ['2', t.sizeSmall || 'Pequeño'], ['3', t.sizeNormal || 'Normal'], ['4', t.sizeMedium || 'Mediano'], ['5', t.sizeLarge || 'Grande'], ['6', t.sizeHuge || 'Muy grande']].forEach(function (o) {
        const opt = el('option', '', o[1]);
        opt.value = o[0];
        sizeSel.appendChild(opt);
    });
    textBar.appendChild(sizeSel);
    textPanel.appendChild(textBar);
    const textSurface = el('div', 'form-control d2-sheet__textsurface');
    textSurface.contentEditable = 'true';
    textPanel.appendChild(textSurface);
    const textActions = el('div', 'd2-sheet__stampactions');
    const textCancel = el('button', 'btn btn-sm btn-outline-secondary', t.cancel || 'Cancelar');
    textCancel.type = 'button';
    const textSave = el('button', 'btn btn-sm btn-primary', t.save || 'Guardar');
    textSave.type = 'button';
    textActions.appendChild(textCancel);
    textActions.appendChild(textSave);
    textPanel.appendChild(textActions);
    root.appendChild(textPanel);
    let textEditingId = 0;
    textBar.addEventListener('mousedown', function (ev) { if (ev.target.closest('[data-cmd]')) ev.preventDefault(); });
    textBar.addEventListener('click', function (ev) {
        const b = ev.target.closest('[data-cmd]');
        if (!b) return;
        textSurface.focus();
        document.execCommand(b.getAttribute('data-cmd'), false, null);
    });
    sizeSel.addEventListener('change', function () {
        if (!sizeSel.value) return;
        textSurface.focus();
        document.execCommand('fontSize', false, sizeSel.value);
        sizeSel.value = '';
    });
    function openTextEditor(id, name, html) {
        if (!att || !att.legendTextUrl) return;
        textEditingId = id || 0;
        textName.value = name || '';
        textSurface.innerHTML = html || '';
        textPanel.hidden = false;
        textSurface.focus();
    }
    textCancel.addEventListener('click', function () { textPanel.hidden = true; });
    textSave.addEventListener('click', function () {
        textSave.disabled = true;
        saveLegendText(att.legendTextUrl, textEditingId, textName.value.trim(), textSurface.innerHTML)
            .then(function (row) {
                textPanel.hidden = true;
                // Al editar, la imagen anterior se quita y se pinta de nuevo (en la hoja sigue en su sitio).
                for (let i = items.length - 1; i >= 0; i--) {
                    if (items[i].attId !== row.id) continue;
                    byId.delete(items[i].id);
                    items.splice(i, 1);
                }
                attachLoaded.delete(row.id);
                return setLoading(true, t.rendering || 'Pintando la vista…').then(function () { return addAttachment(row); });
            })
            .catch(function (err) { notify((err && err.message) || (t.textSaveFailed || 'No se pudo guardar el texto')); })
            .then(function () {
                setLoading(false);
                textSave.disabled = false;
            });
    });
    attachInput.addEventListener('change', function () {
        const tab = tabOf(activeTab);
        const files = Array.prototype.slice.call(attachInput.files || []);
        if (!tab.kind || !files.length || !att) return;
        attachBtn.disabled = true;
        setLoading(true, t.attachUploading || 'Subiendo documento…').then(function () {
            let chain3 = Promise.resolve();
            files.forEach(function (file) {
                chain3 = chain3.then(function () {
                    return uploadAttachment(att.uploadUrl, tab.kind, file)
                        .then(function (a) { return addAttachment(a); })
                        .catch(function (err) { notify(file.name + ': ' + ((err && err.message) || 'error')); });
                });
            });
            return chain3;
        }).then(function () {
            setLoading(false);
            attachBtn.disabled = false;
        });
    });

    /** Borra el documento del servidor (todos los diseños) y lo quita de la hoja. */
    function removeAttachment(attId, name) {
        if (!att) return;
        if (!window.confirm(fmt(t.deleteAttachmentConfirm || '¿Borrar «{0}»? Desaparece de todos los diseños.', [name]))) return;
        deleteAttachment(att.deleteUrl, attId).then(function () {
            for (let i = items.length - 1; i >= 0; i--) {
                if (items[i].attId !== attId) continue;
                byId.delete(items[i].id);
                delete store.placed[items[i].id];
                items.splice(i, 1);
            }
            attachLoaded.delete(attId);
            save();
            draw();
            paintList();
        }).catch(function (err) { notify((err && err.message) || 'Error'); });
    }

    setTab('views');
    return { close: close };
}
