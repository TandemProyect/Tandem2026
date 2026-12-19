/* Visor de vistas del plano de montaje: node Scripts/Desing2/desing2-assembly-plan.test.mjs (desde Desing/). */
import { register } from 'node:module';

const imports = {
    three: new URL('../Design/build/three.module.js', import.meta.url).href,
    '@masterarticles/STLLoader': new URL('../Design/jsm/loaders/STLLoader.js', import.meta.url).href,
};
register('data:text/javascript,' + encodeURIComponent(
    'const m = ' + JSON.stringify(imports) + ';' +
    'export async function resolve(s, c, n) { return m[s] ? { url: m[s], shortCircuit: true } : n(s, c); }'
));

globalThis.window = globalThis;
globalThis.document = { readyState: 'complete', getElementById: function () { return null; } };

const THREE = await import('three');
const { assemblyFaceMatrix } = await import('./desing2-assembly-view-frame.js');
const { assemblyDimChains, formatMeters } = await import('./desing2-assembly-view-dims.js');
const { buildFaceGroup, applyAssemblyColors, materialCountItemsFromViews, fallbackMaterialCountRows } = await import('./desing2-assembly-plan.js');

let failed = 0;
function check(name, ok, info) {
    if (!ok) {
        failed++;
        console.log('FALLA ' + name + (info != null ? ': ' + info : ''));
    }
}
function near(a, b) {
    return Math.abs(a - b) < 1e-6;
}
function at(m, x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(m);
}
function labels(list) {
    return (list || []).map(function (s) { return s.label; }).join(' ');
}

/* ---------- textos y cadenas de cotas ---------- */
check('0,6m', formatMeters(600) === '0,6m', formatMeters(600));
check('2,11m', formatMeters(2110) === '2,11m', formatMeters(2110));
check('0,43m', formatMeters(430) === '0,43m', formatMeters(430));

/* Como el plano de referencia: 0,6 0,9 0,9 0,9 0,9 0,6 0,6 en dos filas de 2,70 (medidas con 1-2 mm de holgura). */
const widths = [600, 900, 900, 900, 900, 600, 600];
const ref = [];
let x = 0;
for (let r = 0; r < 2; r++) {
    x = 0;
    for (let i = 0; i < widths.length; i++) {
        ref.push({ x0: x + 1, x1: x + widths[i] - 1, y0: r * 2700 + 1, y1: (r + 1) * 2700 - 1, nominalW: widths[i], nominalH: 2700 });
        x += widths[i];
    }
}
const refChains = assemblyDimChains(ref, x);
check('cadena de paneles', labels(refChains.horizontal) === '0,6m 0,9m 0,9m 0,9m 0,9m 0,6m 0,6m', labels(refChains.horizontal));
check('largo total', refChains.total.label === '5,4m' && near(refChains.total.to, 5400), refChains.total.label);
check('alturas 2,7 + 2,7', labels(refChains.vertical) === '2,7m 2,7m', labels(refChains.vertical));
check('altura total 5,4', refChains.verticalTotal && refChains.verticalTotal.label === '5,4m');

const mixed = assemblyDimChains([
    { x0: 0, x1: 602, y0: 0, y1: 2700, nominalW: 600, nominalH: 2700 },
    { x0: 602, x1: 752, y0: 0, y1: 2700, filler: true },
    { x0: 752, x1: 1499, y0: 0, y1: 2700 },
    { x0: 0, x1: 2700, y0: 2700, y1: 3300, nominalW: 600, nominalH: 2700, lying: true },
], 1500);
check('borde: remate entre paneles y medida sin maestro', labels(mixed.horizontal) === '0,6m 0,15m 0,745m', labels(mixed.horizontal));
check('borde: tumbado arriba no entra en la cadena de abajo; su alto es 0,6', labels(mixed.vertical) === '2,7m 0,6m', labels(mixed.vertical));
check('borde: sin paneles solo el largo total', assemblyDimChains([], 2110).horizontal.length === 0 && assemblyDimChains([], 2110).total.label === '2,11m');

