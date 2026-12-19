/**
 * US «Generar plano de montaje» — icono + visor de vistas.
 * 1. El icono pide al servidor las vistas por cara (Desing_2/GenerateAssemblyViews).
 * 2. Sale la lista de vistas (#desing2AssemblyViewsModal).
 * 3. Al elegir una, se pinta la cara y sus piezas en el visor del recuento (#desing2-article-stl,
 *    TandemCadBlockPreview.loadScene): mismas herramientas, vista frontal.
 * Las piezas se copian de la escena (pose exacta del encofrado); si no están, se pintan con su STL.
 */
import * as THREE from 'three';
import { STLLoader } from '@masterarticles/STLLoader';
import { assemblyFaceMatrix } from './desing2-assembly-view-frame.js?v=20261125a';
import { assemblyDimChains, buildAssemblyDims } from './desing2-assembly-view-dims.js?v=20261126a';
import { pieceKey, designSignature } from './desing2-assembly-sheet.js?v=20261202c';
import { openSheetEditor } from './desing2-assembly-sheet-editor.js?v=20261219b';
import { listCaptures, addCapture, deleteCapture, nextCaptureName, imageSize, windowCropRect, captureLongFor, cropDataUrl, capturedMmPerPx } from './desing2-assembly-captures.js?v=20261202b';

const FRAME_HEX = 0xefb608;
const PHENOLIC_HEX = 0x1a1816;
const PROP_HEX = 0x908f8e;
const MISSING_HEX = 0xd9534f;
const FACE_HEX = 0xbfc3c7;
const FACE_EDGE_HEX = 0x5c6670;
const POSITION_TOL_MM = 1;

const stlLoader = new STLLoader();
const geometryCache = new Map();

function attr(el, name, fallback) {
    return (el && el.getAttribute(name)) || fallback;
}

function format(template, values) {
    return String(template || '').replace(/\{(\d+)\}/g, function (all, i) {
        const v = values[Number(i)];
        return v == null ? all : String(v);
    });
}

function notify(message) {
    if (typeof window.maStlDesing2ShowSaveViewToast === 'function') {
        window.maStlDesing2ShowSaveViewToast(message);
    } else if (message) {
        window.alert(message);
    }
}

function overlay(visible, message) {
    if (typeof window.maStlDesing2SetPersistOverlay === 'function') {
        window.maStlDesing2SetPersistOverlay(visible, 'save', message);
    }
}

function designId() {
    const shell = document.getElementById('ma-stl-viewer-shell');
    const n = Number(shell ? shell.getAttribute('data-ma-stl-design-id') || '' : '');
    if (Number.isFinite(n) && n > 0) return n;
    try {
        const q = Number(new URLSearchParams(window.location.search).get('designId') || '');
        if (Number.isFinite(q) && q > 0) return q;
    } catch (_e) { /* sin query */ }
    return 0;
}

function formatDeg(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    return (Math.round(n * 1000) / 1000).toLocaleString(undefined, { maximumFractionDigits: 3 }) + '°';
}

function normCode(raw) {
    return String(raw || '').trim()
        .replace(/^PANEL_/i, '')
        .replace(/_FRAME$/i, '')
        .replace(/_PHENOLIC$/i, '')
        .toUpperCase();
}

function isGrayCode(code) {
    return /^(?:HTIPO|H0_|H03|10000221|1120100040)/i.test(normCode(code));
}

function toFinite(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
}

/**
 * Recuento para PreviewMaterialCount: una pieza física una sola vez (pasantes/esquinas salen en varias caras).
 * Devuelve [{ code, sceneCode, qty }], agrupado por código.
 */
function materialCountItemsFromViews(views) {
    const list = Array.isArray(views) ? views : [];
    const seen = new Set();
    const grouped = new Map();
    for (let v = 0; v < list.length; v++) {
        const els = Array.isArray(list[v] && list[v].Elements) ? list[v].Elements : [];
        for (let i = 0; i < els.length; i++) {
            const el = els[i] || {};
            const key = pieceKey(el, v + '-' + i);
            if (seen.has(key)) continue;
            seen.add(key);
            const sceneCode = String(el.Code || '').trim();
            if (!sceneCode) continue;
            const groupKey = normCode(sceneCode) || sceneCode.toUpperCase();
            const row = grouped.get(groupKey) || { code: sceneCode, sceneCode: sceneCode, qty: 0 };
            row.qty += 1;
            grouped.set(groupKey, row);
        }
    }
    return Array.from(grouped.values()).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); });
}

function normalizeMaterialCountRows(rows) {
    return (Array.isArray(rows) ? rows : [])
        .map(function (row) {
            const qty = Math.max(0, Math.round(toFinite(row && row.qty)));
            const unitWeight = toFinite(row && row.unitWeight);
            const unitMts2 = toFinite(row && row.unitMts2);
            return {
                code: String((row && row.code) || '').trim(),
                name: String((row && row.name) || '').trim(),
                qty: qty,
                unitWeight: unitWeight,
                totalWeight: toFinite(row && row.totalWeight) || (unitWeight * qty),
                unitMts2: unitMts2,
                totalMts2: toFinite(row && row.totalMts2) || (unitMts2 * qty),
            };
        })
        .filter(function (row) { return row.code || row.name || row.qty > 0; });
}

/**
 * Fallback local sin servidor: usa lo que traen las vistas (código/nombre y, si está, peso/m2 del elemento).
 */
function fallbackMaterialCountRows(views) {
    const list = Array.isArray(views) ? views : [];
    const seen = new Set();
    const grouped = new Map();
    for (let v = 0; v < list.length; v++) {
        const els = Array.isArray(list[v] && list[v].Elements) ? list[v].Elements : [];
        for (let i = 0; i < els.length; i++) {
            const el = els[i] || {};
            const key = pieceKey(el, v + '-' + i);
            if (seen.has(key)) continue;
            seen.add(key);
            const code = String(el.Code || '').trim();
            if (!code) continue;
            const groupKey = normCode(code) || code.toUpperCase();
            const name = String(el.Name || '').trim();
            const unitWeight = toFinite(el.UnitWeight);
            const unitMts2 = toFinite(el.UnitMts2);
            let row = grouped.get(groupKey);
            if (!row) {
                row = {
                    code: code,
                    name: name,
                    qty: 0,
                    unitWeight: unitWeight,
                    totalWeight: 0,
                    unitMts2: unitMts2,
                    totalMts2: 0,
                };
                grouped.set(groupKey, row);
            }
            row.qty += 1;
            if (!row.name && name) row.name = name;
            if (!(row.unitWeight > 0) && unitWeight > 0) row.unitWeight = unitWeight;
            if (!(row.unitMts2 > 0) && unitMts2 > 0) row.unitMts2 = unitMts2;
            row.totalWeight += row.unitWeight;
            row.totalMts2 += row.unitMts2;
        }
    }
    return Array.from(grouped.values()).sort(function (a, b) { return String(a.code).localeCompare(String(b.code)); });
}

function fetchMaterialCountRows(url, views) {
    const items = materialCountItemsFromViews(views);
    if (!url || !items.length) return Promise.resolve(fallbackMaterialCountRows(views));
    return fetch(url, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            Accept: 'application/json',
        },
        body: JSON.stringify({ items: items }),
    })
        .then(function (response) { return response.json(); })
        .then(function (data) {
            if (!data || data.ok === false) throw new Error((data && data.message) || 'material count failed');
            return normalizeMaterialCountRows(data.rows);
        })
        .catch(function () {
            return fallbackMaterialCountRows(views);
        });
}

/* ---------- piezas de la escena ---------- */

function sceneIndex() {
    const groups = typeof window.maStlDesing2AssemblySceneGroups === 'function'
        ? window.maStlDesing2AssemblySceneGroups()
        : null;
    const index = { formworkRoot: null, formwork: [], manualRoot: null, manual: new Map() };
    if (groups && groups.formwork) {
        index.formworkRoot = groups.formwork;
        groups.formwork.traverse(function (obj) {
            const ud = obj && obj.userData;
            if (!ud || (!ud.maStlAtk60Element && !ud.maStlAtk60SamplePlaced)) return;
            const pud = obj.parent && obj.parent.userData;
            if (pud && (pud.maStlAtk60Element || pud.maStlAtk60SamplePlaced)) return;
            index.formwork.push({
                obj: obj,
                code: normCode(ud.maStlAtk60ElementCode),
                phenolic: /_PHENOLIC$/i.test(String(ud.maStlAtk60ElementCode || ''))
                    || /_F\.stl$/i.test(String(ud.maStlAtk60ImportPath || '')),
                used: false,
                x: obj.position.x,
                y: obj.position.y,
                z: obj.position.z,
            });
        });
    }
    if (groups && groups.manual) {
        index.manualRoot = groups.manual;
        const kids = groups.manual.children || [];
        for (let i = 0; i < kids.length; i++) {
            const ud = kids[i] && kids[i].userData;
            if (ud && ud.maStlManualWallArticle && ud.maStlManualArticleId != null) {
                index.manual.set(String(ud.maStlManualArticleId), kids[i]);
            }
        }
    }
    return index;
}

/* Vistas listas al pintar: cada pieza lleva su F-n y la lista se lee al pulsar el icono, sin guardar el recuento. */
const ASSEMBLY_ALONG_MM = 1100;
const ASSEMBLY_FRONT_MM = 4000;
const ASSEMBLY_THROUGH_MM = 15;
let liveAssembly = null;

function resetLiveAssembly() {
    liveAssembly = null;
}

function faceFrameOf(face) {
    let nx = Number(face.nx) || 0;
    let nz = Number(face.nz) || 0;
    const nlen = Math.hypot(nx, nz) || 1;
    nx /= nlen;
    nz /= nlen;
    let p1 = face.p1;
    let p2 = face.p2;
    if (((p2.x - p1.x) * nz) + ((p2.z - p1.z) * -nx) < 0) {
        const swap = p1;
        p1 = p2;
        p2 = swap;
    }
    const length = Math.hypot(p2.x - p1.x, p2.z - p1.z) || 1;
    return {
        p1: p1,
        p2: p2,
        nx: nx,
        nz: nz,
        ux: (p2.x - p1.x) / length,
        uz: (p2.z - p1.z) / length,
        length: length,
    };
}

