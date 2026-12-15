// preview.js – 3D-Vorschau (three.js): drehen mit der Maus, zoomen mit dem Mausrad.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export class Preview {
  constructor(el) {
    this.el = el;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.renderer.setClearColor(0xeef1f4);
    el.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
    this.camera.up.set(0, 0, 1);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.addEventListener('change', () => this.render());
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 0.7));
    const sun = new THREE.DirectionalLight(0xffffff, 1.9);
    sun.position.set(-140, -180, 220);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.5);
    fill.position.set(160, 120, 120);
    this.scene.add(fill);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.size = 200;
    this.view = null;
    new ResizeObserver(() => this.resize()).observe(el);
    this.resize();
    const loop = () => { if (this.controls.update()) this.render(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  resize() {
    const w = this.el.clientWidth || 400, h = this.el.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.render();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  clear() {
    for (const m of [...this.group.children]) {
      m.geometry.dispose();
      m.material.dispose();
      this.group.remove(m);
    }
    this.render();
  }

  /** Umrisse der Druckplatten (256 × 256 mm) für die Ansicht „Druckplatten“. */
  beds(n, bed = 256, gap = 30) {
    const pts = [];
    for (let k = 0; k < n; k++) {
      const x0 = k * (bed + gap), c = [[x0, 0], [x0 + bed, 0], [x0 + bed, bed], [x0, bed]];
      for (let i = 0; i < 4; i++) pts.push(c[i][0], c[i][1], -0.2, c[(i + 1) % 4][0], c[(i + 1) % 4][1], -0.2);
      // gesperrte Ecke vorne links (P1S)
      pts.push(x0, 28, -0.2, x0 + 18, 28, -0.2, x0 + 18, 28, -0.2, x0 + 18, 0, -0.2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x8a96a3 }));
    l.userData.slot = 0;
    this.group.add(l);
  }

  /** meshes: [{ positions, indices, slot }], colors je Filament (1-basiert); view: 'model' | 'plates' */
  show(meshes, colors, view = 'model', keepCamera = false, nBeds = 0) {
    this.clear();
    if (view === 'plates' && nBeds) this.beds(nBeds);
    const box = new THREE.Box3();
    for (const m of meshes) {
      let g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.positions, 3));
      g.setIndex(new THREE.BufferAttribute(m.indices, 1));
      g = toCreasedNormals(g, (32 * Math.PI) / 180);
      const mat = new THREE.MeshStandardMaterial({ color: colors[m.slot - 1] || '#cccccc', roughness: 0.82, metalness: 0 });
      const mesh = new THREE.Mesh(g, mat);
      mesh.userData.slot = m.slot;
      this.group.add(mesh);
      g.computeBoundingBox();
      box.union(g.boundingBox);
    }
    if (view === 'plates' && nBeds) { box.expandByPoint(new THREE.Vector3(0, 0, 0)); box.expandByPoint(new THREE.Vector3(nBeds * 286 - 30, 256, 0)); }
    const c = box.getCenter(new THREE.Vector3());
    const sx = box.max.x - box.min.x, sy = box.max.y - box.min.y, sz = box.max.z - box.min.z;
    this.size = Math.max(sx, sy, sz);
    if (keepCamera && this.view === view) { this.render(); return; }
    this.view = view;
    this.controls.target.copy(c);
    if (view === 'plates') this.camera.position.set(c.x, c.y - sy * 0.35, c.z + Math.max(sx, sy) * 1.55);
    else this.camera.position.set(c.x - this.size * 0.55, c.y - this.size * 1.55, c.z + this.size * 0.75);
    this.controls.update();
    this.render();
  }

  setColors(colors) {
    this.group.children.forEach((m) => { if (m.userData.slot) m.material.color.set(colors[m.userData.slot - 1] || '#cccccc'); });
    this.render();
  }

  /** Vorschaubilder für die Projektdatei: [png512, png128] (Uint8Array) */
  async thumbnails() {
    if (!this.group.children.length) return null;
    const out = [];
    const keep = { pos: this.camera.position.clone(), aspect: this.camera.aspect, bg: this.renderer.getClearColor(new THREE.Color()).getHex() };
    const t = this.controls.target;
    this.camera.position.set(t.x - this.size * 0.5, t.y - this.size * 1.3, t.z + this.size * 0.9);
    this.camera.lookAt(t);
    this.renderer.setClearColor(0xffffff, 0);
    for (const s of [512, 128]) {
      const cv = document.createElement('canvas');
      cv.width = s; cv.height = s;
      this.camera.aspect = 1;
      this.camera.updateProjectionMatrix();
      const size = new THREE.Vector2();
      this.renderer.getSize(size);
      this.renderer.setSize(s, s, false);
      this.renderer.render(this.scene, this.camera);
      cv.getContext('2d').drawImage(this.renderer.domElement, 0, 0, s, s);
      this.renderer.setSize(size.x, size.y, false);
      const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
      out.push(new Uint8Array(await blob.arrayBuffer()));
    }
    this.renderer.setClearColor(keep.bg, 1);
    this.camera.position.copy(keep.pos);
    this.camera.aspect = keep.aspect;
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.render();
    return out;
  }
}