/* ---------- matriz: planta → cara vista de frente ---------- */
const view = {
    FaceId: 1, FaceName: 'F-1 Exterior', WallId: '4',
    P1X: 2400, P1Z: -15140, P2X: 2400, P2Z: -17250, BaseY: 0,
    LengthMm: 2110, HeightMm: 2700, UX: 0, UZ: -1, NX: 1, NZ: 0,
    Elements: [
        { ArticleId: 1, Code: '27604207', X: 2400, Y: 0, Z: -15740, RotationZ: 90, LocalX: 600, LocalY: 0, Depth: 0, IsPanel: true, NominalWidthMm: 600, NominalHeightMm: 2700, Color: '#FF0000' },
        { ArticleId: 2, Code: '10443020', X: 2520, Y: 550, Z: -15783.714, RotationZ: 0, LocalX: 643.714, LocalY: 550, Depth: 120 },
        { ArticleId: 3, Code: '10443020', X: 2520, Y: 550, Z: -15783.714, RotationZ: 0, LocalX: 643.714, LocalY: 550, Depth: 120 },
        { ArticleId: 4, Code: '10004220', X: 2360, Y: 2250, Z: -17370, RotationZ: 0, LocalX: 2230, LocalY: 2250, Depth: -40 },
        { ArticleId: 5, Code: 'SIN_STL', X: 2400, Y: 0, Z: -16000, RotationZ: 0, LocalX: 860, LocalY: 0, Depth: 0 },
    ],
};
const m = assemblyFaceMatrix(THREE, view);
const p2 = at(m, 2400, 0, -17250);
check('P1 en el origen', near(at(m, 2400, 0, -15140).length(), 0));
check('P2 a la derecha', near(p2.x, 2110) && near(p2.z, 0));
check('delante de la cara = +Z', near(at(m, 2520, 0, -15140).z, 120));
const scale = new THREE.Vector3();
m.decompose(new THREE.Vector3(), new THREE.Quaternion(), scale);
check('sin espejo ni escala', near(scale.x, 1) && near(scale.y, 1) && near(scale.z, 1));

/* ---------- montaje de la vista ---------- */
function scenePiece(code, el, extra, size, hex) {
    const g = new THREE.Group();
    g.position.set(el.X, el.Y, el.Z);
    g.rotation.y = el.RotationZ * Math.PI / 180;
    g.userData = Object.assign({ maStlAtk60Element: true, maStlAtk60ElementCode: code }, extra || {});
    const s = size || [10, 10, 10];
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[1], s[2]), new THREE.MeshLambertMaterial({ color: hex != null ? hex : 0xefb608 }));
    mesh.position.set(0, s[1] / 2, 0);
    g.add(mesh);
    return g;
}
const formwork = new THREE.Group();
const manual = new THREE.Group();
const els = view.Elements;
// Panel de 0,60 × 2,70 girado 90° (como en la escena): su ancho queda a lo largo de la cara (Z de escena).
formwork.add(scenePiece('PANEL_27604207_FRAME', els[0], null, [600, 2700, 10]));
formwork.add(scenePiece('PANEL_27604207', els[0], { maStlAtk60ImportPath: '/x/27604207_F.stl' }, [600, 2700, 10], 0x1a1816));
formwork.add(scenePiece('10443020', els[1]));
formwork.add(scenePiece('10443020', els[2]));
formwork.add(scenePiece('27604207', Object.assign({}, els[4], { X: els[4].X + 5 })));
const grapa = new THREE.Group();
grapa.position.set(els[3].X, els[3].Y, els[3].Z);
grapa.userData = { maStlManualWallArticle: true, maStlManualArticleId: 4 };
grapa.add(new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshLambertMaterial()));
manual.add(grapa);
window.maStlDesing2AssemblySceneGroups = function () { return { formwork: formwork, manual: manual }; };