function holdOnFace(frame, x, z, thickness, corner) {
    const localX = ((x - frame.p1.x) * frame.ux) + ((z - frame.p1.z) * frame.uz);
    const depth = ((x - frame.p1.x) * frame.nx) + ((z - frame.p1.z) * frame.nz);
    // La esquina interior queda al otro lado del espesor; el margen de un panel recto no llega.
    const behind = (thickness > 1 ? thickness : 300) + (corner ? 400 : 60);
    if (localX < -ASSEMBLY_ALONG_MM || localX > frame.length + ASSEMBLY_ALONG_MM) return null;
    if (depth < -behind || depth > ASSEMBLY_FRONT_MM) return null;
    return { localX: localX, depth: depth };
}

function faceOwnsWall(face, wallKey) {
    if (!wallKey) return false;
    return String(face.axisId) === wallKey || String(face.wallId) === wallKey;
}

function axisDistance(face, x, z) {
    const a = face.axisP1;
    const b = face.axisP2;
    if (!a || !b) return Infinity;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz) || 1;
    return Math.abs((((x - a.x) * -dz) + ((z - a.z) * dx)) / len);
}

function elementFromScene(obj, local) {
    const ud = obj.userData || {};
    const code = ud.maStlAtk60ElementCode != null ? String(ud.maStlAtk60ElementCode) : '';
    const type = String(ud.maStlAtk60ElementType || '').toLowerCase();
    const orient = String(ud.maStlAtk60ElementOrientation || '').toLowerCase();
    return {
        Code: code,
        X: obj.position.x,
        Y: obj.position.y,
        Z: obj.position.z,
        RotationX: obj.rotation && Math.abs(obj.rotation.x) > 0.2 ? 90 : 0,
        RotationZ: obj.rotation && Number.isFinite(obj.rotation.y) ? (obj.rotation.y * 180 / Math.PI) : 0,
        IsPanel: type === 'panel' || /^panel/i.test(code),
        IsFiller: type.indexOf('filler') >= 0 || type.indexOf('wood') >= 0 || /tablon/i.test(code),
        Lying: orient.indexOf('tumbado') >= 0,
        Corner: orient.indexOf('lcorner') >= 0,
        NominalWidthMm: Number(ud.maStlAtk60PieceWidthMm) || 0,
        NominalHeightMm: Number(ud.maStlAtk60PieceHeightMm) || 0,
        Color: ud.maStlAtk60ArticleColor != null ? String(ud.maStlAtk60ArticleColor) : '',
        LocalX: local.localX,
        LocalY: obj.position.y,
        Depth: local.depth,
    };
}

function wallAngleOf(face) {
    const a = face.axisP1;
    const b = face.axisP2;
    if (!a || !b) return 0;
    let deg = Math.atan2(-(b.z - a.z), b.x - a.x) * 180 / Math.PI;
    deg = ((deg % 360) + 360) % 360;
    if (deg >= 180) deg -= 180;
    return Math.round(deg * 1000) / 1000;
}

/** Recorre el encofrado ya pintado, escribe el F-n en cada pieza y deja las vistas en memoria. */
function syncLiveFromScene() {
    const faces = typeof window.maStlDesing2AssemblyFaces === 'function' ? (window.maStlDesing2AssemblyFaces() || []) : [];
    const index = sceneIndex();
    const frames = new Map();
    const buckets = new Map();
    for (let i = 0; i < faces.length; i++) {
        const face = faces[i];
        if (!face) continue;
        frames.set(face.id, faceFrameOf(face));
        buckets.set(face.id, []);
    }
    for (let i = 0; i < index.formwork.length; i++) {
        const obj = index.formwork[i] && index.formwork[i].obj;
        if (!obj) continue;
        const ud = obj.userData || {};
        const x = obj.position.x;
        const z = obj.position.z;
        const wallKey = ud.maStlAtk60SampleWallId != null ? String(ud.maStlAtk60SampleWallId).replace(/-exit$/i, '') : '';
        const cornerPiece = String(ud.maStlAtk60ElementOrientation || '').toLowerCase().indexOf('lcorner') >= 0;
        if (cornerPiece) {
            const hits = [];
            for (let f = 0; f < faces.length; f++) {
                const frame = frames.get(faces[f].id);
                if (!frame) continue;
                const hit = holdOnFace(frame, x, z, faces[f].thicknessMm, true);
                if (!hit) continue;
                hits.push({ face: faces[f], hit: hit });
            }
            if (!hits.length) {
                ud.maStlAssemblyFaceId = 0;
                continue;
            }
            let stamp = hits[0];
            for (let h = 0; h < hits.length; h++) {
                const ownHit = faceOwnsWall(hits[h].face, wallKey);
                const stampOwn = faceOwnsWall(stamp.face, wallKey);
                if (ownHit && !stampOwn) stamp = hits[h];
                else if (ownHit === stampOwn && Math.abs(hits[h].hit.depth) < Math.abs(stamp.hit.depth)) stamp = hits[h];
            }
            ud.maStlAssemblyFaceId = stamp.face.id;
            for (let h = 0; h < hits.length; h++) {
                buckets.get(hits[h].face.id).push(elementFromScene(obj, hits[h].hit));
            }
            continue;
        }
        let chosen = null;
        function consider(face) {
            const frame = frames.get(face.id);
            if (!frame) return;
            const hit = holdOnFace(frame, x, z, face.thicknessMm, false);
            if (!hit) return;
            if (!chosen || Math.abs(hit.depth) < Math.abs(chosen.hit.depth)) chosen = { face: face, hit: hit };
        }
        for (let f = 0; f < faces.length; f++) {
            if (faceOwnsWall(faces[f], wallKey)) consider(faces[f]);
        }
        const own = !!chosen;
        if (!chosen) {
            for (let f = 0; f < faces.length; f++) consider(faces[f]);
        }
        if (!chosen) {
            ud.maStlAssemblyFaceId = 0;
            continue;
        }
        ud.maStlAssemblyFaceId = chosen.face.id;
        buckets.get(chosen.face.id).push(elementFromScene(obj, chosen.hit));
        if (own && axisDistance(chosen.face, x, z) <= ASSEMBLY_THROUGH_MM) {
            for (let f = 0; f < faces.length; f++) {
                const other = faces[f];
                if (!other || other.id === chosen.face.id || String(other.axisId) !== String(chosen.face.axisId)) continue;
                const frame = frames.get(other.id);
                const hit = frame ? holdOnFace(frame, x, z, other.thicknessMm) : null;
                if (!hit) continue;
                buckets.get(other.id).push(elementFromScene(obj, hit));
            }
        }
    }
    const views = [];
    const byId = new Map();
    for (let i = 0; i < faces.length; i++) {
        const face = faces[i];
        const frame = frames.get(face.id);
        if (!face || !frame) continue;
        const elements = (buckets.get(face.id) || []).slice().sort(function (a, b) {
            return a.LocalX - b.LocalX || a.LocalY - b.LocalY;
        });
        const side = face.side === 'interior' ? 'Interior' : 'Exterior';
        const view = {
            FaceId: face.id,
            FaceName: face.idText + ' ' + side,
            WallId: face.wallId,
            WallAngleDeg: wallAngleOf(face),
            P1X: frame.p1.x,
            P1Z: frame.p1.z,
            P2X: frame.p2.x,
            P2Z: frame.p2.z,
            NX: frame.nx,
            NZ: frame.nz,
            BaseY: 0,
            LengthMm: frame.length,
            HeightMm: face.heightMm || 2700,
            Elements: elements,
            ElementCount: elements.length,
        };
        views.push(view);
        byId.set(face.id, view);
    }
    liveAssembly = { views: views, byId: byId, pieceCount: index.formwork.length };
    return liveAssembly;
}

function readyLiveAssembly() {
    const n = sceneIndex().formwork.length;
    if (!liveAssembly || liveAssembly.pieceCount !== n) syncLiveFromScene();
    return liveAssembly;
}

window.desing2AssemblyReset = resetLiveAssembly;
window.desing2AssemblyNoteScene = syncLiveFromScene;

/** Objetos de la escena de esta pieza: uno de bastidor y, si hay, uno de fenólico. Cada objeto se usa una vez (piezas repetidas). */
function formworkMatches(index, el) {
    const code = normCode(el.Code);
    const x = Number(el.X);
    const y = Number(el.Y);
    const z = Number(el.Z);
    let main = null;
    let phenolic = null;
    for (let i = 0; i < index.formwork.length; i++) {
        const f = index.formwork[i];
        if (f.used || f.code !== code) continue;
        if (Math.abs(f.x - x) > POSITION_TOL_MM || Math.abs(f.y - y) > POSITION_TOL_MM || Math.abs(f.z - z) > POSITION_TOL_MM) continue;
        if (f.phenolic && !phenolic) phenolic = f;
        else if (!f.phenolic && !main) main = f;
        if (main && phenolic) break;
    }
    const out = [];
    if (main) {
        main.used = true;
        out.push({ obj: main.obj, phenolic: false });
    }
    if (phenolic) {
        phenolic.used = true;
        out.push({ obj: phenolic.obj, phenolic: true });
    }
    return out;
}

function ownMaterial(material) {
    if (!material) return material;
    const copy = material.clone();
    copy.clippingPlanes = [];
    copy.transparent = false;
    copy.opacity = 1;
    copy.depthWrite = true;
    copy.needsUpdate = true;
    return copy;
}

