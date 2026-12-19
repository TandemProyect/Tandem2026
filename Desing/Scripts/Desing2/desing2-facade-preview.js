/**
 * Mini-visor Three.js para previsualizar el sólido de fachada
 * antes de insertarlo en el diseño Desing_2.
 */
import * as THREE from 'three';
import { OrbitControls } from '@masterarticles/OrbitControls';

const preview = {
  host: null,
  renderer: null,
  scene: null,
  camera: null,
  controls: null,
  root: null,
  raf: 0,
  onResize: null,
};

function disposeObject(obj) {
  if (!obj) return;
  obj.traverse(function (child) {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) {
        for (let i = 0; i < child.material.length; i++) child.material[i].dispose();
      } else {
        child.material.dispose();
      }
    }
  });
}

function buildFacadeMeshGroup(sketch) {
  if (!sketch) return null;
  const W = Math.max(500, Number(sketch.WidthM != null ? sketch.WidthM : sketch.widthM) * 1000);
  const H = Math.max(500, Number(sketch.HeightM != null ? sketch.HeightM : sketch.heightM) * 1000);
  let T = Number(sketch.ThicknessM != null ? sketch.ThicknessM : sketch.thicknessM) * 1000;
  if (!(T >= 100)) T = 300;
  if (T > 2000) T = 300;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(W, 0);
  shape.lineTo(W, H);
  shape.lineTo(0, H);
  shape.closePath();

  const openings = sketch.Openings || sketch.openings || [];
  for (let i = 0; i < openings.length; i++) {
    const o = openings[i];
    if (!o) continue;
    const left = Math.max(0, Number(o.LeftM != null ? o.LeftM : o.leftM) * 1000);
    const bottom = Math.max(0, Number(o.BottomM != null ? o.BottomM : o.bottomM) * 1000);
    const ow = Number(o.WidthM != null ? o.WidthM : o.widthM) * 1000;
    const oh = Number(o.HeightM != null ? o.HeightM : o.heightM) * 1000;
    if (!(ow >= 200) || !(oh >= 300)) continue;
    const x1 = Math.min(W - 10, left + ow);
    const y1 = Math.min(H - 10, bottom + oh);
    if (x1 - left < 150 || y1 - bottom < 200) continue;
    const hole = new THREE.Path();
    hole.moveTo(left, bottom);
    hole.lineTo(left, y1);
    hole.lineTo(x1, y1);
    hole.lineTo(x1, bottom);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false });
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xc4a574,
    roughness: 0.85,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const wallMesh = new THREE.Mesh(geo, mat);
  const group = new THREE.Group();
  group.add(wallMesh);

  const protrusions = sketch.Protrusions || sketch.protrusions || [];
  for (let pi = 0; pi < protrusions.length; pi++) {
    const p = protrusions[pi];
    if (!p) continue;
    const pl = Math.max(0, Number(p.LeftM != null ? p.LeftM : p.leftM) * 1000);
    const pb = Math.max(0, Number(p.BottomM != null ? p.BottomM : p.bottomM) * 1000);
    const pw = Math.max(200, Number(p.WidthM != null ? p.WidthM : p.widthM) * 1000);
    const ph = Math.max(200, Number(p.HeightM != null ? p.HeightM : p.heightM) * 1000);
    let pd = Number(p.DepthM != null ? p.DepthM : p.depthM) * 1000;
    if (!(pd >= 150)) pd = 600;
    if (pd > 3000) pd = 1200;
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(pw, ph, pd),
      new THREE.MeshStandardMaterial({
        color: 0x9a9a9a,
        roughness: 0.7,
        metalness: 0.1,
      })
    );
    box.position.set(pl + pw * 0.5, pb + ph * 0.5, -pd * 0.5);
    group.add(box);
  }

  // Centrar en origen para la cámara
  group.position.set(-W * 0.5, -H * 0.5, T * 0.5);
  return group;
}