const built = await buildFaceGroup(view);
const r = built.result;
check('3 exactas desde el encofrado (panel y dos repetidas)', r.exact === 3, JSON.stringify(r));
check('1 aproximada desde el artículo manual', r.approx === 1, JSON.stringify(r));
check('borde: sin STL ni escena → cubo rojo', r.missing === 1, JSON.stringify(r));
built.group.updateMatrixWorld(true);
const meshes = [];
built.group.children[0].traverse(function (o) { if (o.isMesh) meshes.push(o); });
check('mallas: bastidor + fenólico + 2 repetidas + grapa + cubo', meshes.length === 6, meshes.length);
check('un grupo por pieza', built.holders.length === els.length, built.holders.length);
const origins = built.holders.map(function (h) { return h.children[0]; });
for (let i = 1; i < 4; i++) {
    const e = els[i];
    const p = origins[i].getWorldPosition(new THREE.Vector3());
    const lift = i < 3 ? 5 : 0; // las piezas falsas del encofrado llevan la malla 5 mm por encima de su origen
    check('pieza ' + e.ArticleId + ' en su LocalX / LocalY / Depth', near(p.x, e.LocalX) && near(p.y, e.LocalY + lift) && near(p.z, e.Depth));
}
check('material propio: no toca la escena', meshes[0].material !== formwork.children[0].children[0].material);
check('cotas: el panel de 0,60 entra en la cadena', labels(built.chains.horizontal) === '0,6m', labels(built.chains.horizontal));
check('cotas: largo total de la cara', built.chains.total.label === '2,11m', built.chains.total.label);
check('cotas: altura del panel', labels(built.chains.vertical) === '2,7m', labels(built.chains.vertical));
const face = built.group.children[1];
face.geometry.computeBoundingBox();
const bb = face.geometry.boundingBox;
check('cara de largo × alto, 2 mm detrás', near(bb.min.x, 0) && near(bb.max.x, 2110) && near(bb.max.y, 2700) && near(bb.min.z, -2));
let ground = null;
built.group.traverse(function (o) { if (o.userData && o.userData.assemblyGround) ground = o; });
const gb = ground ? new THREE.Box3().setFromObject(ground) : null;
check('línea de tierra bajo la cara y más larga que ella', gb && near(gb.max.y, 0) && gb.min.x < 0 && gb.max.x > 2110);

/* ---------- modo colores ---------- */
const panelFrame = built.holders[0].children.find(function (c) { return c.userData.assemblyPart === 'frame'; });
const panelPhenolic = built.holders[0].children.find(function (c) { return c.userData.assemblyPart === 'phenolic'; });
check('colores: pinta el bastidor de 1 panel', applyAssemblyColors(built.holders, true) === 1);
check('colores: bastidor con el color del maestro', panelFrame.material.color.getHex() === 0xff0000, panelFrame.material.color.getHexString());
check('colores: el fenólico no cambia', panelPhenolic.material.color.getHex() === 0x1a1816, panelPhenolic.material.color.getHexString());
applyAssemblyColors(built.holders, false);
check('colores: al quitarlo vuelve al color de origen', panelFrame.material.color.getHex() === 0xefb608, panelFrame.material.color.getHexString());

const emptyView = await buildFaceGroup(Object.assign({}, view, { Elements: [] }));
check('borde: vista sin piezas = solo la cara', emptyView.holders.length === 0 && emptyView.chains.horizontal.length === 0);

/* ---------- PDF a escala ---------- */
const { paperSizeMm, pixelsPerMm, viewPdfDefinition, pdfFileName } = await import('./desing2-assembly-view-pdf.js');
const p50 = paperSizeMm(5400, 2700, 50);
check('escala 1:50: 5,4 × 2,7 m = 108 × 54 mm de papel', near(p50.width, 108) && near(p50.height, 54), p50.width + 'x' + p50.height);
check('escala 1:20: 3 m = 150 mm', near(paperSizeMm(3000, 0, 20).width, 150));
check('borde: escala no válida usa 1:50', near(paperSizeMm(5000, 0, 0).width, 100));
check('8 px/mm en papel normal', pixelsPerMm(400, 200) === 8);
check('borde: dibujo enorme baja a 8192 px de lado', near(pixelsPerMm(2000, 500) * 2000, 8192));
const pdf = viewPdfDefinition({ dataUrl: 'data:image/png;base64,AA', paperWidthMm: 108, paperHeightMm: 54 }, 'F-1 Exterior', 50, {});
const ptMm = 72 / 25.4;
check('PDF: la imagen mide en papel lo que dice la escala', near(pdf.content[0].width, 108 * ptMm) && near(pdf.content[0].height, 54 * ptMm));
check('PDF: barra de 1 m = 20 mm a 1:50', near(pdf.content[2].columns[0].canvas[0].w * 2, 20 * ptMm));
check('PDF: rótulo con la escala', pdf.content[1].columns[1].text === 'Escala 1:50');
check('PDF: página = dibujo + márgenes', near(pdf.pageSize.width, (108 + 20) * ptMm));
check('nombre de archivo sin tildes ni espacios', pdfFileName(40021, 'Planta muros · F-1', 50) === 'Plano-montaje-40021-Planta-muros-F-1-1-50.pdf', pdfFileName(40021, 'Planta muros · F-1', 50));