/** Fenólico = casi negro (sRGB). Sirve para piezas copiadas que traen bastidor y fenólico juntos. */
function looksPhenolic(material) {
    const m = Array.isArray(material) ? material[0] : material;
    if (!m || !m.color || typeof m.color.getHex !== 'function') return false;
    const hex = m.color.getHex();
    const lum = (((hex >> 16) & 255) * 0.299 + ((hex >> 8) & 255) * 0.587 + (hex & 255) * 0.114) / 255;
    return lum < 0.16;
}

function tagPart(mesh, part) {
    const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    mesh.userData.assemblyPart = part;
    mesh.userData.assemblyBaseHex = m && m.color && typeof m.color.getHex === 'function' ? m.color.getHex() : null;
}

/** Copia las mallas de `obj` (sin userData) con su pose relativa a `root` (coordenadas guardadas). */
function addSceneMeshes(target, obj, root, phenolicObject) {
    if (root) root.updateWorldMatrix(true, false);
    obj.updateWorldMatrix(true, true);
    const toRoot = new THREE.Matrix4();
    if (root) toRoot.copy(root.matrixWorld).invert();
    let added = 0;
    obj.traverse(function (child) {
        if (!child || !child.isMesh || !child.geometry) return;
        const material = Array.isArray(child.material)
            ? child.material.map(ownMaterial)
            : ownMaterial(child.material);
        const mesh = new THREE.Mesh(child.geometry, material);
        new THREE.Matrix4().multiplyMatrices(toRoot, child.matrixWorld)
            .decompose(mesh.position, mesh.quaternion, mesh.scale);
        tagPart(mesh, phenolicObject || looksPhenolic(material) ? 'phenolic' : 'frame');
        target.add(mesh);
        added++;
    });
    return added;
}

/* ---------- piezas desde STL (si no están en la escena) ---------- */

function loadGeometry(url) {
    if (!url) return Promise.resolve(null);
    if (!geometryCache.has(url)) {
        geometryCache.set(url, new Promise(function (resolve) {
            stlLoader.load(url, function (geometry) {
                geometry.computeVertexNormals();
                resolve(geometry);
            }, undefined, function () { resolve(null); });
        }).catch(function () { return null; }));
    }
    return geometryCache.get(url);
}

function yawDegOf(el) {
    const rawZ = Number(el.RotationZ) || 0;
    if (Math.abs(rawZ) < 3000) return rawZ;
    // Pose de AutoCAD codificada (mismo criterio que los artículos manuales del visor).
    const sign = rawZ < 0 ? -1 : 1;
    const spun = Math.abs(rawZ) >= 4500;
    let yaw = rawZ - sign * (spun ? 5000 : 4000);
    if (spun) yaw -= 180;
    return yaw;
}

function addStlPiece(target, el) {
    const urls = [el.StlUrl, el.StlPhenolicUrl].filter(function (u) { return !!u; });
    return Promise.all(urls.map(loadGeometry)).then(function (geoms) {
        const root = new THREE.Group();
        const gray = isGrayCode(el.Code);
        for (let i = 0; i < geoms.length; i++) {
            if (!geoms[i]) continue;
            const mesh = new THREE.Mesh(geoms[i], new THREE.MeshLambertMaterial({
                color: gray ? PROP_HEX : (i === 0 ? FRAME_HEX : PHENOLIC_HEX),
                side: THREE.DoubleSide,
            }));
            mesh.rotation.x = -0.5 * Math.PI;
            tagPart(mesh, i === 0 ? 'frame' : 'phenolic');
            root.add(mesh);
        }
        const found = root.children.length > 0;
        if (!found) {
            const cube = new THREE.Mesh(
                new THREE.BoxGeometry(80, 80, 80),
                new THREE.MeshLambertMaterial({ color: MISSING_HEX })
            );
            tagPart(cube, 'other');
            root.add(cube);
            target.userData.assemblyPlaceholder = true;
        } else {
            root.updateMatrixWorld(true);
            const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z);
            if (Number.isFinite(maxDim) && maxDim > 1e-6 && maxDim < 50) root.scale.multiplyScalar(1000);
        }
        root.rotation.order = 'YZX';
        root.rotation.set(0, yawDegOf(el) * Math.PI / 180, 0);
        if (Math.abs((Number(el.RotationX) || 0) - 90) < 1) root.rotateZ(Math.PI / 2);
        root.position.set(Number(el.X) || 0, Number(el.Y) || 0, Number(el.Z) || 0);
        target.add(root);
        return found;
    });
}

/* ---------- cara ---------- */

function faceMeshes(view) {
    const length = Math.max(Number(view.LengthMm) || 0, 1);
    const height = Math.max(Number(view.HeightMm) || 0, 1);
    const plane = new THREE.PlaneGeometry(length, height);
    plane.translate(length / 2, height / 2, -2);
    const face = new THREE.Mesh(plane, new THREE.MeshLambertMaterial({
        color: FACE_HEX,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
    }));
    const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(plane),
        new THREE.LineBasicMaterial({ color: FACE_EDGE_HEX })
    );
    return [face, edges];
}

/**
 * Coloca la pieza `el` (coordenadas de escena) en `holder`: copia del encofrado de la escena, artículo manual
 * o su STL. Devuelve null si ya está o una promesa si hay que cargar el STL. Cuenta en `result`.
 */
function addElement(holder, el, index, result) {
    holder.userData.assemblyElement = el;
    const hits = formworkMatches(index, el);
    if (hits.length) {
        for (let h = 0; h < hits.length; h++) addSceneMeshes(holder, hits[h].obj, index.formworkRoot, hits[h].phenolic);
        result.exact++;
        return null;
    }
    const manual = el.ArticleId != null ? index.manual.get(String(el.ArticleId)) : null;
    if (manual && addSceneMeshes(holder, manual, index.manualRoot, false) > 0) {
        result.approx++;
        return null;
    }
    return addStlPiece(holder, el).then(function (found) {
        if (found) result.approx++;
        else result.missing++;
    });
}

/** La esquina interior vive al otro lado del muro. En el alzado de fuera se adelanta al paño para que se vea en el extremo. */
function bringCornerToSheet(holder, view) {
    const el = holder.userData.assemblyElement;
    if (!el || !el.Corner || !(Number(el.Depth) < -20)) return;
    const lift = -Number(el.Depth) + 40;
    holder.position.x += (Number(view.NX) || 0) * lift;
    holder.position.z += (Number(view.NZ) || 0) * lift;
}

function buildFaceGroup(view) {
    const index = sceneIndex();
    const world = new THREE.Group();
    const stlJobs = [];
    const holders = [];
    const result = { exact: 0, approx: 0, missing: 0 };
    const elements = Array.isArray(view.Elements) ? view.Elements : [];
    for (let i = 0; i < elements.length; i++) {
        // Un grupo por pieza: sirve para medir paneles (cotas) y para pintarlos (colores).
        const holder = new THREE.Group();
        world.add(holder);
        holders.push(holder);
        const job = addElement(holder, elements[i] || {}, index, result);
        if (job) stlJobs.push(job);
    }
    return Promise.all(stlJobs).then(function () {
        for (let i = 0; i < holders.length; i++) bringCornerToSheet(holders[i], view);
        world.applyMatrix4(assemblyFaceMatrix(THREE, view));
        const group = new THREE.Group();
        group.add(world);
        const face = faceMeshes(view);
        for (let i = 0; i < face.length; i++) group.add(face[i]);
        group.updateMatrixWorld(true);

        const length = Math.max(Number(view.LengthMm) || 0, 1);
        const height = Math.max(Number(view.HeightMm) || 0, 1);
        const measured = [];
        const box = new THREE.Box3();
        let topY = height;
        let leftX = 0;
        let rightX = length;
        for (let i = 0; i < holders.length; i++) {
            const el = holders[i].userData.assemblyElement;
            if (!(el.IsPanel || el.IsFiller) || holders[i].userData.assemblyPlaceholder) continue;
            box.setFromObject(holders[i]);
            if (box.isEmpty()) continue;
            measured.push({
                x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y,
                nominalW: Number(el.NominalWidthMm) || 0,
                nominalH: Number(el.NominalHeightMm) || 0,
                lying: el.Lying === true,
                filler: el.IsFiller === true,
            });
            topY = Math.max(topY, box.max.y);
            leftX = Math.min(leftX, box.min.x);
            rightX = Math.max(rightX, box.max.x);
        }
        const all = new THREE.Box3().setFromObject(world);
        const chains = assemblyDimChains(measured, length);
        group.add(buildAssemblyDims(THREE, chains, {
            lengthMm: length,
            topY: topY,
            leftX: leftX,
            rightX: rightX,
            zFront: all.isEmpty() ? 300 : all.max.z,
            zBack: all.isEmpty() ? -300 : all.min.z,
            title: view.FaceName || ('F-' + view.FaceId),
        }));
        return { group: group, result: result, holders: holders, chains: chains };
    });
}

/**
 * Modo colores: el bastidor de cada panel vertical con el color del maestro (como «Colores» del visor).
 * El fenólico, los tumbados y el resto de piezas no cambian. `on = false` vuelve al color de origen.
 */
function applyAssemblyColors(holders, on) {
    let painted = 0;
    for (let i = 0; i < (holders || []).length; i++) {
        const el = holders[i].userData.assemblyElement || {};
        const match = /^#?([0-9a-fA-F]{6})$/.exec(String(el.Color || '').trim());
        const paintHex = on && el.IsPanel && match ? parseInt(match[1], 16) : null;
        holders[i].traverse(function (mesh) {
            if (!mesh || !mesh.isMesh || mesh.material === lineFillMaterial || mesh.userData.assemblyPart !== 'frame') return;
            const target = paintHex != null ? paintHex : mesh.userData.assemblyBaseHex;
            if (target == null) return;
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (let k = 0; k < mats.length; k++) {
                if (mats[k] && mats[k].color) mats[k].color.setHex(target);
            }
            if (paintHex != null) painted++;
        });
    }
    return painted;
}

const ASSEMBLY_EDGE_DEG = 28;