function tick() {
  preview.raf = requestAnimationFrame(tick);
  if (preview.controls) preview.controls.update();
  if (preview.renderer && preview.scene && preview.camera) {
    preview.renderer.render(preview.scene, preview.camera);
  }
}

function fitCameraToObject(obj) {
  if (!preview.camera || !preview.controls || !obj) return;
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 1000);
  const dist = maxDim * 1.35;
  preview.controls.target.copy(center);
  preview.camera.position.set(center.x + dist * 0.55, center.y + dist * 0.35, center.z + dist * 0.85);
  preview.camera.near = Math.max(1, dist / 200);
  preview.camera.far = dist * 20;
  preview.camera.updateProjectionMatrix();
  preview.controls.update();
}

function ensureHost(host) {
  if (!host) return false;
  if (preview.host === host && preview.renderer) {
    resize();
    return true;
  }
  dispose();
  preview.host = host;
  host.innerHTML = '';
  const w = Math.max(280, host.clientWidth || 480);
  const h = Math.max(220, host.clientHeight || 280);

  preview.scene = new THREE.Scene();
  preview.scene.background = new THREE.Color(0xf4f5f7);

  preview.camera = new THREE.PerspectiveCamera(40, w / h, 10, 200000);
  preview.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  preview.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  preview.renderer.setSize(w, h, false);
  preview.renderer.domElement.style.width = '100%';
  preview.renderer.domElement.style.height = '100%';
  preview.renderer.domElement.style.display = 'block';
  preview.renderer.domElement.style.borderRadius = '0.25rem';
  host.appendChild(preview.renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.95);
  hemi.position.set(0, 1, 0);
  preview.scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.75);
  dir.position.set(2, 3, 4);
  preview.scene.add(dir);

  const grid = new THREE.GridHelper(40000, 40, 0xbbbbbb, 0xe0e0e0);
  grid.position.y = 0;
  preview.scene.add(grid);

  preview.controls = new OrbitControls(preview.camera, preview.renderer.domElement);
  preview.controls.enableDamping = true;
  preview.controls.dampingFactor = 0.08;

  preview.onResize = function () {
    resize();
  };
  window.addEventListener('resize', preview.onResize);
  tick();
  return true;
}

function resize() {
  if (!preview.host || !preview.renderer || !preview.camera) return;
  const w = Math.max(280, preview.host.clientWidth || 480);
  const h = Math.max(220, preview.host.clientHeight || 280);
  preview.camera.aspect = w / h;
  preview.camera.updateProjectionMatrix();
  preview.renderer.setSize(w, h, false);
}

function show(host, sketch) {
  if (!host || !sketch) return false;
  if (!ensureHost(host)) return false;
  if (preview.root) {
    preview.scene.remove(preview.root);
    disposeObject(preview.root);
    preview.root = null;
  }
  const group = buildFacadeMeshGroup(sketch);
  if (!group) return false;
  preview.root = group;
  preview.scene.add(group);
  fitCameraToObject(group);
  resize();
  return true;
}

function dispose() {
  if (preview.raf) {
    cancelAnimationFrame(preview.raf);
    preview.raf = 0;
  }
  if (preview.onResize) {
    window.removeEventListener('resize', preview.onResize);
    preview.onResize = null;
  }
  if (preview.controls) {
    preview.controls.dispose();
    preview.controls = null;
  }
  if (preview.root) {
    if (preview.scene) preview.scene.remove(preview.root);
    disposeObject(preview.root);
    preview.root = null;
  }
  if (preview.renderer) {
    preview.renderer.dispose();
    if (preview.renderer.domElement && preview.renderer.domElement.parentNode) {
      preview.renderer.domElement.parentNode.removeChild(preview.renderer.domElement);
    }
    preview.renderer = null;
  }
  preview.scene = null;
  preview.camera = null;
  preview.host = null;
}

window.Desing2FacadePreview = {
  show: show,
  dispose: dispose,
  resize: resize,
};