/* ---------- plano general A0–A3 ---------- */
const S = await import('./desing2-assembly-sheet.js');
const a3 = S.sheetLayout('A3');
const a0 = S.sheetLayout('A0');
check('A3 apaisado 420 × 297', a3.width === 420 && a3.height === 297);
check('A0 apaisado 1189 × 841', a0.width === 1189 && a0.height === 841);
check('borde: papel desconocido = A1', S.sheetLayout('A9').key === 'A1');
check('A4 apaisado 297 × 210', S.sheetLayout('A4').width === 297 && S.sheetLayout('A4').height === 210);
const dropped = S.dropPosition(200, 150, { width: 108, height: 70 });
check('soltar: la vista queda centrada en el cursor', near(dropped.x, 146) && near(dropped.y, 115));
const sigFace = { FaceId: 1, P1X: 0, P1Z: 150, P2X: 3000, P2Z: 150, LengthMm: 3000, HeightMm: 2700, Elements: [{ Code: 'P60', X: 300, Y: 0, Z: 150 }, { Code: 'P90', X: 1050, Y: 0, Z: 150 }] };
const sigA = S.designSignature([sigFace]);
check('huella: igual con las piezas en otro orden', sigA === S.designSignature([Object.assign({}, sigFace, { Elements: sigFace.Elements.slice().reverse() })]));
check('huella: cambia si el muro se alarga', sigA !== S.designSignature([Object.assign({}, sigFace, { P2X: 3600, LengthMm: 3600 })]));
check('huella: cambia si se mueve un panel', sigA !== S.designSignature([Object.assign({}, sigFace, { Elements: [{ Code: 'P60', X: 310, Y: 0, Z: 150 }, sigFace.Elements[1]] })]));
check('borde: huella sin vistas', S.designSignature([]) === S.designSignature(null));
check('cajetín: una sola escala', S.sheetScaleText([{ scale: 50 }, { scale: 50 }, { noScale: true, scale: 20 }], 'Varias') === '1/50');
check('cajetín: escalas distintas = Varias', S.sheetScaleText([{ scale: 50 }, { scale: 20 }], 'Varias') === 'Varias');
check('borde: cajetín sin vistas a escala = -', S.sheetScaleText([{ noScale: true }], 'Varias') === '-');
const mixedDoc = S.sheetPdfDefinition({
    layout: S.sheetLayout('A1'), scale: 50, texts: { various: 'Varias' }, designId: 1, date: '',
    items: [
        { title: 'F-1', dataUrl: 'x', x: 30, y: 30, width: 108, height: 70, scale: 50 },
        { title: 'F-2', dataUrl: 'x', x: 200, y: 30, width: 270, height: 175, scale: 20 },
    ],
});
const captions = mixedDoc.content.filter(function (c) { return Array.isArray(c.text); }).map(function (c) { return c.text[1]; });
check('PDF: cada vista con su escala en el rótulo', captions[0] === 'F-1  ·  1/50' && captions[1] === 'F-2  ·  1/20', JSON.stringify(captions));
check('dibujo a la izquierda de la columna', a3.draw.x + a3.draw.w < a3.column.x && a3.block.y + a3.block.h <= a3.frame.y + a3.frame.h + 1e-9);
const faces4 = [1, 2, 3, 4].map(function (i) { return { id: 'f' + i, realWidthMm: 5400, realHeightMm: 3500 }; });
const at50 = S.autoLayout(faces4, a3, 50);
check('1:50 en A3: cara de 5,4 m = 108 mm', near(at50[0].width, 108) && near(at50[0].height, 70));
check('1:50 en A3: caben las 4', at50.every(function (p) { return p.inside && S.placedInside(p, a3); }));
check('1:50 en A3: dos en la primera fila', near(at50[1].y, at50[0].y) && at50[1].x > at50[0].x + 108);
const at20 = S.autoLayout(faces4, a3, 20);
check('1:20 en A3: no caben todas y las de fuera quedan a la derecha de la hoja', at20.some(function (p) { return !p.inside && p.x > a3.width; }));
check('ajustar escala elige 1:50 en A3 y 1:20 en A0', S.fitScale(faces4, a3) === 50 && S.fitScale(faces4, a0) === 20, S.fitScale(faces4, a3) + ' ' + S.fitScale(faces4, a0));
check('borde: muro enorme usa la escala mayor', S.fitScale([{ id: 'x', realWidthMm: 900000, realHeightMm: 3000 }], a3) === 200);
const persp = S.itemPaperSize({ realWidthMm: 10000, realHeightMm: 5000, noScale: true }, 50, a3.draw);
check('perspectiva sin escala: 40 % del ancho de dibujo', near(persp.width, a3.draw.w * 0.4));
const legendRows = S.panelLegend([
    { Elements: [{ IsPanel: true, NominalWidthMm: 600, NominalHeightMm: 2700, Color: 'FF0000', X: 1, Y: 0, Z: 0, Code: 'P60' }, { IsPanel: true, NominalWidthMm: 900, NominalHeightMm: 2700, X: 2, Y: 0, Z: 0, Code: 'P90' }, { Code: 'TIE', X: 0, Y: 0, Z: 0 }] },
    { Elements: [{ IsPanel: true, NominalWidthMm: 600, NominalHeightMm: 2700, Color: 'FF0000', X: 1, Y: 0, Z: 0, Code: 'P60' }, { IsPanel: true, NominalWidthMm: 600, NominalHeightMm: 2700, X: 5, Y: 0, Z: 0, Code: 'P60' }] },
]);
check('leyenda: sin repetir piezas de dos caras', legendRows.length === 2 && legendRows.find(function (r) { return r.widthCm === 60; }).count === 2, JSON.stringify(legendRows));
check('leyenda: color del maestro', legendRows.find(function (r) { return r.widthCm === 60; }).color === '#ff0000');
const sheetDoc = S.sheetPdfDefinition({
    layout: a3, scale: 50, legend: legendRows, designId: 40021, date: '01/12/2026', texts: {},
    items: [Object.assign({ title: 'F-1', dataUrl: 'data:image/png;base64,AA' }, at50[0]), { title: 'fuera', dataUrl: 'data:image/png;base64,AA', x: 500, y: 10, width: 50, height: 50 }],
});
const imgs = sheetDoc.content.filter(function (c) { return c.image; });
check('PDF hoja: tamaño A3 real', near(sheetDoc.pageSize.width, 420 * ptMm) && near(sheetDoc.pageSize.height, 297 * ptMm));
check('PDF hoja: solo entran las vistas de dentro, en su sitio y a escala', imgs.length === 1 && near(imgs[0].absolutePosition.x, at50[0].x * ptMm) && near(imgs[0].width, 108 * ptMm));