// Relleno del mismo tono que el fondo: tapa las aristas que quedan detrás y deja solo las vistas.
const lineFillMaterial = new THREE.MeshBasicMaterial({
    color: 0xf7f7f7,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 8,
    depthWrite: true,
    depthTest: true,
});
const lineEdgeMaterial = new THREE.LineBasicMaterial({
    color: 0x1c2430,
    depthTest: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -8,
});

/**
 * Vista en líneas: aristas de cada pieza. El relleno escribe profundidad, así que lo que queda detrás no se dibuja.
 * El paño y las cotas no están en estos grupos. `on = false` vuelve a los sólidos.
 */
function applyAssemblyLines(holders, on) {
    for (let i = 0; i < (holders || []).length; i++) {
        holders[i].traverse(function (mesh) {
            if (!mesh || !mesh.isMesh || !mesh.geometry) return;
            let lines = mesh.userData.assemblyEdges;
            if (!on) {
                mesh.visible = true;
                if (mesh.userData.assemblySolidMaterial) {
                    mesh.material = mesh.userData.assemblySolidMaterial;
                    delete mesh.userData.assemblySolidMaterial;
                }
                if (lines) lines.visible = false;
                return;
            }
            if (mesh.material !== lineFillMaterial && !mesh.userData.assemblySolidMaterial) {
                mesh.userData.assemblySolidMaterial = mesh.material;
            }
            mesh.material = lineFillMaterial;
            mesh.visible = true;
            if (!lines) {
                lines = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, ASSEMBLY_EDGE_DEG), lineEdgeMaterial);
                lines.position.copy(mesh.position);
                lines.quaternion.copy(mesh.quaternion);
                lines.scale.copy(mesh.scale);
                lines.renderOrder = 2;
                lines.userData.assemblyEdges = true;
                if (mesh.parent) mesh.parent.add(lines);
                mesh.userData.assemblyEdges = lines;
            }
            lines.visible = true;
        });
    }
}

export { buildFaceGroup, applyAssemblyColors, applyAssemblyLines, materialCountItemsFromViews, fallbackMaterialCountRows };

/** Todas las piezas de las vistas, una vez cada una (pasantes y esquinas salen en varias caras). */
function collectPieces(list, world, index, holders, jobs, result) {
    const seen = new Set();
    for (let v = 0; v < list.length; v++) {
        const els = Array.isArray(list[v].Elements) ? list[v].Elements : [];
        for (let i = 0; i < els.length; i++) {
            const el = els[i] || {};
            const key = pieceKey(el, v + '-' + i);
            if (seen.has(key)) continue;
            seen.add(key);
            const holder = new THREE.Group();
            world.add(holder);
            holders.push(holder);
            const job = addElement(holder, el, index, result);
            if (job) jobs.push(job);
        }
    }
}

/** Perspectiva de todo el encofrado (coordenadas de escena, Y arriba) para el plano general. */
function buildPerspectiveGroup(views) {
    const list = Array.isArray(views) ? views : [];
    const world = new THREE.Group();
    const holders = [];
    const jobs = [];
    const result = { exact: 0, approx: 0, missing: 0 };
    collectPieces(list, world, sceneIndex(), holders, jobs, result);
    return Promise.all(jobs).then(function () {
        return { group: world, result: result, holders: holders };
    });
}

export { buildPerspectiveGroup };

/* ---------- lista y visor ---------- */

