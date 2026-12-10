// Pengurus Kanvas 3D Studio Cerah Minimalis v11 (Three.js + OrbitControls + Chase-Iso Dinamik)
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCarAssembly } from './carBuilder.js';

export class StudioViewer3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xF8FAFC);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 120);
    this.camera.position.set(-4.6, 2.35, 4.3);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    container.appendChild(this.renderer.domElement);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0.1, 0.65, 0);
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 24.0;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;

    // Pencahayaan Studio Lembut
    const hemi = new THREE.HemisphereLight(0xFFFFFF, 0xE2E8F0, 0.95);
    hemi.position.set(0, 12, 0);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xFFFFFF, 1.05);
    keyLight.position.set(-5, 9, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 30;
    keyLight.shadow.camera.left = -9;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 7;
    keyLight.shadow.camera.bottom = -7;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xDBEAFE, 0.45);
    fillLight.position.set(6, 4, -5);
    this.scene.add(fillLight);

    // Permukaan Jalan & Grid Perspektif Halus (28m supaya Ghost Car & Laluan CoG sentiasa dalam grid)
    const grid = new THREE.GridHelper(28, 56, 0xCBD5E1, 0xE2E8F0);
    grid.position.set(-2.0, 0.001, 0.0);
    this.scene.add(grid);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Satah Keratan Rentas (Section View membelah tengah kereta z=0)
    this.sectionPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.0);
    this.sectionEnabled = false;

    this.carGroup = null;
    this.wheels = [];
    this.flowParticles = [];
    this.currentSpeedMs = 55;
    this.clock = new THREE.Clock();

    window.addEventListener('resize', () => this.onResize());
    this.animate();
  }

  onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setSectionView(enabled) {
    this.sectionEnabled = enabled;
  }

  setCameraPreset(view, isDynamicTab = false) {
    if (isDynamicTab) {
      // Bingkai kamera luas khusus untuk Tab 4 Dinamik supaya Kereta Utama + Laluan CoG + Ghost Car jelas kelihatan
      let t = new THREE.Vector3(-2.4, 0.5, 0.7);
      switch (view) {
        case 'iso':
          this.camera.position.set(7.6, 5.2, -3.2);
          break;
        case 'front':
          this.camera.position.set(-10.8, 2.4, 1.0);
          t.set(-2.4, 0.55, 0.6);
          break;
        case 'side':
          this.camera.position.set(-2.2, 2.0, 11.2);
          t.set(-2.2, 0.55, 0.6);
          break;
        case 'top':
          this.camera.position.set(-2.5, 17.5, 1.0);
          t.set(-2.5, 0.4, 0.9);
          break;
        case 'rear':
          this.camera.position.set(7.0, 2.2, 0.0);
          t.set(-2.2, 0.55, 0.5);
          break;
      }
      this.controls.target.copy(t);
      this.controls.update();
      return;
    }

    const t = new THREE.Vector3(0.1, 0.65, 0);
    switch (view) {
      case 'iso':
        this.camera.position.set(-4.6, 2.35, 4.3);
        break;
      case 'front':
        this.camera.position.set(-6.2, 1.05, 0.0);
        break;
      case 'side':
        this.camera.position.set(0.0, 0.95, 6.2);
        break;
      case 'top':
        this.camera.position.set(0.0, 7.6, 0.05);
        break;
      case 'rear':
        this.camera.position.set(6.0, 1.25, 0.0);
        break;
    }
    this.controls.target.copy(t);
    this.controls.update();
  }

  disposeGroup(group) {
    if (!group) return;
    group.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  updateCar(aeroResult, vizOptions) {
    if (this.carGroup) {
      this.scene.remove(this.carGroup);
      this.disposeGroup(this.carGroup);
    }

    const activeClip = this.sectionEnabled ? [this.sectionPlane] : [];
    const built = buildCarAssembly(aeroResult, vizOptions, activeClip);
    this.carGroup = built.root;
    this.wheels = built.wheels;
    this.flowParticles = built.flowParticles;
    this.currentSpeedMs = aeroResult.speedMs;

    this.scene.add(this.carGroup);
  }

  getCarRootForSTL() {
    return this.carGroup;
  }

  animate() {
    requestAnimationFrame(() => this.animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);

    const omega = (this.currentSpeedMs / 0.34) * 0.25;
    for (const w of this.wheels) {
      w.rotation.z += omega * dt;
    }

    const flowFactor = Math.max(0.4, this.currentSpeedMs / 55);
    for (const fp of this.flowParticles) {
      fp.t = (fp.t + fp.speed * flowFactor * dt) % 1;
      if (fp.mesh) {
        fp.curve.getPointAt(fp.t, fp.mesh.position);
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
