// Αεροταξί: the taxi helicopter as seen from outside. A procedural, stylised low-poly model built only from three
// primitives (no textures, no external assets), the pickup / dropoff beacons, and the chase camera that follows it.
//
// Conventions: the model faces -Z (nose at negative Z, tail boom at +Z) and is centred on the body, with the skid
// bottoms at y ≈ -1.6 and the main rotor at y = 1.35. World yaw = 0 looks down -Z; yaw turns around +Y. bank > 0
// drops the right flank (rotation.z = -bank), tilt > 0 drops the nose (rotation.x = -tilt), Euler order 'YXZ'.
import * as THREE from 'three';

/** Field of view the chase camera runs with (the main camera is 56). */
export const HELI_FOV = 62;

const TAXI_YELLOW = 0xf2b008;
const INK = 0x1b1a17;
const CREAM = 0xf4efe2;
const SKY_BLUE = 0x38bdf8;
const BEACON_COLOR = { pickup: TAXI_YELLOW, dropoff: SKY_BLUE };

// Chase camera, in metres and radians.
const CAMERA_NEAR = 0.35;
const CAMERA_FAR = 40000;
const CHASE_BACK = 17;
const CHASE_UP = 1.4;
const CHASE_LOOK_AHEAD = 3;
const CHASE_LOOK_UP = 1.3;
const CHASE_CLEARANCE = 1.5;
const PITCH_DEFAULT = 0.3;
const PITCH_MIN = -0.08;
const PITCH_MAX = 0.85;

// Rotor speeds in rad/s and rad/s².
const MAIN_SPIN = 28;
const TAIL_SPIN = 58;
const MAIN_ACCEL = 55;
const MAIN_DECEL = 30;
const TAIL_ACCEL = 120;
const TAIL_DECEL = 70;
const DT_MAX = 0.1;
const TWO_PI = Math.PI * 2;

// Beacon dimensions, in metres above the target's ground point.
const RING_INNER = 16;
const RING_OUTER = 20;
const RING_Y = 0.8;
const BEAM_RADIUS_TOP = 1.7;
const BEAM_RADIUS_BOTTOM = 2.6;
const BEAM_HEIGHT = 140;
const BEAM_Y = BEAM_HEIGHT / 2;
const GEM_Y = 28;
const GEM_RADIUS = 2;
const GEM_STRETCH = 1.45;

// The fuselage pod is an ellipsoid. Windows and the checker band are laid onto this surface so they hug the skin.
const POD = { x: 0, y: 0.08, z: -0.15, sx: 0.92, sy: 0.88, sz: 1.62 };
const BAND = { z0: -0.8, y0: -0.08, tile: 0.18, cols: 10, rows: 2, thickness: 0.075, lift: 0.012 };

const FLAT_GROUND = () => 0;
const EMPTY_STATE = Object.freeze({ active: false, x: 0, y: 0, z: 0, yaw: 0, bank: 0, tilt: 0, pitch: PITCH_DEFAULT });

const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function moveToward(value, target, maxDelta) {
  return value < target ? Math.min(target, value + maxDelta) : Math.max(target, value - maxDelta);
}

function wrapAngle(angle) {
  const a = angle % TWO_PI;
  return a < 0 ? a + TWO_PI : a;
}

/** Adds a mesh to `parent` with its local transform and shadow flags already set. */
function put(parent, geometry, material, x, y, z, { rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, cast = true, name = '' } = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = cast;
  mesh.receiveShadow = false;
  if (name) mesh.name = name;
  parent.add(mesh);
  return mesh;
}