function mount() {
    const btn = document.getElementById('ma-stl-assembly-plan');
    if (!btn) return;
    const modalEl = document.getElementById('desing2AssemblyViewsModal');
    const body = document.getElementById('desing2AssemblyViewsBody');
    const searchInput = document.getElementById('desing2AssemblyViewsSearch');
    let busy = false;
    let openToken = 0;

    /* Visible solo con Encofrar o Colores activos (ahí están los materiales en pantalla). */
    function pressed(id) {
        const b = document.getElementById(id);
        return !!(b && b.getAttribute('aria-pressed') === 'true');
    }
    /** Con Encofrar o Colores: vistas por cara + capturas. En muro 3D sin encofrar: solo capturas. */
    function formworkMode() {
        if (pressed('ma-stl-mode-formwork') || pressed('ma-stl-mode-formwork-color')) return true;
        return sceneIndex().formwork.length > 0;
    }
    /* Visible en todos los modos: en líneas o muro 3D el icono encofra primero (ensureFormwork). */
    function setFormworkHidden(on) {
        if (typeof window.maStlDesing2AssemblyHideFormwork === 'function') window.maStlDesing2AssemblyHideFormwork(on);
    }
    // Cualquier modo de la barra vuelve a enseñar el encofrado.
    ['ma-stl-mode-lines', 'ma-stl-mode-wall-3d', 'ma-stl-mode-formwork', 'ma-stl-mode-formwork-color'].forEach(function (modeId) {
        const modeBtn = document.getElementById(modeId);
        if (modeBtn) modeBtn.addEventListener('click', function () { setFormworkHidden(false); }, true);
    });
    function syncPlanButton() {
        btn.style.display = '';
    }
    ['ma-stl-mode-formwork', 'ma-stl-mode-formwork-color', 'ma-stl-mode-wall-3d'].forEach(function (modeId) {
        const modeBtn = document.getElementById(modeId);
        if (modeBtn && typeof MutationObserver === 'function') {
            new MutationObserver(syncPlanButton).observe(modeBtn, { attributes: true, attributeFilter: ['aria-pressed', 'class'] });
        }
    });
    syncPlanButton();
    let lastDesignId = 0;
    let colorsOn = false;
    let linesOn = false;
    let currentHolders = null;
    let viewOpen = false;
    const colorsBtn = document.getElementById('plugin-blocks-tool-colors');
    const linesBtn = document.getElementById('plugin-blocks-tool-lines');

    function syncViewTool(btn, on, show) {
        if (!btn) return;
        btn.style.display = show ? '' : 'none';
        btn.classList.toggle('is-on', on);
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    }

    function syncColorsButton(show) {
        syncViewTool(colorsBtn, colorsOn, show);
        syncViewTool(linesBtn, linesOn, show);
    }

    function paintViewStyle() {
        if (!currentHolders) return;
        if (linesOn) applyAssemblyColors(currentHolders, false);
        applyAssemblyLines(currentHolders, linesOn);
        if (!linesOn) applyAssemblyColors(currentHolders, colorsOn);
    }

    function showFaces(on, faceId) {
        if (typeof window.maStlDesing2AssemblyShowFaces === 'function') window.maStlDesing2AssemblyShowFaces(on, faceId);
    }

    const canvasHost = document.getElementById('master-article-details-stl-viewer-canvas');
    const closeListBtn = document.getElementById('desing2AssemblyViewsClose');
    const headEl = document.getElementById('desing2AssemblyViewsHead');
    let selectedFaceId = 0;
    let lastViews = [];
    let currentSig = '';
    const viewCache = new Map();

    function listIsOpen() {
        return !!(modalEl && !modalEl.hidden);
    }

    function closeList() {
        if (!modalEl) return;
        modalEl.hidden = true;
        modalEl.setAttribute('aria-hidden', 'true');
        // Lista cerrada sin ninguna vista abierta: se quitan las etiquetas de la escena.
        if (!viewOpen) showFaces(false, null);
    }

    if (closeListBtn) closeListBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        closeList();
    });

    /* Se arrastra por la cabecera dentro del visor; no tapa el diseño ni bloquea el resto. */
    if (headEl && modalEl) {
        headEl.addEventListener('pointerdown', function (ev) {
            if (ev.button !== 0 || (ev.target.closest && ev.target.closest('button, input, a'))) return;
            const parent = modalEl.offsetParent || modalEl.parentElement;
            if (!parent) return;
            const start = modalEl.getBoundingClientRect();
            const dx = ev.clientX - start.left;
            const dy = ev.clientY - start.top;
            headEl.classList.add('is-dragging');
            headEl.setPointerCapture(ev.pointerId);
            function move(e) {
                const host = parent.getBoundingClientRect();
                const x = Math.max(0, Math.min(e.clientX - host.left - dx, host.width - start.width));
                const y = Math.max(0, Math.min(e.clientY - host.top - dy, host.height - 40));
                modalEl.style.left = Math.round(x) + 'px';
                modalEl.style.top = Math.round(y) + 'px';
            }
            function up(e) {
                headEl.classList.remove('is-dragging');
                headEl.removeEventListener('pointermove', move);
                headEl.removeEventListener('pointerup', up);
                try { headEl.releasePointerCapture(e.pointerId); } catch (_err) { /* ya suelto */ }
            }
            headEl.addEventListener('pointermove', move);
            headEl.addEventListener('pointerup', up);
            ev.preventDefault();
        });
    }

    function markSelected() {
        if (!body) return;
        const rows = body.querySelectorAll('tr[data-face-id]');
        for (let i = 0; i < rows.length; i++) {
            rows[i].classList.toggle('is-selected', Number(rows[i].getAttribute('data-face-id')) === selectedFaceId);
        }
    }

    if (colorsBtn) {
        colorsBtn.addEventListener('click', function (ev) {
            ev.preventDefault();
            colorsOn = !colorsOn;
            if (colorsOn) linesOn = false;
            paintViewStyle();
            syncColorsButton(true);
        });
    }

    if (linesBtn) {
        linesBtn.addEventListener('click', function (ev) {
            ev.preventDefault();
            linesOn = !linesOn;
            if (linesOn) colorsOn = false;
            paintViewStyle();
            syncColorsButton(true);
        });
    }

    function listText(name, fallback) {
        return attr(modalEl, name, fallback);
    }

    function placedPieces(data) {
        return Math.max(0, (Number(data.pieces) || 0) - (Number(data.outside) || 0) - (Number(data.withoutFace) || 0));
    }

    function resultMessage(data) {
        const views = Array.isArray(data.views) ? data.views.length : 0;
        if (views === 0) return attr(btn, 'data-no-walls', 'El diseño no tiene muros guardados');
        const placed = placedPieces(data);
        if (!(placed > 0)) return attr(btn, 'data-no-pieces', 'No hay encofrado: pulsa Encofrar y vuelve a generar el plano de montaje');
        let message = format(attr(btn, 'data-done', 'Plano de montaje: {0} vistas con {1} piezas'), [views, placed]);
        if (Number(data.withoutFace) > 0) {
            message += ' · ' + format(attr(btn, 'data-without-face', '{0} piezas sin cara'), [data.withoutFace]);
        }
        if (Number(data.outside) > 0) {
            message += ' · ' + format(attr(btn, 'data-outside', '{0} piezas de muros que ya no existen: no salen'), [data.outside]);
        }
        return message;
    }

    function cell(textValue, cls) {
        const td = document.createElement('td');
        if (cls) td.className = cls;
        td.textContent = textValue == null ? '' : String(textValue);
        return td;
    }

    function addListRow(id, name, title, icon, onOpen) {
        const openTitle = listText('data-open', 'Ver la vista');
        const tr = document.createElement('tr');
        tr.className = 'desing2-assembly-views__row';
        tr.style.cursor = 'pointer';
        tr.setAttribute('data-face-id', String(id));
        tr.title = title;
        tr.appendChild(cell(name));
        const action = document.createElement('td');
        action.className = 'desing2-material-count__row-actions';
        const view = document.createElement('button');
        view.type = 'button';
        view.className = 'btn btn-sm btn-icon btn-text-secondary rounded-pill';
        view.title = openTitle;
        view.setAttribute('aria-label', openTitle + ' ' + name);
        view.innerHTML = '<i class="icon-base ri ' + icon + '" aria-hidden="true"></i>';
        action.appendChild(view);
        tr.appendChild(action);
        tr.addEventListener('click', onOpen);
        body.appendChild(tr);
    }

    function paintList(views) {
        body.innerHTML = '';
        lastViews = views.slice();
        if (!views.length && !captures.length) {
            const tr = document.createElement('tr');
            tr.className = 'desing2-group-sheet__empty';
            const td = cell(listText('data-empty', 'No hay vistas'));
            td.colSpan = 2;
            tr.appendChild(td);
            body.appendChild(tr);
            return;
        }
        for (let i = 0; i < captures.length; i++) addCaptureRow(captures[i]);
        for (let i = 0; i < views.length; i++) {
            const v = views[i] || {};
            const title = (v.FaceName || '') + ' · Muro ' + (v.WallId || '') + ' · ' + formatDeg(v.WallAngleDeg) + ' · ' + (v.ElementCount || 0);
            addListRow(Number(v.FaceId), v.FaceName || '', title, 'ri-box-3-line', function () {
                openView(Number(v.FaceId), v);
            });
        }
        markSelected();
    }

    /* ---------- vistas 3D capturadas ---------- */
    let captures = [];
    const CAPTURE_ROW_BASE = -1000;
    function captureRowId(c) {
        return CAPTURE_ROW_BASE - Number(c.id);
    }

    function addCaptureRow(c) {
        addListRow(captureRowId(c), c.name, c.name, c.mmPerPx > 0 ? 'ri-ruler-2-line' : 'ri-camera-line', function () { openCapture(c); });
        const row = body.lastElementChild;
        const actions = row && row.querySelector('.desing2-material-count__row-actions');
        if (!actions) return;
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'btn btn-sm btn-icon btn-text-danger rounded-pill';
        const delTitle = listText('data-capture-delete', 'Borrar la vista capturada');
        del.title = delTitle;
        del.setAttribute('aria-label', delTitle + ' ' + c.name);
        del.innerHTML = '<i class="icon-base ri ri-delete-bin-line" aria-hidden="true"></i>';
        del.addEventListener('click', function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            if (!window.confirm(format(listText('data-capture-confirm', '¿Borrar «{0}»?'), [c.name]))) return;
            deleteCapture(c.id).then(function () {
                if (selectedFaceId === captureRowId(c)) setPdfView(null, '');
                return refreshCaptures();
            }).catch(function (err) { notify((err && err.message) || 'IndexedDB'); });
        });
        actions.insertBefore(del, actions.firstChild);
    }

    function refreshCaptures() {
        if (!lastDesignId) return Promise.resolve([]);
        return listCaptures(lastDesignId)
            .catch(function () { return []; })
            .then(function (rows) {
                captures = rows;
                if (body) paintList(lastViews);
                return rows;
            });
    }

    /** La captura se ve en el mismo visor, como una lámina con la imagen (zoom y encuadre del visor). */
    function openCapture(c) {
        const box = window.Desing2ArticleStlBox;
        const preview = window.TandemCadBlockPreview;
        if (!box || !preview || typeof preview.loadScene !== 'function') return;
        selectedFaceId = captureRowId(c);
        markSelected();
        const token = ++openToken;
        viewOpen = true;
        currentHolders = null;
        setPdfView(null, '');
        const host = box.open(c.name, listText('data-loading', 'Cargando vista…'));
        new THREE.TextureLoader().load(c.dataUrl, function (texture) {
            if (token !== openToken) return;
            if ('SRGBColorSpace' in THREE) texture.colorSpace = THREE.SRGBColorSpace;
            const w = Number(c.width) || texture.image.width || 1;
            const h = Number(c.height) || texture.image.height || 1;
            const group = new THREE.Group();
            group.add(new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })));
            preview.loadScene(host, group, box.missingText(), 'front');
            syncColorsButton(false);
            showFaces(false, null);
            setPdfView(null, c.name, c);
            box.status(c.name + ' · ' + (c.mmPerPx > 0
                ? format(listText('data-capture-real', '{0} × {1} m reales'), [(w * c.mmPerPx / 1000).toFixed(2), (h * c.mmPerPx / 1000).toFixed(2)])
                : w + ' × ' + h + ' px'));
        });
    }

    /* Capturar: se oculta todo, se encuadra el diseño en 3D y el botón flotante hace la foto. */
    const captureBtn = document.getElementById('desing2AssemblyViewsCapture');
    let captureBar = null;
    let captureScaled = false;
    function captureHint() {
        return captureScaled
            ? listText('data-capture-hint-scaled', 'Encuadra la vista (mejor de frente o desde arriba) y pulsa Capturar: saldrá a escala')
            : listText('data-capture-hint', 'Encuadra la vista 3D y pulsa Capturar');
    }
    function endCaptureMode() {
        endWindowPick();
        if (captureBar && captureBar.parentNode) captureBar.parentNode.removeChild(captureBar);
        captureBar = null;
        if (modalEl) {
            modalEl.hidden = false;
            modalEl.setAttribute('aria-hidden', 'false');
        }
    }
    function startCaptureMode(scaled) {
        if (captureBar || typeof window.maStlDesing2CaptureViewPng !== 'function') return;
        captureScaled = !!scaled;
        const box = document.getElementById('desing2-article-stl');
        const boxClose = document.getElementById('desing2-article-stl-close');
        if (box && !box.hidden && boxClose) boxClose.click();
        viewOpen = false;
        selectedFaceId = 0;
        setPdfView(null, '');
        // Las leyendas F-n de las caras salen en la captura (sin cara resaltada).
        showFaces(true, null);
        if (modalEl) {
            modalEl.hidden = true;
            modalEl.setAttribute('aria-hidden', 'true');
        }
        captureBar = document.createElement('div');
        captureBar.className = 'desing2-assembly-capture-bar';
        const text = document.createElement('span');
        text.textContent = captureHint();
        const shoot = document.createElement('button');
        shoot.type = 'button';
        shoot.className = 'btn btn-sm btn-primary';
        shoot.innerHTML = '<i class="icon-base ri ri-camera-line" aria-hidden="true"></i> ' + listText('data-capture-shoot', 'Capturar');
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'btn btn-sm btn-outline-secondary';
        cancel.textContent = listText('data-capture-cancel', 'Cancelar');
        captureBar.appendChild(text);
        captureBar.appendChild(shoot);
        captureBar.appendChild(cancel);
        (canvasHost || document.body).appendChild(captureBar);
        cancel.addEventListener('click', function () { endCaptureMode(); });
        shoot.addEventListener('click', function () {
            startWindowPick(text, shoot);
        });
    }

    /** Lienzo 3D del diseño: el mayor <canvas> visible del visor. */
    function mainCanvas() {
        const host = canvasHost || document;
        const list = host.querySelectorAll('canvas');
        let best = null;
        let area = 0;
        for (let i = 0; i < list.length; i++) {
            const a = list[i].clientWidth * list[i].clientHeight;
            if (a > area) {
                area = a;
                best = list[i];
            }
        }
        return best;
    }

    /* Ventana por dos puntos: primer clic = esquina, se ve el rectángulo, segundo clic = esquina opuesta. */
    let pickLayer = null;
    function endWindowPick() {
        if (pickLayer && pickLayer.parentNode) pickLayer.parentNode.removeChild(pickLayer);
        pickLayer = null;
        document.removeEventListener('keydown', onPickKey, true);
    }
    function onPickKey(ev) {
        if (ev.key !== 'Escape') return;
        ev.preventDefault();
        ev.stopPropagation();
        endWindowPick();
        if (captureBar) {
            const span = captureBar.querySelector('span');
            const btnShoot = captureBar.querySelector('.btn-primary');
            if (span) span.textContent = captureHint();
            if (btnShoot) btnShoot.disabled = false;
        }
    }
    function startWindowPick(text, shoot) {
        const canvas = mainCanvas();
        const host = canvasHost || document.body;
        if (!canvas || pickLayer) return;
        const hostRect = host.getBoundingClientRect();
        const rect = canvas.getBoundingClientRect();
        pickLayer = document.createElement('div');
        pickLayer.className = 'desing2-assembly-capture-pick';
        pickLayer.style.left = (rect.left - hostRect.left + host.scrollLeft) + 'px';
        pickLayer.style.top = (rect.top - hostRect.top + host.scrollTop) + 'px';
        pickLayer.style.width = rect.width + 'px';
        pickLayer.style.height = rect.height + 'px';
        const band = document.createElement('div');
        band.className = 'desing2-assembly-capture-band';
        band.hidden = true;
        pickLayer.appendChild(band);
        host.appendChild(pickLayer);
        document.addEventListener('keydown', onPickKey, true);
        shoot.disabled = true;
        text.textContent = listText('data-capture-first', 'Marca la primera esquina de la ventana (Esc para volver)');
        let first = null;
        function local(ev) {
            const r = pickLayer.getBoundingClientRect();
            return { x: ev.clientX - r.left, y: ev.clientY - r.top };
        }
        function drawBand(a, b) {
            band.hidden = false;
            band.style.left = Math.min(a.x, b.x) + 'px';
            band.style.top = Math.min(a.y, b.y) + 'px';
            band.style.width = Math.abs(b.x - a.x) + 'px';
            band.style.height = Math.abs(b.y - a.y) + 'px';
        }
        pickLayer.addEventListener('pointermove', function (ev) {
            if (first) drawBand(first, local(ev));
        });
        pickLayer.addEventListener('pointerdown', function (ev) {
            if (ev.button !== 0) return;
            ev.preventDefault();
            ev.stopPropagation();
            const p = local(ev);
            if (!first) {
                first = p;
                drawBand(p, p);
                text.textContent = listText('data-capture-second', 'Marca la esquina opuesta');
                return;
            }
            const second = p;
            const cssW = rect.width;
            const cssH = rect.height;
            endWindowPick();
            text.textContent = listText('data-capture-saving', 'Guardando la vista…');
            // La barra y el rectángulo son HTML: la foto es solo del 3D.
            const winLong = Math.max(Math.abs(second.x - first.x), Math.abs(second.y - first.y));
            const longPx = captureLongFor(winLong, Math.max(cssW, cssH), 2400, 6000);
            let dataUrl = '';
            let mmPerCssPx = 0;
            if (captureScaled) {
                const shot = window.maStlDesing2CaptureViewScaledPng(longPx);
                dataUrl = shot ? shot.dataUrl : '';
                mmPerCssPx = shot ? shot.mmPerCssPx : 0;
            } else {
                dataUrl = window.maStlDesing2CaptureViewPng(longPx);
            }
            const fail = function (err) {
                shoot.disabled = false;
                text.textContent = captureHint();
                notify((err && err.message) || listText('data-capture-failed', 'No se pudo capturar la vista'));
            };
            if (!dataUrl) {
                fail(null);
                return;
            }
            let mmPerPx = 0;
            imageSize(dataUrl)
                .then(function (size) {
                    const crop = windowCropRect(first, second, cssW, cssH, size.width, size.height);
                    if (!crop) throw new Error(listText('data-capture-small', 'La ventana es demasiado pequeña'));
                    if (mmPerCssPx > 0) mmPerPx = capturedMmPerPx(mmPerCssPx, cssW, size.width);
                    return cropDataUrl(dataUrl, crop);
                })
                .then(function (cut) {
                    return addCapture({
                        designId: lastDesignId,
                        name: nextCaptureName(captures, captureScaled
                            ? listText('data-capture-name-scaled', 'Vista a escala')
                            : listText('data-capture-name', 'Vista 3D')),
                        dataUrl: cut.dataUrl,
                        width: cut.width,
                        height: cut.height,
                        mmPerPx: mmPerPx,
                        signature: currentSig,
                    });
                })
                .then(function (row) {
                    endCaptureMode();
                    return refreshCaptures().then(function () {
                        notify(format(listText('data-capture-done', '«{0}» añadida a las vistas del plano de montaje'), [row.name]));
                        const saved = captures.find(function (c) { return c.id === row.id; });
                        if (saved) openCapture(saved);
                    });
                })
                .catch(fail);
        });
    }
    if (captureBtn) captureBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (!lastDesignId) return;
        startCaptureMode(false);
    });
    const captureScaledBtn = document.getElementById('desing2AssemblyViewsCaptureScaled');
    if (captureScaledBtn) captureScaledBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (!lastDesignId || typeof window.maStlDesing2CaptureViewScaledPng !== 'function') return;
        startCaptureMode(true);
    });

    function fetchView(faceId) {
        const key = lastDesignId + ':' + faceId;
        if (!viewCache.has(key)) {
            const url = listText('data-view-url', '');
            const join = url.indexOf('?') >= 0 ? '&' : '?';
            viewCache.set(key, fetch(url + join + 'designId=' + encodeURIComponent(String(lastDesignId)) + '&faceId=' + encodeURIComponent(String(faceId)), {
                credentials: 'same-origin',
                headers: { Accept: 'application/json' },
            })
                .then(function (response) { return response.json(); })
                .then(function (data) {
                    if (!data || data.ok === false || !data.view) {
                        throw new Error((data && (data.message || data.Message)) || listText('data-error', 'No se pudo cargar la vista'));
                    }
                    return data.view;
                })
                .catch(function (err) {
                    viewCache.delete(key);
                    throw err;
                }));
        }
        return viewCache.get(key);
    }

    function viewById(faceId) {
        const pack = readyLiveAssembly();
        const id = Number(faceId);
        if (pack && pack.byId && pack.byId.has(id)) return Promise.resolve(pack.byId.get(id));
        return fetchView(faceId);
    }

    function openList(views) {
        if (!modalEl || !body) return;
        const host = canvasHost || document.body;
        if (modalEl.parentNode !== host) host.appendChild(modalEl);
        if (searchInput) searchInput.value = '';
        paintList(views);
        modalEl.hidden = false;
        modalEl.setAttribute('aria-hidden', 'false');
    }

    function openView(faceId, summary) {
        const box = window.Desing2ArticleStlBox;
        const preview = window.TandemCadBlockPreview;
        if (!box || !preview || typeof preview.loadScene !== 'function') {
            notify(listText('data-error', 'No se pudo cargar la vista'));
            return;
        }
        // La lista sigue abierta: se puede pasar de una cara a otra cuando se quiera.
        selectedFaceId = faceId;
        markSelected();
        const token = ++openToken;
        viewOpen = true;
        const title = (summary && summary.FaceName) || ('F-' + faceId);
        const host = box.open(title, listText('data-loading', 'Cargando vista…'));
        if (typeof box.busy === 'function') box.busy(true, listText('data-loading', 'Cargando vista…'));
        currentHolders = null;
        setPdfView(null, '');
        viewById(faceId)
            .then(function (view) {
                return buildFaceGroup(view).then(function (built) {
                    return { view: view, built: built };
                });
            })
            .then(function (done) {
                if (token !== openToken) return;
                currentHolders = done.built.holders;
                paintViewStyle();
                preview.loadScene(host, done.built.group, box.missingText(), 'front');
                setPdfView(done.built.group, done.view.FaceName || title);
                syncColorsButton(true);
                showFaces(true, faceId);
                const view = done.view;
                const count = Array.isArray(view.Elements) ? view.Elements.length : 0;
                let status = format(listText('data-status', '{0} · Muro {1} · {2} piezas'), [view.FaceName, view.WallId || '', count]);
                const rough = done.built.result.approx + done.built.result.missing;
                if (rough > 0) status += ' · ' + format(listText('data-approx', '{0} aproximadas: encofra para verlas exactas'), [rough]);
                box.status(status);
                if (typeof box.busy === 'function') box.busy(false);
            })
            .catch(function (err) {
                if (token !== openToken) return;
                const message = (err && err.message) || listText('data-error', 'No se pudo cargar la vista');
                box.status(message);
                if (typeof box.busy === 'function') box.busy(false);
                notify(message);
            });
    }

    /* La vista abierta ya no tiene PDF propio (obsoleto): el PDF se hace en «Generar PDF». */
    function setPdfView() { /* sin uso */ }

    /**
     * Vistas del diseño actual. Si el diseño cambió (huella distinta), borra capturas, hoja del PDF y caché.
     * Devuelve { views, sig, removed } (removed = -1 si no hubo que borrar). null si no hay encofrado.
     */
    function delay(ms) {
        return new Promise(function (resolve) { setTimeout(resolve, ms); });
    }
    /**
     * Con Encofrar / Colores el encofrado se pinta poco a poco: espera a que el nº de piezas de la escena deje de
     * cambiar (dos lecturas iguales y > 0) o a que pasen maxMs. Así no salen vistas a medias o ninguna.
     */
    function waitStableFormwork(maxMs) {
        if (!formworkMode()) return Promise.resolve(0);
        const start = Date.now();
        let last = -1;
        function step() {
            const n = sceneIndex().formwork.length;
            if (n > 0 && n === last) return Promise.resolve(n);
            if (Date.now() - start > maxMs) return Promise.resolve(n);
            last = n;
            return delay(400).then(step);
        }
        return step();
    }
    /**
     * En líneas o muro 3D: pulsa «Encofrar» y espera a que el encofrado esté pintado entero (puede preguntar fases:
     * por eso aquí no se pone el cargador encima). true si hay encofrado; false si no llega en maxMs.
     */
    function ensureFormwork(maxMs) {
        if (sceneIndex().formwork.length > 0) return Promise.resolve(true);
        notify(attr(btn, 'data-formworking', 'Encofrando el diseño para generar el plano de montaje…'));
        const bridge = window.maStlDesing2AiBridge;
        // Mismo camino que la IA: pulsa Encofrar (líneas → muro 3D → encofrado, fases) y espera a desing2-formwork-settled.
        const run = bridge && typeof bridge.setMode === 'function'
            ? Promise.resolve(bridge.setMode('formwork')).catch(function (err) { console.warn('[plano de montaje] Encofrar', err); return null; })
            : Promise.resolve().then(function () {
                const fw = document.getElementById('ma-stl-mode-formwork');
                if (fw) fw.click();
                return null;
            });
        return run.then(function (res) {
            console.info('[plano de montaje] Encofrar terminado', res);
            // Las piezas se pintan por tandas: se espera a que su número deje de cambiar.
            const start = Date.now();
            let last = -1;
            function step() {
                const n = sceneIndex().formwork.length;
                if (n > 0 && n === last) return Promise.resolve(true);
                if (Date.now() - start > maxMs) return Promise.resolve(n > 0);
                last = n;
                return delay(500).then(step);
            }
            return step();
        });
    }    /** syncDesign cuando el encofrado ya está entero. Nunca lanza de forma síncrona. */
    function syncDesignReady(id) {
        return waitStableFormwork(10000).then(function () { return syncDesign(id); });
    }
    /** Vista de una cara con un reintento (sin caché) si falla la primera vez. */
    function viewByIdRetry(faceId) {
        return viewById(faceId).catch(function (err) {
            console.warn('[plano de montaje] vista F-' + faceId + ': reintento', err);
            viewCache.delete(lastDesignId + ':' + faceId);
            return delay(300).then(function () { return viewById(faceId); });
        });
    }

    function syncDesign(id) {
        const pack = syncLiveFromScene();
        // En muro 3D no hay vistas de encofrado: solo capturas.
        const views = formworkMode() && pack && pack.views ? pack.views.filter(function (v) { return v.ElementCount > 0; }) : [];
        if (formworkMode() && !views.length) return Promise.resolve(null);
        if (!pack || !pack.views || !pack.views.length) return Promise.resolve(null);
        // Huella de los muros (caras sin piezas): igual en muro 3D y con encofrado, así las capturas valen en los dos modos.
        const sig = designSignature(pack.views.map(function (v) { return Object.assign({}, v, { Elements: [] }); }));
        const sigKey = 'desing2-assembly-signature:' + id;
        let prevSig = null;
        try { prevSig = window.localStorage.getItem(sigKey); } catch (_e) { prevSig = null; }
        try { window.localStorage.setItem(sigKey, sig); } catch (_e) { /* sin espacio */ }
        currentSig = sig;
        const changed = prevSig !== sig;
        if (changed) {
            viewCache.clear();
            const boxEl = document.getElementById('desing2-article-stl');
            const boxClose = document.getElementById('desing2-article-stl-close');
            if (viewOpen && boxEl && !boxEl.hidden && boxClose) boxClose.click();
        }
        // Capturas de otro diseño (o antiguas sin huella) fuera, aunque sea la primera vez.
        return listCaptures(id).catch(function () { return []; }).then(function (rows) {
            const stale = rows.filter(function (c) { return c.signature !== sig; });
            return Promise.all(stale.map(function (c) { return deleteCapture(c.id).catch(function () { return null; }); }))
                .then(function () {
                    return { views: views, pack: pack, sig: sig, removed: changed || stale.length ? stale.length : -1 };
                });
        });
    }

    /* Plano general: todas las vistas a escala en una hoja A0–A3 que se puede recolocar. */
    const sheetBtn = document.getElementById('desing2AssemblyViewsSheet');
    if (sheetBtn) sheetBtn.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (!lastDesignId) return;
        overlay(true, listText('data-sheet-building', 'Preparando vistas…'));
        // Se comprueba otra vez el diseño: si cambió desde que se abrió la lista, se empieza de cero.
        const failedViews = [];
        const viewsReady = syncDesignReady(lastDesignId).then(function (state) {
            if (!state) throw new Error(formworkMode()
                ? attr(btn, 'data-no-pieces', 'No hay encofrado: pulsa Encofrar y vuelve a generar el plano de montaje')
                : attr(btn, 'data-no-walls', 'El diseño no tiene muros guardados'));
            lastViews = state.views.slice();
            return refreshCaptures().then(function () {
                if (state.removed >= 0) notify(format(attr(btn, 'data-reset', 'El diseño ha cambiado: vistas regeneradas, {0} capturas y la hoja del PDF borradas'), [state.removed]));
                // Una vista que no carga no tumba las demás: se avisa con su nombre.
                return Promise.all(lastViews.map(function (v) {
                    return viewByIdRetry(Number(v.FaceId)).catch(function (err) {
                        console.error('[plano de montaje] no se pudo cargar ' + (v.FaceName || ('F-' + v.FaceId)), err);
                        failedViews.push(v.FaceName || ('F-' + v.FaceId));
                        return null;
                    });
                })).then(function (list) { return list.filter(Boolean); });
            });
        });
        viewsReady.then(function (views) {
            const countPromise = fetchMaterialCountRows(listText('data-count-preview-url', ''), views);
            countPromise.then(function (countRows) {
                overlay(false);
                if (failedViews.length) notify(format(listText('data-sheet-views-failed', 'No se pudieron cargar: {0}'), [failedViews.join(', ')]));
                const front = [0, 0, 1];
                const sources = [
                    { id: 'persp', title: listText('data-sheet-perspective', 'Perspectiva'), dir: [1, 0.85, 1], noScale: true, build: function () { return buildPerspectiveGroup(views); } },
                ];
                captures.forEach(function (c) {
                    const scaled = c.mmPerPx > 0;
                    sources.push({
                        id: 'c' + c.id,
                        title: c.name,
                        noScale: !scaled,
                        image: {
                            dataUrl: c.dataUrl,
                            width: scaled ? c.width * c.mmPerPx : c.width,
                            height: scaled ? c.height * c.mmPerPx : c.height,
                        },
                    });
                });
                views.forEach(function (view) {
                    if (!(Array.isArray(view.Elements) && view.Elements.length)) return;
                    sources.push({
                        id: 'f' + view.FaceId,
                        title: view.FaceName || ('F-' + view.FaceId),
                        dir: front,
                        build: function () { return buildFaceGroup(view); },
                    });
                });
                openSheetEditor({
                    THREE: THREE,
                    sources: sources,
                    views: views,
                    countRows: countRows,
                    style: function (holders, mode) {
                        // Por vista: normal (como el visor sin estilo), colores del maestro o líneas.
                        applyAssemblyLines(holders, mode === 'lines');
                        applyAssemblyColors(holders, mode === 'colors');
                    },
                    designId: lastDesignId,
                    signature: currentSig,
                    saveUrl: listText('data-sheet-save-url', ''),
                    dwgUrl: listText('data-sheet-dwg-url', ''),
                    stampUrl: listText('data-stamp-url', ''),
                    wallsOnly: !formworkMode(),
                    stampSaveUrl: listText('data-stamp-save-url', ''),
                    attachments: listText('data-att-list-url', '') ? {
                        listUrl: listText('data-att-list-url', ''),
                        uploadUrl: listText('data-att-upload-url', ''),
                        deleteUrl: listText('data-att-delete-url', ''),
                        legendTextUrl: listText('data-att-legend-text-url', ''),
                        libs: {
                            pdf: listText('data-lib-pdfjs', ''),
                            pdfWorker: listText('data-lib-pdfjs-worker', ''),
                            mammoth: listText('data-lib-mammoth', ''),
                            html2canvas: listText('data-lib-html2canvas', ''),
                        },
                    } : null,
                    context: listText('data-sheet-context', ''),
                    logoUrl: listText('data-sheet-logo', ''),
                    pdfLib: listText('data-pdf-lib', ''),
                    pdfFonts: listText('data-pdf-fonts', ''),
                    notify: notify,
                    texts: {
                    title: listText('data-sheet-title', 'Generar PDF'),
                    sheetTitle: listText('data-sheet-heading', 'PLANO DE MONTAJE'),
                    format: listText('data-sheet-paper', 'Formato'),
                    scale: listText('data-pdf-scale', 'Escala'),
                    view: listText('data-pdf-view', 'VISTA'),
                    dropHint: listText('data-sheet-drop', 'Arrastra las vistas de la derecha a la hoja'),
                    dragHint: listText('data-sheet-drag', 'Arrástrala a la hoja'),
                    remove: listText('data-sheet-remove', 'Quitar de la hoja'),
                    noScale: listText('data-sheet-no-scale', 'sin escala'),
                    defaultScale: listText('data-sheet-default-scale', 'Escala por defecto'),
                    viewScale: listText('data-sheet-view-scale', 'Escala de esta vista'),
                    various: listText('data-sheet-various', 'Varias'),
                    viewStyle: listText('data-sheet-view-style', 'Estilo de esta vista'),
                    styleNormal: listText('data-sheet-style-normal', 'Normal'),
                    styleColors: listText('data-sheet-style-colors', 'Colores'),
                    styleLines: listText('data-sheet-style-lines', 'Líneas'),
                    fit: listText('data-sheet-fit', 'Encuadrar'),
                    save: listText('data-sheet-save', 'Guardar'),
                    tabViews: listText('data-tab-views', 'Vistas'),
                    sector: listText('data-sheet-sector', 'Sector'),
                    stampEdit: listText('data-sheet-stamp-edit', 'Sello'),
                    stampEditHint: listText('data-sheet-stamp-edit-hint', 'Editar los datos del sello (también con doble clic en el sello)'),
                    stampEditTitle: listText('data-sheet-stamp-edit-title', 'Datos del sello'),
                    stampClientLabel: listText('data-sheet-stamp-client', 'Cliente'),
                    stampJobsideLabel: listText('data-sheet-stamp-jobside', 'Obra'),
                    stampSystemLabel: listText('data-sheet-stamp-system', 'Sistema'),
                    stampDateLabel: listText('data-sheet-stamp-date', 'Fecha (vacía = hoy)'),
                    stampOfferLabel: listText('data-sheet-stamp-offer', 'Nº oferta'),
                    stampRevisionLabel: listText('data-sheet-stamp-revision', 'Revisión'),
                    stampFill: listText('data-sheet-stamp-fill', 'Rellenar con los datos del diseño'),
                    stampFillHint: listText('data-sheet-stamp-fill-hint', 'Copia cliente, obra, sector, sistema y nº de oferta actuales (no guarda hasta pulsar Guardar)'),
                    stampSaveFailed: listText('data-sheet-stamp-save-failed', 'No se pudo guardar el sello'),
                    stampLoadFailed: listText('data-sheet-stamp-load-failed', 'No se pudieron leer los datos del sello'),
                    cancel: listText('data-sheet-cancel', 'Cancelar'),
                    newPage: listText('data-sheet-new-page', 'Nuevo plano'),
                    newPageHint: listText('data-sheet-new-page-hint', 'Añadir un plano vacío para las vistas que no caben'),
                    pageOf: listText('data-sheet-page-of', 'Página {0}/{1}'),
                    prevPage: listText('data-sheet-prev-page', 'Plano anterior'),
                    nextPage: listText('data-sheet-next-page', 'Plano siguiente'),
                    deletePage: listText('data-sheet-delete-page', 'Borrar este plano'),
                    deletePageConfirm: listText('data-sheet-delete-page-confirm', '¿Borrar el plano {0} y sus vistas colocadas?'),
                    inPages: listText('data-sheet-in-pages', 'En plano {0}'),
                    renderFailed: listText('data-sheet-render-failed', 'No se pudieron pintar {0} vistas: {1}. Cierra y vuelve a pulsar Generar PDF'),
                    wallsOnly: listText('data-sheet-walls-only', 'Muro 3D: solo capturas. Para las vistas de caras, pulsa Encofrar y vuelve a generar el plano'),
                    tabDetails: listText('data-tab-details', 'Detalles'),
                    tabLegends: listText('data-tab-legends', 'Leyendas'),
                    tabCounts: listText('data-tab-counts', 'Recuentos'),
                    attachDetail: listText('data-att-detail', 'Adjuntar PDF'),
                    attachLegend: listText('data-att-legend', 'Adjuntar Word'),
                    attachLoading: listText('data-att-loading', 'Cargando…'),
                    attachUploading: listText('data-att-uploading', 'Subiendo documento…'),
                    detailsEmpty: listText('data-att-details-empty', 'No hay detalles: adjunta un PDF'),
                    legendsEmpty: listText('data-sheet-legends-empty-text', 'No hay leyendas: pulsa «Nuevo texto»'),
                    newText: listText('data-sheet-new-text', 'Nuevo texto'),
                    editText: listText('data-sheet-edit-text', 'Editar el texto (de todos los diseños)'),
                    textTitle: listText('data-sheet-text-title', 'Texto de la leyenda'),
                    textName: listText('data-sheet-text-name', 'Nombre'),
                    textSaveFailed: listText('data-sheet-text-save-failed', 'No se pudo guardar el texto'),
                    fontSize: listText('data-sheet-font-size', 'Tamaño'),
                    sizeSmall: listText('data-sheet-size-small', 'Pequeño'),
                    sizeNormal: listText('data-sheet-size-normal', 'Normal'),
                    sizeMedium: listText('data-sheet-size-medium', 'Mediano'),
                    sizeLarge: listText('data-sheet-size-large', 'Grande'),
                    sizeHuge: listText('data-sheet-size-huge', 'Muy grande'),
                    alignJustify: listText('data-sheet-align-justify', 'Justificar'),
                    countsSoon: listText('data-att-counts-soon', 'Recuentos: próximamente'),
                    countTitle: listText('data-count-title', 'Recuento de materiales'),
                    countCode: listText('data-count-col-code', 'Código'),
                    countName: listText('data-count-col-name', 'Nombre'),
                    countQty: listText('data-count-col-qty', 'Cantidad'),
                    countUnitWeight: listText('data-count-col-unit-weight', 'Peso uds'),
                    countTotalWeight: listText('data-count-col-total-weight', 'Peso total'),
                    countUnitM2: listText('data-count-col-m2', 'M2'),
                    countTotalM2: listText('data-count-col-total-m2', 'M2 total'),
                    countTotals: listText('data-count-totals', 'Totales'),
                    countSumArticles: listText('data-count-sum-articles', 'Artículos'),
                    countSumWeight: listText('data-count-sum-weight', 'Peso total'),
                    countSumM2: listText('data-count-sum-m2', 'M2 total'),
                    deleteAttachment: listText('data-att-delete', 'Borrar el documento (de todos los diseños)'),
                    deleteAttachmentConfirm: listText('data-att-delete-confirm', '¿Borrar «{0}»? Desaparece de todos los diseños.'),
                    saveHint: listText('data-sheet-save-hint', 'Guardar el plano y sus vistas en PDF (se ven en la oferta)'),
                    saveAskName: listText('data-sheet-save-ask', 'Nombre del plano de montaje'),
                    saveDefaultName: listText('data-sheet-save-default', 'Plano de montaje'),
                    saveEmpty: listText('data-sheet-save-empty', 'Coloca al menos una vista dentro de la hoja antes de guardar'),
                    saving: listText('data-sheet-saving', 'Guardando el plano…'),
                    saved: listText('data-sheet-saved', 'Plano «{0}» guardado con {1} vistas'),
                    saveFailed: listText('data-sheet-save-failed', 'No se pudo guardar el plano'),
                    undo: listText('data-sheet-undo', 'Deshacer (Ctrl+Z)'),
                    hideControls: listText('data-sheet-hide-controls', 'Ocultar escala y tipo de vista'),
                    showControls: listText('data-sheet-show-controls', 'Mostrar escala y tipo de vista'),
                    renameHint: listText('data-sheet-rename', 'Doble clic para cambiar el nombre de la vista'),
                    resize: listText('data-sheet-resize', 'Arrastra para cambiar el tamaño'),
                    redo: listText('data-sheet-redo', 'Rehacer (Ctrl+Y)'),
                    pdfBuilding: listText('data-sheet-pdf-building', 'Generando el PDF…'),
                    dwgHint: listText('data-sheet-dwg-hint', 'Descargar el plano en DWG (solo líneas y textos, sin bloques)'),
                    dwgBuilding: listText('data-sheet-dwg-building', 'Generando el DWG…'),
                    dwgFailed: listText('data-sheet-dwg-failed', 'No se pudo generar el DWG'),
                    rendering: listText('data-sheet-rendering', 'Pintando la vista…'),
                    navHint: listText('data-sheet-nav', 'Rueda: zoom · Arrastrar el papel o botón central: mover'),
                    close: listText('data-sheet-close', 'Cerrar'),
                    building: listText('data-sheet-building', 'Preparando vistas…'),
                    empty: listText('data-empty', 'No hay vistas'),
                    outside: listText('data-sheet-outside', '{0} vistas fuera de la hoja: muévelas, quítalas o cambia escala o papel'),
                    ready: listText('data-sheet-ready', '{0} vistas en la hoja'),
                    legend: listText('data-sheet-legend', 'Leyenda de paneles'),
                    panel: listText('data-sheet-panel', 'Panel'),
                    filler: listText('data-sheet-filler', 'Remate'),
                    design: listText('data-sheet-design', 'Diseño'),
                    date: listText('data-sheet-date', 'Fecha'),
                    },
                });
            }).catch(function () {
                overlay(false);
                notify(listText('data-error', 'No se pudo cargar la vista'));
            });
        }).catch(function (err) {
            overlay(false);
            notify((err && err.message) || listText('data-error', 'No se pudo cargar la vista'));
        });
    });

    if (searchInput && body) {
        searchInput.addEventListener('input', function () {
            const q = String(searchInput.value || '').trim().toLowerCase();
            const rows = body.querySelectorAll('tr');
            for (let i = 0; i < rows.length; i++) {
                rows[i].hidden = !!q && rows[i].textContent.toLowerCase().indexOf(q) < 0;
            }
        });
    }

    btn.addEventListener('click', function (ev) {
        ev.preventDefault();
        if (busy) return;
        const id = designId();
        if (!id) {
            notify(attr(btn, 'data-need-design', 'Abre un diseño para generar el plano de montaje'));
            return;
        }
        /* Las vistas se vuelven a sacar de la escena en cada clic: si el diseño cambió, se borra lo anterior. */
        lastDesignId = id;
        viewOpen = false;
        selectedFaceId = 0;
        busy = true;
        // Desde Muro 3D se encofra para las vistas, pero se sigue viendo el muro (para capturarlo).
        const from3d = pressed('ma-stl-mode-wall-3d') && !(pressed('ma-stl-mode-formwork') || pressed('ma-stl-mode-formwork-color'));
        ensureFormwork(60000).then(function (ok) {
            if (from3d && ok) setFormworkHidden(true);
            console.info('[plano de montaje] encofrado listo:', ok, 'piezas:', sceneIndex().formwork.length);
            overlay(true, listText('data-sheet-building', 'Preparando vistas…'));
            return syncDesignReady(id);
        }).then(function (state) {
            busy = false;
            overlay(false);
            console.info('[plano de montaje] vistas:', state ? state.views.length : 'ninguna');
            if (!state) {
                notify(formworkMode()
                    ? attr(btn, 'data-no-pieces', 'No hay encofrado: pulsa Encofrar y vuelve a generar el plano de montaje')
                    : attr(btn, 'data-no-walls', 'El diseño no tiene muros guardados'));
                return;
            }
            showFaces(true, null);
            captures = [];
            openList(state.views);
            refreshCaptures();
            const pieces = state.pack.pieceCount || 0;
            let message = formworkMode()
                ? format(attr(btn, 'data-done', 'Plano de montaje: {0} vistas con {1} piezas'), [state.views.length, pieces])
                : attr(btn, 'data-walls-only', 'Muro 3D: sin vistas de encofrado. Captura las vistas que quieras y genera el PDF');
            if (state.removed >= 0) message += ' · ' + format(attr(btn, 'data-reset', 'El diseño ha cambiado: vistas regeneradas, {0} capturas y la hoja del PDF borradas'), [state.removed]);
            notify(message);
        }).catch(function (err) {
            busy = false;
            overlay(false);
            console.error('[plano de montaje] no se pudo generar', err);
            notify((err && err.message) || listText('data-error', 'No se pudo cargar la vista'));
        });
    });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
} else {
    mount();
}