/* ---------- recuentos del plano ---------- */
const countViews = [
    {
        Elements: [
            { ArticleId: 1, Code: 'PANEL_27604207_FRAME', Name: 'Panel 60x270', UnitWeight: 42, UnitMts2: 1.62 },
            { ArticleId: 2, Code: '10443020', Name: 'Grapa', UnitWeight: 3, UnitMts2: 0.1 },
            { Code: 'REMATE-150', X: 500, Y: 0, Z: 1000 },
        ],
    },
    {
        Elements: [
            { ArticleId: 1, Code: 'PANEL_27604207_FRAME', Name: 'Panel 60x270', UnitWeight: 42, UnitMts2: 1.62 },
            { ArticleId: 3, Code: '10443020', Name: 'Grapa', UnitWeight: 3, UnitMts2: 0.1 },
            { Code: 'REMATE-150', X: 500, Y: 0, Z: 1000 },
        ],
    },
];
const countItems = materialCountItemsFromViews(countViews);
const itemPanel = countItems.find(function (r) { return /27604207/i.test(r.code); });
const itemGrapa = countItems.find(function (r) { return String(r.code || '') === '10443020'; });
const itemRemate = countItems.find(function (r) { return /REMATE/i.test(r.code); });
check('recuento: no duplica pasantes ni piezas repetidas entre caras', countItems.length === 3 &&
    itemPanel && itemPanel.qty === 1 &&
    itemGrapa && itemGrapa.qty === 2 &&
    itemRemate && itemRemate.qty === 1, JSON.stringify(countItems));
const countRows = fallbackMaterialCountRows(countViews);
const rowPanel = countRows.find(function (r) { return /27604207/i.test(r.code); });
const rowGrapa = countRows.find(function (r) { return String(r.code || '') === '10443020'; });
const rowRemate = countRows.find(function (r) { return /REMATE/i.test(r.code); });
check('recuento: totales por fila (qty × peso y qty × m2)', rowPanel && near(rowPanel.totalWeight, 42) && near(rowPanel.totalMts2, 1.62) &&
    rowGrapa && near(rowGrapa.totalWeight, 6) && near(rowGrapa.totalMts2, 0.2) &&
    rowRemate && near(rowRemate.totalWeight, 0) && near(rowRemate.totalMts2, 0), JSON.stringify(countRows));