/** A curved window patch cut out of the pod's own ellipsoid. side: +1 for the right (+X) flank, -1 for the left. */
function podWindowGeometry(radiusScale, side, z0, z1, y0, y1) {
  const yMidN = ((y0 + y1) / 2 - POD.y) / POD.sy;
  const sinMid = Math.sqrt(Math.max(1e-4, 1 - yMidN * yMidN));
  const longitude = (z) => Math.asin(clamp((z - POD.z) / POD.sz / sinMid, -0.98, 0.98));
  const a0 = longitude(z0);
  const a1 = longitude(z1);
  const thetaStart = Math.acos(clamp((y1 - POD.y) / POD.sy, -0.98, 0.98));
  const thetaEnd = Math.acos(clamp((y0 - POD.y) / POD.sy, -0.98, 0.98));
  const thetaLength = thetaEnd - thetaStart;
  // Sphere longitudes: phi = π is +X (right), phi = 0 wraps the left flank; z grows with sin(phi).
  return side > 0
    ? new THREE.SphereGeometry(radiusScale, 4, 3, Math.PI - a1, a1 - a0, thetaStart, thetaLength)
    : new THREE.SphereGeometry(radiusScale, 4, 3, a0, a1 - a0, thetaStart, thetaLength);
}

function makeMaterials() {
  const standard = (color, options) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, ...options });
  const glow = (color) => new THREE.MeshBasicMaterial({ color, toneMapped: false });
  return {
    yellow: standard(TAXI_YELLOW, { roughness: 0.42, metalness: 0.22, flatShading: true }),
    ink: standard(INK, { roughness: 0.58, metalness: 0.28, flatShading: true }),
    cream: standard(CREAM, { roughness: 0.5, metalness: 0.1, flatShading: true }),
    glass: standard(0x16242c, { roughness: 0.14, metalness: 0.72 }),
    metal: standard(0x45464a, { roughness: 0.36, metalness: 0.85, flatShading: true }),
    blade: standard(0x262521, { roughness: 0.5, metalness: 0.35, flatShading: true }),
    warmLight: standard(0xfff3d0, { roughness: 0.3, metalness: 0, emissive: 0xffdf9a, emissiveIntensity: 1.25 }),
    signLight: standard(0xffd54a, { roughness: 0.4, metalness: 0, emissive: TAXI_YELLOW, emissiveIntensity: 1.15 }),
    navRed: glow(0xff3b30),
    navGreen: glow(0x35e07a),
    strobe: glow(0xffffff),
  };
}

/** Two rows of alternating ink / cream tiles that follow the pod's flanks, one InstancedMesh per colour. */
function buildCheckerBand(group, unitBox, mats) {
  const perColour = BAND.cols * BAND.rows;
  const ink = new THREE.InstancedMesh(unitBox, mats.ink, perColour);
  const cream = new THREE.InstancedMesh(unitBox, mats.cream, perColour);
  ink.name = 'heli-checker-ink';
  cream.name = 'heli-checker-cream';
  for (const tiles of [ink, cream]) {
    tiles.castShadow = true;
    tiles.receiveShadow = false;
    tiles.frustumCulled = false;
    group.add(tiles);
  }
  const tile = new THREE.Object3D();
  let ni = 0;
  let nc = 0;
  for (let row = 0; row < BAND.rows; row++) {
    const y = BAND.y0 + (row + 0.5) * BAND.tile;
    const ny = (y - POD.y) / POD.sy;
    for (let col = 0; col < BAND.cols; col++) {
      const z = BAND.z0 + (col + 0.5) * BAND.tile;
      const nz = (z - POD.z) / POD.sz;
      const k = Math.max(1e-4, 1 - ny * ny - nz * nz);
      const half = POD.sx * Math.sqrt(k);
      const slope = (-POD.sx * (nz / POD.sz)) / Math.sqrt(k); // d(half-width)/dz along the flank
      const theta = Math.atan(slope);
      const nx = Math.cos(theta);
      const nzz = -Math.sin(theta); // outward normal in the XZ plane, right flank
      for (const side of [1, -1]) {
        tile.position.set(side * (half + nx * BAND.lift), y, z + nzz * BAND.lift);
        tile.rotation.set(0, side * theta, 0);
        tile.scale.set(BAND.thickness, BAND.tile, BAND.tile);
        tile.updateMatrix();
        if ((row + col) % 2 === 0) ink.setMatrixAt(ni++, tile.matrix);
        else cream.setMatrixAt(nc++, tile.matrix);
      }
    }
  }
  ink.instanceMatrix.needsUpdate = true;
  cream.instanceMatrix.needsUpdate = true;
}

export class HeliView {
  /** Builds the helicopter under a hidden group named 'heli' and a hidden beacon group, both added to `scene`. */
  constructor(scene) {
    this.scene = scene;

    this.group = new THREE.Group();
    this.group.name = 'heli';
    this.group.visible = false;
    scene.add(this.group);

    this.beacons = new THREE.Group();
    this.beacons.name = 'heli-beacons';
    this.beacons.visible = false;
    scene.add(this.beacons);

    this.target = null;
    this.beaconTime = 0;
    this.rotorSpeed = 0;
    this.mainAngle = 0;
    this.tailSpeed = 0;
    this.tailAngle = 0;

    const rotor = this._buildModel();
    this.mainRotor = rotor.mainRotor;
    this.tailRotor = rotor.tailRotor;
    this.rotorBlur = rotor.rotorBlur;
    this.rotorBlurMaterial = rotor.rotorBlurMaterial;
    this._buildBeacon();
  }

  /** Shows or hides the helicopter. The beacon stays tied to whether a target is set. */
  show(active) {
    this.group.visible = !!active;
    this.beacons.visible = this.target !== null;
  }

  /**
   * Places the pickup / dropoff beacon at (target.x, groundY, target.z) and colours it by kind
   * (pickup: taxi yellow, dropoff: sky blue). Pass null (or a non-finite target) to hide it.
   */
  setTarget(target, groundY = 0) {
    if (!target || typeof target !== 'object' || !Number.isFinite(target.x) || !Number.isFinite(target.z)) {
      this.target = null;
      this.beacons.visible = false;
      return;
    }
    const kind = target.kind === 'dropoff' ? 'dropoff' : 'pickup';
    const ground = finite(groundY, 0);
    this.target = { x: target.x, z: target.z, kind };
    this.beacons.position.set(target.x, ground, target.z);
    this.beacons.visible = true;

    const color = BEACON_COLOR[kind];
    this.ringMaterial.color.setHex(color);
    this.beamMaterial.color.setHex(color);
    this.gemMaterial.color.setHex(color);
    this._restBeacon();
  }

  /**
   * Poses the helicopter, spins the rotors and pulses the beacon. `state` is only read, never mutated:
   * { active, x, y, z, yaw, bank, tilt }. dt is clamped to 0.1 s; `now` (seconds) drives the beacon pulse
   * when non-zero, otherwise the accumulated clamped time does, so callers may omit it.
   */
  update(dt, state, now = 0) {
    const step = Number.isFinite(dt) ? clamp(dt, 0, DT_MAX) : 0;
    const s = state && typeof state === 'object' ? state : EMPTY_STATE;
    const active = !!s.active;

    const x = finite(s.x);
    const y = finite(s.y);
    const z = finite(s.z);
    const yaw = finite(s.yaw);
    const bank = finite(s.bank);
    const tilt = finite(s.tilt);
    this.group.position.set(x, y, z);
    this.group.rotation.set(-tilt, yaw, -bank, 'YXZ');

    this.beaconTime += step;

    // Main rotor: 28 rad/s at full power, coasting down when the heli is inactive.
    const mainTarget = active ? MAIN_SPIN : 0;
    this.rotorSpeed = moveToward(this.rotorSpeed, mainTarget, (mainTarget > this.rotorSpeed ? MAIN_ACCEL : MAIN_DECEL) * step);
    this.mainAngle = wrapAngle(this.mainAngle + this.rotorSpeed * step);
    this.mainRotor.rotation.y = this.mainAngle;

    // Tail rotor: faster, in the YZ plane, around X.
    const tailTarget = active ? TAIL_SPIN : 0;
    this.tailSpeed = moveToward(this.tailSpeed, tailTarget, (tailTarget > this.tailSpeed ? TAIL_ACCEL : TAIL_DECEL) * step);
    this.tailAngle = wrapAngle(this.tailAngle + this.tailSpeed * step);
    this.tailRotor.rotation.x = this.tailAngle;

    // A faint translucent disc appears once the blades are really turning.
    const blur = this.rotorSpeed / MAIN_SPIN;
    this.rotorBlur.visible = blur > 0.04;
    this.rotorBlurMaterial.opacity = 0.085 * blur;

    if (this.beacons.visible) {
      const t = Number.isFinite(now) && now !== 0 ? now : this.beaconTime;
      const wave = 0.5 + 0.5 * Math.sin(t * 3.2);
      const wave2 = 0.5 + 0.5 * Math.sin(t * 2.6 + 1.3);

      this.beaconRing.scale.setScalar(0.9 + 0.12 * wave);
      this.ringMaterial.opacity = 0.5 + 0.4 * wave;

      const beamScale = 0.94 + 0.08 * wave2;
      this.beaconBeam.scale.set(beamScale, 1, beamScale);
      this.beamMaterial.opacity = 0.09 + 0.09 * wave2;

      const gemScale = 0.85 + 0.25 * wave2;
      this.beaconGem.scale.set(gemScale, gemScale * GEM_STRETCH, gemScale);
      this.beaconGem.position.y = GEM_Y + 1.4 * Math.sin(t * 2.1);
      this.beaconGem.rotation.y = t * 1.5;
      this.gemMaterial.opacity = 0.68 + 0.3 * wave2;
    }
  }