/* ---------- sello (cajetín) ---------- */
const a1 = S.sheetLayout('A1');
const stampFull = S.stampDrawing(a1.block, {
    client: 'SACEEM', jobside: 'SHOPPING', sector: 'NÚCLEO C', system: 'PANELES ATK60', date: '05/12/2026', scale: '1/50',
    offerNumber: '88219', planNumber: '1', revision: '0', logoBack: '#FFC000', logo: { w: 400, h: 100 },
    addressHtml: '<i>Palladium S.A.</i><div>Calle 1</div><div>Tel.: 2222</div><div>E-mail: a@b.c</div><div>5</div><div>6</div><div>sobra</div>',
}, {});
const stampTexts = stampFull.filter(function (p) { return p.t === 'text'; }).map(function (p) { return p.text; });
check('sello: cliente, obra, sector, sistema, nº oferta', ['SACEEM', 'SHOPPING', 'NÚCLEO C', 'PANELES ATK60', '88219', 'CONSTRUCCIÓN'].every(function (s) { return stampTexts.indexOf(s) >= 0; }), JSON.stringify(stampTexts));
const inBlock = stampFull.every(function (p) {
    const ys = p.t === 'line' ? [p.y1, p.y2] : [p.y, p.y + (p.h || p.size * 1.2)];
    return ys.every(function (y) { return y >= a1.block.y - 1e-6 && y <= a1.block.y + a1.block.h + 1e-6; });
});
check('sello: todo dentro del cajetín', inBlock);
const logo = stampFull.find(function (p) { return p.t === 'image'; });
check('sello: logo centrado y sin deformar', logo && near(logo.w / logo.h, 4) && near(logo.x + logo.w / 2, a1.block.x + a1.block.w / 2));
check('borde: pie como mucho 6 líneas', stampTexts.indexOf('sobra') < 0 && stampTexts.indexOf('6') >= 0 && stampTexts.indexOf('E-mail: a@b.c') >= 0);
const firstFoot = stampFull.find(function (p) { return p.text === 'Palladium S.A.'; });
check('sello: el pie conserva la cursiva', firstFoot && firstFoot.runs[0].italic === true && firstFoot.runs[0].bold === false);
const parsed = S.stampHtmlLines('Calle <b>Uno</b>&nbsp;4592<div style="text-align: center;"><u>Tel.</u> 2222</div><div><br></div><div><strong><em>web</em></strong></div>');
check('pie: líneas por div y texto suelto inicial', parsed.length === 4 && parsed[0].runs.map(function (r) { return r.text; }).join('') === 'Calle Uno 4592', JSON.stringify(parsed));
check('pie: negrita, subrayado y alineación centrada', parsed[0].runs[1].bold && parsed[1].align === 'center' && parsed[1].runs[0].underline && !parsed[1].runs[1].underline);
check('pie: strong + em = negrita y cursiva', parsed[3].runs[0].bold && parsed[3].runs[0].italic);
check('borde: pie vacío = sin líneas', S.stampHtmlLines('').length === 0 && S.stampHtmlLines(null).length === 0);
const stampEmpty = S.stampDrawing(a1.block, {}, {});
check('borde: sin datos, guiones y sin logo ni fondo', stampEmpty.every(function (p) { return p.t !== 'image' && p.t !== 'rect'; }) &&
    stampEmpty.filter(function (p) { return p.t === 'text' && p.text === '-'; }).length === 9);
check('A4: el sello cabe en la hoja', S.sheetLayout('A4').block.h > 40 && S.sheetLayout('A4').legend.h > 40);

/* ---------- varios planos (páginas) ---------- */
const legacy = S.normalizePages({ paper: 'A3', placed: { f1: { x: 1, y: 2 } } });
check('hoja antigua = plano 1 con su formato y vistas', legacy.pages.length === 1 && legacy.page === 0 && legacy.pages[0].paper === 'A3' && legacy.pages[0].placed.f1);
check('borde: store vacío = un plano A1', S.normalizePages(null).pages.length === 1 && S.normalizePages({}).pages[0].paper === 'A1');
check('borde: página guardada fuera de rango = la primera', S.normalizePages({ pages: [{ paper: 'A2', placed: {} }], page: 7 }).page === 0);
const pg = [{ paper: 'A1', placed: { f1: {} } }];
const second = S.addPage(pg, 'A2');
check('nuevo plano vacío al final con el formato dado', second === 1 && pg[1].paper === 'A2' && Object.keys(pg[1].placed).length === 0);
pg[1].placed.f1 = {};
check('vista en otro plano', S.pagesWithItem(pg, 'f1', 0).join() === '2' && S.pagesWithItem(pg, 'f1', 1).join() === '1');
check('borrar el último plano deja activo el anterior', S.removePage(pg, 1) === 0 && pg.length === 1);
check('borde: no se borra el único plano', S.removePage(pg, 0) === 0 && pg.length === 1);