  /**
   * Chase camera: 17 m behind the helicopter and opposite its forward vector, elevated by state.pitch
   * (default 0.3 rad, clamped to [-0.08, 0.85]), looking 3 m ahead of it. Never dips below
   * groundAt(camX, camZ) + 1.5. Forces fov = HELI_FOV (and near / far) and refreshes the projection matrix.
   */
  updateCamera(camera, state, { groundAt = FLAT_GROUND, near = CAMERA_NEAR, far = CAMERA_FAR } = {}) {
    if (!camera) return;
    const s = state && typeof state === 'object' ? state : EMPTY_STATE;
    const x = finite(s.x);
    const y = finite(s.y);
    const z = finite(s.z);
    const yaw = finite(s.yaw);
    const pitch = clamp(finite(s.pitch, PITCH_DEFAULT), PITCH_MIN, PITCH_MAX);

    let projectionChanged = false;
    if (camera.fov !== HELI_FOV) {
      camera.fov = HELI_FOV;
      projectionChanged = true;
    }
    if (Number.isFinite(near) && camera.near !== near) {
      camera.near = near;
      projectionChanged = true;
    }
    if (Number.isFinite(far) && camera.far !== far) {
      camera.far = far;
      projectionChanged = true;
    }
    if (projectionChanged && typeof camera.updateProjectionMatrix === 'function') camera.updateProjectionMatrix();

    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    const back = Math.cos(pitch) * CHASE_BACK;
    const up = Math.sin(pitch) * CHASE_BACK;

    const camX = x - fx * back;
    const camZ = z - fz * back;
    let camY = y + CHASE_UP + up;
    const ground = groundAt(camX, camZ);
    const floorY = (Number.isFinite(ground) ? ground : 0) + CHASE_CLEARANCE;
    if (camY < floorY) camY = floorY;

    camera.position.set(camX, camY, camZ);
    camera.lookAt(x + fx * CHASE_LOOK_AHEAD, y + CHASE_LOOK_UP, z + fz * CHASE_LOOK_AHEAD);
    camera.updateMatrixWorld();
  }

  /** Removes both groups from the scene and frees their geometries and shared materials. */
  dispose() {
    const geometries = new Set();
    const materials = new Set();
    for (const root of [this.group, this.beacons]) {
      root.traverse((o) => {
        if (o.geometry) geometries.add(o.geometry);
        if (o.material) {
          for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
        }
      });
      root.removeFromParent();
      root.visible = false;
    }
    for (const g of geometries) g.dispose();
    for (const m of materials) m.dispose();
    this.target = null;
  }

  // ---------------------------------------------------------------------------------------------------------------

  _buildModel() {
    const group = this.group;
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitSphere = new THREE.SphereGeometry(1, 14, 10);
    const mats = (this.materials = makeMaterials());
    const box = (material, x, y, z, w, h, d, opts = {}) =>
      put(group, unitBox, material, x, y, z, { ...opts, sx: w, sy: h, sz: d });
    const cyl = (rTop, rBottom, h, seg = 10) => new THREE.CylinderGeometry(rTop, rBottom, h, seg);

    // Fuselage pod (taxi yellow), dark belly keel and tinted canopy bubble at the nose.
    put(group, unitSphere, mats.yellow, POD.x, POD.y, POD.z, { sx: POD.sx, sy: POD.sy, sz: POD.sz, name: 'heli-body' });
    put(group, unitSphere, mats.ink, 0, -0.48, -0.15, { sx: 0.935, sy: 0.62, sz: 1.57, name: 'heli-belly' });
    put(group, unitSphere, mats.glass, 0, 0.47, -0.93, { sx: 0.8, sy: 0.56, sz: 0.92, name: 'heli-canopy' });

    // Side windows: curved glass patches on the pod ellipsoid with a slightly wider ink gasket underneath.
    for (const side of [1, -1]) {
      for (const [z0, z1] of [[-0.52, 0.04], [0.2, 0.78]]) {
        put(group, podWindowGeometry(1.006, side, z0 - 0.04, z1 + 0.04, 0.28, 0.74), mats.ink, POD.x, POD.y, POD.z, {
          sx: POD.sx, sy: POD.sy, sz: POD.sz, name: 'heli-window-frame',
        });
        put(group, podWindowGeometry(1.016, side, z0, z1, 0.32, 0.7), mats.glass, POD.x, POD.y, POD.z, {
          sx: POD.sx, sy: POD.sy, sz: POD.sz, name: 'heli-window',
        });
      }
    }

    // Taxi checker band around both flanks of the pod.
    buildCheckerBand(group, unitBox, mats);

    // Warm headlights low on the nose.
    for (const side of [1, -1]) {
      put(group, unitSphere, mats.warmLight, side * 0.45, -0.17, -1.57, { sx: 0.13, sy: 0.1, sz: 0.1, cast: false, name: 'heli-headlight' });
    }

    // Roof TAXI sign: ink housing and foot, glowing yellow faces front and back.
    box(mats.ink, 0, 0.975, -0.3, 0.5, 0.12, 0.16, { name: 'heli-taxi-foot' });
    box(mats.ink, 0, 1.075, -0.3, 0.64, 0.2, 0.2, { name: 'heli-taxi-frame' });
    for (const dz of [-0.1025, 0.1025]) {
      box(mats.signLight, 0, 1.075, -0.3 + dz, 0.5, 0.125, 0.045, { cast: false, name: 'heli-taxi-panel' });
    }

    // Cream engine cowling with an ink top cover, side intakes and twin exhausts.
    box(mats.cream, 0, 0.58, 1.22, 1.16, 0.78, 1.25, { name: 'heli-cowling' });
    box(mats.ink, 0, 0.985, 1.2, 0.82, 0.07, 0.92, { name: 'heli-cowling-top' });
    for (const side of [1, -1]) {
      box(mats.ink, side * 0.59, 0.6, 1.25, 0.06, 0.3, 0.55, { name: 'heli-intake' });
      put(group, cyl(0.085, 0.085, 0.38, 8), mats.metal, side * 0.3, 0.66, 1.9, { rx: Math.PI / 2, name: 'heli-exhaust' });
    }

    // Mast fairing, mast, and the main rotor (hub at y = 1.35, four blades, 9.44 m diameter).
    put(group, cyl(0.2, 0.28, 0.3), mats.ink, 0, 0.96, 0.02, { name: 'heli-mast-fairing' });
    put(group, cyl(0.065, 0.065, 0.44, 8), mats.metal, 0, 1.14, 0.02, { name: 'heli-mast' });

    const mainRotor = new THREE.Group();
    mainRotor.name = 'heli-main-rotor';
    mainRotor.position.set(0, 1.35, 0.02);
    group.add(mainRotor);
    put(mainRotor, cyl(0.17, 0.17, 0.17), mats.ink, 0, 0, 0, { name: 'heli-rotor-hub' });
    put(mainRotor, new THREE.ConeGeometry(0.13, 0.18, 10), mats.ink, 0, 0.165, 0, { name: 'heli-rotor-cap' });
    put(mainRotor, unitBox, mats.ink, 0, 0.03, 0, { sx: 0.56, sy: 0.06, sz: 0.16, name: 'heli-rotor-grip' });
    put(mainRotor, unitBox, mats.ink, 0, 0.03, 0, { sx: 0.16, sy: 0.06, sz: 0.56, name: 'heli-rotor-grip' });
    for (let k = 0; k < 4; k++) {
      const arm = new THREE.Group();
      arm.rotation.y = (k * Math.PI) / 2;
      mainRotor.add(arm);
      // Blade spans x = 0.28 .. 4.72 from the hub; the yellow tip covers its last 0.56 m.
      put(arm, unitBox, mats.blade, 2.5, 0, 0, { sx: 4.44, sy: 0.045, sz: 0.27, name: 'heli-rotor-blade' });
      put(arm, unitBox, mats.yellow, 4.44, 0, 0, { sx: 0.56, sy: 0.052, sz: 0.285, name: 'heli-rotor-tip' });
    }
    const rotorBlurMaterial = new THREE.MeshBasicMaterial({ color: INK, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const rotorBlur = put(mainRotor, new THREE.CircleGeometry(4.72, 36), rotorBlurMaterial, 0, -0.02, 0, { rx: -Math.PI / 2, cast: false, name: 'heli-rotor-disc' });
    rotorBlur.visible = false;
    rotorBlur.renderOrder = 1;

    // Tail boom: tapered ink tube from inside the cowling to the fin, with a yellow and a cream pin band.
    put(group, cyl(0.14, 0.3, 3.0, 12), mats.ink, 0, 0.42, 3.05, { rx: Math.PI / 2, name: 'heli-boom' });
    put(group, cyl(0.271, 0.292, 0.4, 12), mats.yellow, 0, 0.42, 2.16, { rx: Math.PI / 2, name: 'heli-boom-band' });
    put(group, cyl(0.248, 0.258, 0.2, 12), mats.cream, 0, 0.42, 2.66, { rx: Math.PI / 2, name: 'heli-boom-pin' });

    // Horizontal stabiliser with yellow winglets and wingtip nav lights (red left / port, green right / starboard).
    box(mats.ink, 0, 0.5, 4.02, 1.04, 0.075, 0.38, { name: 'heli-stabiliser' });
    for (const side of [1, -1]) {
      box(mats.yellow, side * 0.52, 0.6, 4.02, 0.055, 0.38, 0.34, { name: 'heli-winglet' });
      put(group, unitSphere, side > 0 ? mats.navGreen : mats.navRed, side * 0.555, 0.62, 3.92, {
        sx: 0.07, sy: 0.07, sz: 0.07, cast: false, name: side > 0 ? 'heli-nav-green' : 'heli-nav-red',
      });
    }

    // Swept tail fin, kept below the main rotor plane (top at y ≈ 1.19), with an ink cap and white strobe.
    const fin = new THREE.Group();
    fin.name = 'heli-fin';
    fin.position.set(0, 0.42, 4.4);
    fin.rotation.x = 0.32;
    group.add(fin);
    put(fin, unitBox, mats.yellow, 0, 0.33, 0, { sx: 0.1, sy: 0.76, sz: 0.58, name: 'heli-fin-blade' });
    put(fin, unitBox, mats.ink, 0, 0.65, 0, { sx: 0.106, sy: 0.11, sz: 0.6, name: 'heli-fin-cap' });
    put(fin, unitSphere, mats.strobe, 0, 0.73, 0, { sx: 0.05, sy: 0.05, sz: 0.05, cast: false, name: 'heli-strobe' });

    // Tail rotor on the right flank of the fin: two crossed blades with yellow tips, spinning around X.
    const tailRotor = new THREE.Group();
    tailRotor.name = 'heli-tail-rotor';
    tailRotor.position.set(0.19, 0.78, 4.63);
    group.add(tailRotor);
    put(tailRotor, cyl(0.1, 0.1, 0.26, 8), mats.ink, -0.09, 0, 0, { rz: Math.PI / 2, name: 'heli-tail-hub' });
    put(tailRotor, unitBox, mats.blade, 0, 0, 0, { sx: 0.045, sy: 0.84, sz: 0.1, name: 'heli-tail-blade' });
    put(tailRotor, unitBox, mats.blade, 0, 0, 0, { sx: 0.045, sy: 0.1, sz: 0.84, name: 'heli-tail-blade' });
    for (const dir of [1, -1]) {
      put(tailRotor, unitBox, mats.yellow, 0, dir * 0.37, 0, { sx: 0.05, sy: 0.13, sz: 0.11, name: 'heli-tail-tip' });
      put(tailRotor, unitBox, mats.yellow, 0, 0, dir * 0.37, { sx: 0.05, sy: 0.11, sz: 0.13, name: 'heli-tail-tip' });
    }

    // Decorative tail bumper under the boom.
    put(group, cyl(0.035, 0.045, 0.36, 6), mats.ink, 0, 0.17, 4.27, { rx: 0.45, name: 'heli-tail-skid' });

    // Skids: two tubes along Z (bottoms at y = -1.595), upturned front tips and four struts into the belly.
    for (const side of [1, -1]) {
      put(group, cyl(0.095, 0.095, 3.1, 10), mats.metal, side * 0.72, -1.5, -0.15, { rx: Math.PI / 2, name: 'heli-skid' });
      put(group, cyl(0.095, 0.095, 0.56, 10), mats.metal, side * 0.72, -1.36, -1.9425, { rx: -Math.PI / 3, name: 'heli-skid-tip' });
      put(group, unitSphere, mats.metal, side * 0.72, -1.5, -1.7, { sx: 0.095, sy: 0.095, sz: 0.095, name: 'heli-skid-elbow' });
      for (const z of [-0.72, 0.6]) {
        put(group, cyl(0.055, 0.055, 0.76, 8), mats.metal, side * 0.6, -1.13, z, { rz: side * 0.33, name: 'heli-strut' });
      }
    }

    return { mainRotor, tailRotor, rotorBlur, rotorBlurMaterial };
  }

  _buildBeacon() {
    const b = this.beacons;
    const color = BEACON_COLOR.pickup;

    // Flat landing ring just above the ground; polygon offset keeps it clear of the terrain mesh.
    this.ringMaterial = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      fog: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(RING_INNER, RING_OUTER, 64), this.ringMaterial);
    ring.name = 'heli-beacon-ring';
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = RING_Y;
    ring.renderOrder = 10;
    b.add(ring);
    this.beaconRing = ring;

    // Tall translucent light column, visible from altitude (fog is off so it survives distance).
    this.beamMaterial = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.15, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      fog: false, toneMapped: false,
    });
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(BEAM_RADIUS_TOP, BEAM_RADIUS_BOTTOM, BEAM_HEIGHT, 20, 1, true), this.beamMaterial);
    beam.name = 'heli-beacon-beam';
    beam.position.y = BEAM_Y;
    beam.renderOrder = 9;
    b.add(beam);
    this.beaconBeam = beam;

    // Floating diamond marker at ~28 m.
    this.gemMaterial = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
    });
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(GEM_RADIUS, 0), this.gemMaterial);
    gem.name = 'heli-beacon-gem';
    gem.position.y = GEM_Y;
    gem.scale.set(1, GEM_STRETCH, 1);
    gem.renderOrder = 11;
    b.add(gem);
    this.beaconGem = gem;
  }

  /** Puts the beacon meshes at their rest pose until the next pulse tick. */
  _restBeacon() {
    this.beaconRing.scale.setScalar(1);
    this.ringMaterial.opacity = 0.8;
    this.beaconBeam.scale.set(1, 1, 1);
    this.beamMaterial.opacity = 0.15;
    this.beaconGem.scale.set(1, GEM_STRETCH, 1);
    this.beaconGem.position.y = GEM_Y;
    this.beaconGem.rotation.y = 0;
    this.gemMaterial.opacity = 0.9;
  }
}