/* ---------- vistas 3D capturadas ---------- */
const C = await import('./desing2-assembly-captures.js');
check('primera captura: Vista 3D 1', C.nextCaptureName([], 'Vista 3D') === 'Vista 3D 1');
check('borde: sigue al número más alto aunque se borren', C.nextCaptureName([{ name: 'Vista 3D 1' }, { name: 'Vista 3D 4' }, { name: 'Otra 9' }], 'Vista 3D') === 'Vista 3D 5');
const wide = C.capturePdfDefinition({ name: 'Vista 3D 1', dataUrl: 'x', width: 2400, height: 1200 }, {}, 'A4');
check('captura ancha en A4: ocupa los 277 mm útiles', near(wide.content[0].width, 277 * ptMm) && near(wide.content[0].height, 138.5 * ptMm));
const tall = C.capturePdfDefinition({ name: 'Vista 3D 2', dataUrl: 'x', width: 1000, height: 2000 }, {}, 'A4');
check('borde: captura alta en A4 limitada por el alto (180 mm)', near(tall.content[0].height, 180 * ptMm) && near(tall.content[0].width, 90 * ptMm));
// Lienzo 1000 × 500 css capturado a 2000 × 1000 px.
const crop = C.windowCropRect({ x: 600, y: 400 }, { x: 100, y: 100 }, 1000, 500, 2000, 1000);
check('ventana: esquinas en cualquier orden, a px de la imagen', crop && crop.sx === 200 && crop.sy === 200 && crop.sw === 1000 && crop.sh === 600, JSON.stringify(crop));
const clipped = C.windowCropRect({ x: -50, y: -20 }, { x: 1200, y: 300 }, 1000, 500, 2000, 1000);
check('borde: ventana que sale del lienzo se recorta a él', clipped && clipped.sx === 0 && clipped.sy === 0 && clipped.sw === 2000 && clipped.sh === 600, JSON.stringify(clipped));
check('borde: dos clics casi en el mismo punto = nada', C.windowCropRect({ x: 10, y: 10 }, { x: 14, y: 300 }, 1000, 500, 2000, 1000) === null);
check('ventana pequeña: se captura más grande para que salga a 2400 px', C.captureLongFor(250, 1000, 2400, 6000) === 6000 && C.captureLongFor(800, 1000, 2400, 6000) === 3000);
check('ventana grande: mínimo 2400', C.captureLongFor(1000, 1000, 2400, 6000) === 2400);
// Lienzo de 1000 px de pantalla donde 1 px = 10 mm, capturado a 2500 px: cada px de imagen = 4 mm.
check('con escala: mm reales por px de la imagen', near(C.capturedMmPerPx(10, 1000, 2500), 4));
check('borde: sin datos de escala = 0 (sin escala)', C.capturedMmPerPx(0, 1000, 2500) === 0 && C.capturedMmPerPx(10, 0, 2500) === 0);

/* ---------- detalles y leyendas ---------- */
const A = await import('./desing2-assembly-attachments.js');
check('id de página de detalle', A.attachmentItemId({ id: 7, kind: 'detail' }, 2) === 'd7-p2');
check('id de leyenda (una imagen)', A.attachmentItemId({ id: 9, kind: 'legend' }, 1) === 'l9');
check('nombre: una página sin número', A.attachmentItemTitle({ name: 'Unión' }, 1, 1) === 'Unión');
check('nombre: varias páginas con «p. n»', A.attachmentItemTitle({ name: 'Unión' }, 3, 4) === 'Unión · p. 3');
check('A4 apaisado a 2000 px de lado largo', near(A.pdfRenderScale(842, 595, 2000) * 842, 2000));
check('borde: página sin medidas no divide por cero', Number.isFinite(A.pdfRenderScale(0, 0, 2000)));

/* ---------- DWG (DXF solo líneas y textos) ---------- */
const X = await import('./desing2-assembly-dxf.js');
const T3 = await import('three');
const cubeGroup = new T3.Group();
cubeGroup.add(new T3.Mesh(new T3.BoxGeometry(1000, 500, 100)));
const vv = X.viewVectors(T3, cubeGroup, { dir: [0, 0, 1] });
// Caja de frente: 12 aristas, las de profundidad se quedan en un punto y las de atrás coinciden con las de delante → 4.
check('vista: caja de frente = 4 aristas (sin repetidas ni de profundidad)', vv && vv.segments.length === 16, vv && vv.segments.length);
const us = vv.segments.filter(function (_n, i) { return i % 2 === 0; });
check('vista: aristas dentro del encuadre con su margen del 2 %', us.every(function (u) { return u > 0 && u < 1; }) && near(Math.min.apply(null, us), 20 / 1040, 1e-6));
check('borde: grupo vacío = null', X.viewVectors(T3, new T3.Group(), {}) === null);
const cylGroup = new T3.Group();
cylGroup.add(new T3.Mesh(new T3.CylinderGeometry(100, 100, 1000, 32)));
const cv = X.viewVectors(T3, cylGroup, { dir: [0, 0, 1] });
const cylSegs = [];
for (let i = 0; i < cv.segments.length; i += 4) cylSegs.push(cv.segments.slice(i, i + 4));
const vertical = cylSegs.filter(function (s) { return Math.abs(s[0] - s[2]) < 1e-6 && Math.abs(s[1] - s[3]) > 0.5; });
// Cilindro de frente: dos siluetas verticales (no hay aristas vivas en la superficie lisa) + tapas.
check('vista: cilindro de frente con sus 2 siluetas y sin las 32 generatrices', vertical.length === 2, vertical.length);
const A3L = S.sheetLayout('A3');
const dr = X.sheetDrawing({
    layout: A3L, scale: 50, texts: {}, date: '07/12/2026',
    items: [
        { title: 'Cara 1', x: 20, y: 20, width: 100, height: 50, scale: 50, vectors: { segments: [0, 0, 1, 1], texts: [{ u: 0.5, v: 0.5, h: 0.1, rot: 90, text: '2,40' }] } },
        { title: 'Captura', x: 150, y: 20, width: 60, height: 40, noScale: true, vectors: null },
        { title: 'Fuera', x: 5000, y: 20, width: 60, height: 40, scale: 50, vectors: null },
    ],
    legend: [{ kind: 'panel', widthCm: 60, heightCm: 270, count: 4 }],
    stamp: { client: 'Cliente Ñ', logo: { w: 2, h: 1 } },
});
const has = function (pred) { return dr.entities.some(pred); };
check('hoja: aristas de la vista a mm de papel', has(function (e) { return e.t === 'line' && e.layer === 'VISTAS' && e.x1 === 20 && e.y1 === 20 && e.x2 === 120 && e.y2 === 70; }));
check('hoja: cota como texto girado en su capa', has(function (e) { return e.t === 'text' && e.layer === 'COTAS' && e.text === '2,40' && e.rot === 90 && near(e.h, 5); }));
check('hoja: imagen = marco + su nombre como texto', has(function (e) { return e.t === 'poly' && e.layer === 'IMAGENES' && e.pts[0][0] === 150; }) && has(function (e) { return e.t === 'text' && e.text === 'Captura'; }));
check('borde: vista fuera de la hoja no sale', !has(function (e) { return e.t === 'text' && /Fuera/.test(e.text); }));
check('hoja: sello como texto (logo = texto), sin leyenda automática', has(function (e) { return e.text === 'Cliente Ñ' && e.layer === 'SELLO'; }) && has(function (e) { return e.text === 'LOGO'; }) && !has(function (e) { return e.text === 'Leyenda de paneles' || e.text === '4'; }));
const dxf = X.toDxf(dr);
check('dxf: R12 sin bloques', /AC1009/.test(dxf) && !/\r\nBLOCKS\r\n/.test(dxf) && !/\r\nINSERT\r\n/.test(dxf) && /\r\nEOF\r\n$/.test(dxf));
check('dxf: Y invertida (origen abajo)', dxf.indexOf('LINE\r\n8\r\nVISTAS\r\n10\r\n20\r\n20\r\n' + (297 - 20) + '\r\n') >= 0);
check('borde: acentos y Ñ como \\U+', X.dxfText('Ñandú\n1') === '\\U+00D1and\\U+00FA 1' && dxf.indexOf('Cliente \\U+00D1') >= 0);
console.log(failed === 0 ? 'OK desing2-assembly-plan' : 'FALLOS: ' + failed);
process.exit(failed === 0 ? 0 : 1);
