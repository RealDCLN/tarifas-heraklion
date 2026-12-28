// The taxi helicopter view: procedural model, beacons, pose, rotor spin and chase camera, checked headlessly in Node.
// Run: node tools/test.mjs src/heli/view.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { HeliView, HELI_FOV } from './view.js';

const TAXI = 0xf2b008;
const SKY = 0x38bdf8;
const TAU = Math.PI * 2;

const near = (actual, expected, eps = 1e-6, what = '') =>
  assert.ok(Math.abs(actual - expected) <= eps, `${what}: expected ${expected}, got ${actual}`);
const mod = (a) => ((a % TAU) + TAU) % TAU;
const idle = (extra = {}) => ({ active: false, x: 0, y: 0, z: 0, yaw: 0, bank: 0, tilt: 0, ...extra });
const named = (root, name) => {
  const found = [];
  root.traverse((o) => { if (o.name === name) found.push(o); });
  return found;
};

function makeView() {
  const scene = new THREE.Scene();
  const view = new HeliView(scene);
  return { scene, view };
}

test('construction: a hidden group named heli and a hidden beacon group, both in the scene', () => {
  assert.equal(HELI_FOV, 62);
  const { scene, view } = makeView();
  assert.ok(view.group instanceof THREE.Group);
  assert.equal(view.group.name, 'heli');
  assert.equal(view.group.visible, false);
  assert.equal(view.group.parent, scene);
  assert.ok(view.beacons instanceof THREE.Group);
  assert.equal(view.beacons.visible, false);
  assert.equal(view.beacons.parent, scene);
  assert.equal(view.target, null);
});

test('model: procedural, faces -Z, skids near y = -1.6, rotor at y = 1.35 with a 9-10 m span', () => {
  const { view } = makeView();
  view.group.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(view.group);

  // skid bottoms and overall top (rotor hub cap)
  near(bounds.min.y, -1.6, 0.06, 'skid bottoms');
  assert.ok(bounds.max.y > 1.5 && bounds.max.y < 1.72, `top ${bounds.max.y}`);
  assert.ok(bounds.max.y - bounds.min.y > 3.1, 'model is about 3.2 m tall');
  // the rotor sets the width: 9.44 m tip to tip
  const span = bounds.max.x - bounds.min.x;
  near(span, 9.44, 0.05, 'rotor diameter');
  assert.ok(span >= 9 && span <= 10);
  // nose at negative Z, tail at positive Z
  const bodyBox = new THREE.Box3().setFromObject(view.group.getObjectByName('heli-body'));
  assert.ok(bodyBox.min.z < -1.7 && bodyBox.min.z > -1.9, `nose ${bodyBox.min.z}`);
  assert.ok(bodyBox.max.z > 1.4 && bodyBox.max.z < 1.6, `pod rear ${bodyBox.max.z}`);
  const canopy = view.group.getObjectByName('heli-canopy');
  const boom = view.group.getObjectByName('heli-boom');
  assert.ok(canopy.position.z < 0, 'canopy is forward');
  assert.ok(boom.position.z > 2.5, 'boom is aft');
  assert.ok(bounds.max.z > 5.0, `tail rotor extent ${bounds.max.z}`);

  // main rotor at y = 1.35, four blades reaching 4.72 m from the hub
  near(view.mainRotor.position.y, 1.35, 1e-9);
  near(view.mainRotor.position.x, 0, 1e-9);
  const blades = [];
  view.mainRotor.traverse((o) => { if (o.name === 'heli-rotor-blade') blades.push(o); });
  assert.equal(blades.length, 4);
  for (const blade of blades) {
    near(blade.position.x + blade.scale.x / 2, 4.72, 1e-9, 'blade reach');
    assert.equal(blade.geometry.type, 'BoxGeometry');
  }
  const tips = [];
  view.group.traverse((o) => { if (o.name === 'heli-rotor-tip') tips.push(o); });
  assert.equal(tips.length, 4);
  // nothing in the tail sticks up through the main rotor plane
  for (const name of ['heli-fin-blade', 'heli-fin-cap', 'heli-strobe']) {
    const tailTop = new THREE.Box3().setFromObject(view.group.getObjectByName(name)).max.y;
    assert.ok(tailTop < 1.35 - 0.1, `${name} top ${tailTop} clears the blades`);
  }
  const tailTips = [];
  view.tailRotor.traverse((o) => { if (o.name === 'heli-tail-tip') tailTips.push(o); });
  assert.equal(tailTips.length, 4);
  assert.equal(named(view.tailRotor, 'heli-tail-blade').length, 2);

  // skids, struts, headlights, TAXI sign, winglets and nav lights
  for (const [name, count] of [['heli-skid', 2], ['heli-strut', 4], ['heli-headlight', 2], ['heli-taxi-frame', 1], ['heli-taxi-panel', 2], ['heli-winglet', 2], ['heli-nav-red', 1], ['heli-nav-green', 1], ['heli-window', 4]]) {
    assert.equal(named(view.group, name).length, count, name);
  }
  const skid = named(view.group, 'heli-skid')[0];
  near(skid.position.y - skid.geometry.parameters.radiusBottom, -1.595, 1e-9, 'skid bottom');
  // port (left, -X) is red, starboard (right, +X) is green when facing -Z
  assert.ok(view.group.getObjectByName('heli-nav-red').position.x < 0);
  assert.ok(view.group.getObjectByName('heli-nav-green').position.x > 0);
  // yellow livery body, ink belly, grey glass, emissive sign
  assert.equal(view.group.getObjectByName('heli-body').material.color.getHex(), TAXI);
  assert.equal(view.group.getObjectByName('heli-belly').material.color.getHex(), 0x1b1a17);
  assert.equal(view.group.getObjectByName('heli-canopy').material.color.getHex(), 0x16242c);
  assert.ok(view.group.getObjectByName('heli-taxi-panel').material.emissiveIntensity > 0.5);
  // checker band: two instanced meshes, half and half, alternating ink / cream
  const ink = view.group.getObjectByName('heli-checker-ink');
  const cream = view.group.getObjectByName('heli-checker-cream');
  assert.ok(ink instanceof THREE.InstancedMesh && cream instanceof THREE.InstancedMesh);
  assert.equal(ink.count, 20);
  assert.equal(cream.count, 20);
  assert.equal(ink.material.color.getHex(), 0x1b1a17);
  assert.equal(cream.material.color.getHex(), 0xf4efe2);

  // shared texture-free materials, modest draw calls, castShadow on the solid parts, receiveShadow nowhere
  const materials = new Set();
  let meshes = 0;
  let casters = 0;
  view.group.traverse((o) => {
    if (!o.isMesh) return;
    meshes++;
    if (o.castShadow) casters++;
    assert.equal(o.receiveShadow, false, `${o.name} receives no shadow`);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      assert.equal(m.map, null, `${o.name} has no texture map`);
      materials.add(m.uuid);
    }
  });
  assert.ok(meshes >= 60 && meshes <= 80, `mesh / draw call count ${meshes}`);
  assert.ok(casters >= 55, `shadow casters ${casters}`);
  assert.ok(materials.size <= 13, `unique materials ${materials.size}`);
  const body = view.group.getObjectByName('heli-body');
  assert.equal(body.castShadow, true);
  assert.equal(body.material, view.group.getObjectByName('heli-rotor-tip').material, 'one shared yellow material');
});

test('show(): toggles the heli only; beacon visibility stays tied to the target', () => {
  const { view } = makeView();
  view.show(true);
  assert.equal(view.group.visible, true);
  assert.equal(view.beacons.visible, false);

  view.setTarget({ x: 10, z: 20, kind: 'pickup' }, 3);
  view.show(false);
  assert.equal(view.group.visible, false);
  assert.equal(view.beacons.visible, true);
  view.show(true);
  assert.equal(view.group.visible, true);
  assert.equal(view.beacons.visible, true);

  view.setTarget(null);
  assert.equal(view.beacons.visible, false);
  view.show(true);
  assert.equal(view.group.visible, true);
  assert.equal(view.beacons.visible, false);
});

test('setTarget(): places the beacon at (x, groundY, z), colours it by kind and hides it on null', () => {
  const { view } = makeView();
  const input = { x: 120, z: -80, kind: 'pickup' };
  view.setTarget(input, 5);
  assert.equal(view.beacons.visible, true);
  assert.deepEqual(view.target, { x: 120, z: -80, kind: 'pickup' });
  assert.deepEqual(input, { x: 120, z: -80, kind: 'pickup' }, 'caller object is not mutated');
  assert.notEqual(view.target, input, 'target is copied');
  assert.deepEqual(view.beacons.position.toArray(), [120, 5, -80]);

  const { beaconRing: ring, beaconBeam: beam, beaconGem: gem } = view;
  assert.equal(ring.name, 'heli-beacon-ring');
  assert.equal(beam.name, 'heli-beacon-beam');
  assert.equal(gem.name, 'heli-beacon-gem');
  // flat ring: RingGeometry 16..20, rotated flat, at groundY + 0.8
  assert.equal(ring.geometry.type, 'RingGeometry');
  near(ring.geometry.parameters.innerRadius, 16, 0.01);
  near(ring.geometry.parameters.outerRadius, 20, 0.01);
  near(Math.abs(ring.rotation.x), Math.PI / 2, 1e-9);
  near(ring.position.y, 0.8, 1e-9);
  // open-ended translucent beam, radius ~2.5, height ~140, centred at 70
  assert.equal(beam.geometry.type, 'CylinderGeometry');
  assert.equal(beam.geometry.parameters.openEnded, true);
  near(beam.geometry.parameters.height, 140, 0.5);
  near(beam.geometry.parameters.radiusBottom, 2.6, 0.4);
  near(beam.geometry.parameters.radiusTop, 1.7, 0.4);
  near(beam.position.y, 70, 1e-9);
  // diamond marker floating around 28 m
  assert.equal(gem.geometry.type, 'OctahedronGeometry');
  near(gem.position.y, 28, 0.05);

  for (const [mesh, mat] of [[ring, view.ringMaterial], [beam, view.beamMaterial], [gem, view.gemMaterial]]) {
    assert.equal(mat.color.getHex(), TAXI, `${mesh.name} pickup colour`);
    assert.equal(mesh.material, mat);
    assert.equal(mat.transparent, true);
    assert.equal(mat.depthWrite, false);
    assert.equal(mat.blending, THREE.AdditiveBlending);
    assert.equal(mat.fog, false);
    assert.equal(mesh.castShadow, false);
    assert.ok(mesh.renderOrder >= 5, `${mesh.name} renderOrder ${mesh.renderOrder}`);
  }
  assert.equal(view.ringMaterial.polygonOffset, true);
  assert.equal(ring.visible && beam.visible && gem.visible, true);

  // switching to dropoff recolours every part and, without groundY, puts the beacon at y = 0
  view.setTarget({ x: -40, z: 33, kind: 'dropoff' });
  assert.deepEqual(view.beacons.position.toArray(), [-40, 0, 33]);
  assert.deepEqual(view.target, { x: -40, z: 33, kind: 'dropoff' });
  for (const mat of [view.ringMaterial, view.beamMaterial, view.gemMaterial]) assert.equal(mat.color.getHex(), SKY, 'dropoff colour');

  // unknown kind falls back to pickup, non-finite ground falls back to 0
  view.setTarget({ x: 1, z: 2, kind: 'other' }, NaN);
  assert.equal(view.target.kind, 'pickup');
  assert.equal(view.ringMaterial.color.getHex(), TAXI);
  assert.deepEqual(view.beacons.position.toArray(), [1, 0, 2]);

  // null, missing or non-finite targets hide the beacon
  view.setTarget(null);
  assert.equal(view.beacons.visible, false);
  assert.equal(view.target, null);
  view.setTarget({ x: 1, z: 2, kind: 'pickup' });
  assert.equal(view.beacons.visible, true);
  view.setTarget({ x: NaN, z: 2, kind: 'pickup' });
  assert.equal(view.beacons.visible, false);
  assert.equal(view.target, null);
  view.setTarget({ x: 1, z: 2, kind: 'pickup' });
  view.setTarget(undefined);
  assert.equal(view.beacons.visible, false);
});

test('update(): poses the group with yaw, bank-right and nose-down in YXZ order, without touching state', () => {
  const { view } = makeView();
  const state = Object.freeze({ active: true, x: 10, y: 20, z: 30, yaw: 0.7, bank: 0.25, tilt: 0.12 });
  view.update(0.05, state, 0);
  assert.deepEqual(view.group.position.toArray(), [10, 20, 30]);
  assert.equal(view.group.rotation.order, 'YXZ');
  near(view.group.rotation.y, 0.7, 1e-12, 'yaw');
  near(view.group.rotation.x, -0.12, 1e-12, 'tilt > 0 pitches the nose down');
  near(view.group.rotation.z, -0.25, 1e-12, 'bank > 0 rolls the right side down');

  // geometric checks: right flank (+X) dips when banking right, nose (-Z) dips when tilting down
  view.update(0.05, { active: true, x: 0, y: 0, z: 0, yaw: 0, bank: 0.3, tilt: 0 }, 0);
  view.group.updateMatrixWorld(true);
  const right = new THREE.Vector3(1, 0, 0).transformDirection(view.group.matrixWorld);
  assert.ok(right.y < -0.25, `right flank y ${right.y}`);

  view.update(0.05, { active: true, x: 0, y: 0, z: 0, yaw: 0, bank: 0, tilt: 0.3 }, 0);
  view.group.updateMatrixWorld(true);
  const nose = new THREE.Vector3(0, 0, -1).transformDirection(view.group.matrixWorld);
  assert.ok(nose.y < -0.25, `nose y ${nose.y}`);

  // yaw = 0 faces -Z, yaw = +π/2 faces -X
  view.update(0.05, { active: true, x: 0, y: 0, z: 0, yaw: 0, bank: 0, tilt: 0 }, 0);
  view.group.updateMatrixWorld(true);
  const f0 = new THREE.Vector3(0, 0, -1).transformDirection(view.group.matrixWorld);
  near(f0.x, 0, 1e-9); near(f0.z, -1, 1e-9);
  view.update(0.05, { active: true, x: 0, y: 0, z: 0, yaw: Math.PI / 2, bank: 0, tilt: 0 }, 0);
  view.group.updateMatrixWorld(true);
  const f1 = new THREE.Vector3(0, 0, -1).transformDirection(view.group.matrixWorld);
  near(f1.x, -1, 1e-9); near(f1.z, 0, 1e-9);
});

test('update(): rotors spin up to 28 / 58 rad/s, clamp dt to 0.1 s and coast down when inactive', () => {
  const { view } = makeView();
  const active = Object.freeze({ active: true, x: 0, y: 30, z: 0, yaw: 0, bank: 0, tilt: 0 });

  // A huge dt counts as 0.1 s only, so one active step reaches just accel * 0.1 rad/s and spins by speed * 0.1.
  view.update(5, active, 0);
  near(view.rotorSpeed, 5.5, 1e-9, 'main speed after clamped step');
  near(view.tailSpeed, 12, 1e-9, 'tail speed after clamped step');
  near(view.mainRotor.rotation.y, 0.55, 1e-9, 'main angle after clamped step');
  near(view.tailRotor.rotation.x, 1.2, 1e-9, 'tail angle after clamped step');
  assert.equal(view.rotorBlur.visible, true);

  // spin up to full speed
  for (let i = 0; i < 40; i++) view.update(0.05, active, 0);
  near(view.rotorSpeed, 28, 1e-9, 'main full speed');
  near(view.tailSpeed, 58, 1e-9, 'tail full speed');
  assert.equal(view.mainRotor.rotation.order, 'XYZ');
  near(view.rotorBlurMaterial.opacity, 0.085, 1e-9);
  assert.equal(view.rotorBlur.visible, true);

  // at steady speed each rotor advances speed * dt (mod 2π), around Y for main and X for tail
  const m0 = view.mainRotor.rotation.y;
  const t0 = view.tailRotor.rotation.x;
  view.update(0.05, active, 0);
  near(mod(view.mainRotor.rotation.y - m0), 28 * 0.05, 1e-9, 'main step');
  near(mod(view.tailRotor.rotation.x - t0), 58 * 0.05, 1e-9, 'tail step');

  // non-finite or negative dt does not move anything or produce NaN
  const m1 = view.mainRotor.rotation.y;
  const t1 = view.tailRotor.rotation.x;
  view.update(NaN, active, 0);
  view.update(Infinity, active, 0);
  view.update(-1, active, 0);
  assert.equal(view.mainRotor.rotation.y, m1);
  assert.equal(view.tailRotor.rotation.x, t1);
  assert.equal(view.rotorSpeed, 28);
  assert.equal(view.tailSpeed, 58);

  // inactive: wind down to rest and hide the blur disc
  const parked = Object.freeze({ ...active, active: false });
  for (let i = 0; i < 60; i++) view.update(0.05, parked, 0);
  near(view.rotorSpeed, 0, 1e-9);
  near(view.tailSpeed, 0, 1e-9);
  const held = view.mainRotor.rotation.y;
  view.update(0.05, parked, 0);
  assert.equal(view.mainRotor.rotation.y, held);
  assert.equal(view.rotorBlur.visible, false);
  assert.equal(view.rotorBlurMaterial.opacity, 0);

  // restarting ramps up again
  view.update(0.1, active, 0);
  near(view.rotorSpeed, 5.5, 1e-9);
  assert.equal(view.rotorBlur.visible, true);
});

test('update(): missing or non-finite state never leaks NaN into the scene graph', () => {
  const { view } = makeView();
  view.update(0.05, Object.freeze({ active: true, x: NaN, y: undefined, z: Infinity, yaw: NaN, bank: 'left', tilt: null }), 0);
  view.update(0.05, null, 0);
  view.update(NaN, undefined, NaN);
  view.update(0.05, { active: true, x: 3, y: 7, z: -2, yaw: 0.2, bank: 0.1, tilt: -0.1 }, 0);
  view.group.updateMatrixWorld(true);

  assert.deepEqual(view.group.position.toArray(), [3, 7, -2]);
  for (const v of [...view.group.rotation.toArray().slice(0, 3), ...view.group.matrixWorld.elements]) assert.ok(Number.isFinite(v));
  for (const v of view.mainRotor.rotation.toArray().slice(0, 3)) assert.ok(Number.isFinite(v));
  for (const v of view.tailRotor.rotation.toArray().slice(0, 3)) assert.ok(Number.isFinite(v));
  assert.ok(Number.isFinite(view.rotorSpeed) && Number.isFinite(view.tailSpeed));

  // non-finite state alone leaves the heli at the origin, upright
  view.update(0.05, { active: true, x: NaN, y: NaN, z: NaN, yaw: NaN, bank: NaN, tilt: NaN }, 0);
  assert.deepEqual(view.group.position.toArray(), [0, 0, 0]);
  for (const angle of view.group.rotation.toArray().slice(0, 3)) near(angle, 0, 0, 'upright rotation');
});

test('update(): the beacon pulses deterministically with now or with accumulated time', () => {
  const { view } = makeView();
  view.setTarget({ x: 5, z: 7, kind: 'dropoff' }, 2);
  const { beaconRing: ring, beaconBeam: beam, beaconGem: gem } = view;
  const snap = () => ({
    ringScale: ring.scale.x,
    ringOpacity: view.ringMaterial.opacity,
    beamScale: beam.scale.x,
    beamOpacity: view.beamMaterial.opacity,
    gemY: gem.position.y,
    gemScale: gem.scale.y,
    gemRot: gem.rotation.y,
    gemOpacity: view.gemMaterial.opacity,
  });

  view.update(0.05, idle(), 0.3);
  const a = snap();
  view.update(0.05, idle(), 0.9);
  const b = snap();
  assert.notEqual(a.ringScale, b.ringScale);
  assert.notEqual(a.ringOpacity, b.ringOpacity);
  assert.notEqual(a.beamScale, b.beamScale);
  assert.notEqual(a.beamOpacity, b.beamOpacity);
  assert.notEqual(a.gemY, b.gemY);
  assert.notEqual(a.gemScale, b.gemScale);
  assert.notEqual(a.gemRot, b.gemRot);
  assert.notEqual(a.gemOpacity, b.gemOpacity);

  for (const s of [a, b]) {
    assert.ok(s.ringOpacity >= 0.5 && s.ringOpacity <= 0.9, `ring opacity ${s.ringOpacity}`);
    assert.ok(s.ringScale >= 0.9 && s.ringScale <= 1.02, `ring scale ${s.ringScale}`);
    assert.ok(s.beamOpacity >= 0.09 && s.beamOpacity <= 0.18, `beam opacity ${s.beamOpacity}`);
    assert.ok(s.beamScale >= 0.94 && s.beamScale <= 1.02, `beam scale ${s.beamScale}`);
    assert.ok(s.gemOpacity >= 0.68 && s.gemOpacity <= 0.98, `gem opacity ${s.gemOpacity}`);
    assert.ok(Math.abs(s.gemScale / 1.45 - 0.85) <= 0.25 + 1e-9, 'gem keeps its diamond proportions');
    assert.ok(Math.abs(s.gemY - 28) <= 1.4 + 1e-9, `gem bobs around 28 m: ${s.gemY}`);
    assert.ok(Number.isFinite(s.gemRot) && s.gemRot !== 0);
  }
  // exact values for now = 0.3
  near(a.ringScale, 0.9 + 0.12 * (0.5 + 0.5 * Math.sin(0.3 * 3.2)), 1e-12);
  near(a.gemRot, 0.3 * 1.5, 1e-12);

  // deterministic: a second view fed the same inputs matches exactly
  const { view: twin } = makeView();
  twin.setTarget({ x: 5, z: 7, kind: 'dropoff' }, 2);
  twin.update(0.05, idle(), 0.3);
  twin.update(0.05, idle(), 0.9);
  assert.deepEqual(
    [twin.beaconRing.scale.x, twin.ringMaterial.opacity, twin.beaconBeam.scale.x, twin.beamMaterial.opacity, twin.beaconGem.position.y, twin.beaconGem.scale.y, twin.beaconGem.rotation.y, twin.gemMaterial.opacity],
    [b.ringScale, b.ringOpacity, b.beamScale, b.beamOpacity, b.gemY, b.gemScale, b.gemRot, b.gemOpacity],
  );

  // without now (default 0) the internally accumulated clamped time keeps the pulse alive
  twin.update(0.1, idle());
  const c = [twin.beaconRing.scale.x, twin.ringMaterial.opacity, twin.beaconGem.position.y, twin.beaconGem.rotation.y];
  twin.update(0.1, idle());
  const d = [twin.beaconRing.scale.x, twin.ringMaterial.opacity, twin.beaconGem.position.y, twin.beaconGem.rotation.y];
  for (let i = 0; i < c.length; i++) assert.notEqual(c[i], d[i], `accumulated pulse channel ${i}`);
  // a non-finite now falls back to the accumulated clock too
  twin.update(0.1, idle(), NaN);
  assert.ok(Number.isFinite(twin.beaconRing.scale.x) && Number.isFinite(twin.gemMaterial.opacity));

  // hidden beacon is left untouched by update
  view.setTarget(null);
  const rest = snap();
  view.update(0.1, idle(), 5);
  assert.deepEqual(snap(), rest);
});

test('updateCamera(): chase camera sits behind the heli, runs at fov 62 and looks 3 m ahead', () => {
  const { view } = makeView();
  const camera = new THREE.PerspectiveCamera(56, 16 / 9, 0.35, 40000);
  const state = Object.freeze({ active: true, x: 100, y: 50, z: -200, yaw: 0 });
  view.updateCamera(camera, state, { groundAt: () => 0 });

  assert.equal(camera.fov, HELI_FOV);
  assert.equal(camera.fov, 62);
  const f = 1 / Math.tan(THREE.MathUtils.degToRad(HELI_FOV / 2));
  near(camera.projectionMatrix.elements[5], f, 1e-6, 'projection reflects HELI_FOV');
  assert.equal(camera.near, 0.35);
  assert.equal(camera.far, 40000);

  // default pitch 0.3 rad: 17 m behind, 17 * sin(pitch) up, target raised 1.4 m
  const pitch = 0.3;
  const back = Math.cos(pitch) * 17;
  const up = Math.sin(pitch) * 17;
  near(camera.position.x, 100, 1e-9);
  near(camera.position.y, 50 + 1.4 + up, 1e-9);
  near(camera.position.z, -200 + back, 1e-9);

  // matrixWorld refreshed in the same call
  near(camera.matrixWorld.elements[12], camera.position.x, 1e-9);
  near(camera.matrixWorld.elements[13], camera.position.y, 1e-9);
  near(camera.matrixWorld.elements[14], camera.position.z, 1e-9);

  // looks at (x + fx * 3, y + 1.3, z + fz * 3) = (100, 51.3, -203)
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const look = new THREE.Vector3(100, 51.3, -203).sub(camera.position).normalize();
  near(dir.x, look.x, 1e-9); near(dir.y, look.y, 1e-9); near(dir.z, look.z, 1e-9);

  // it is behind the heli: horizontal offset opposes the forward vector and is 17 * cos(pitch) long
  const fx = -Math.sin(state.yaw);
  const fz = -Math.cos(state.yaw);
  const along = (camera.position.x - state.x) * fx + (camera.position.z - state.z) * fz;
  near(along, -back, 1e-6);
  near(Math.hypot(camera.position.x - state.x, camera.position.z - state.z), back, 1e-6);
});

test('updateCamera(): follows yaw and pitch (clamped), applies near/far, re-applies fov after resize, respects the ground', () => {
  const { view } = makeView();
  const camera = new THREE.PerspectiveCamera(40, 1.5, 1, 1000);

  // yaw = +π/2 faces -X, so the camera sits on +X behind it; explicit pitch 0.6 and near/far
  view.updateCamera(camera, { x: 10, y: 40, z: 5, yaw: Math.PI / 2, pitch: 0.6 }, { groundAt: () => 0, near: 0.5, far: 5000 });
  const back = Math.cos(0.6) * 17;
  const up = Math.sin(0.6) * 17;
  near(camera.position.x, 10 + back, 1e-9);
  near(camera.position.y, 40 + 1.4 + up, 1e-9);
  near(camera.position.z, 5, 1e-9);
  assert.equal(camera.fov, 62);
  assert.equal(camera.near, 0.5);
  assert.equal(camera.far, 5000);
  const dir = camera.getWorldDirection(new THREE.Vector3());
  const look = new THREE.Vector3(7, 41.3, 5).sub(camera.position).normalize();
  near(dir.x, look.x, 1e-9); near(dir.y, look.y, 1e-9); near(dir.z, look.z, 1e-9);

  // 45° yaw: forward = (-√½, -√½); camera goes to (+√½ back, +√½ back)
  view.updateCamera(camera, { x: 0, y: 100, z: 0, yaw: Math.PI / 4, pitch: 0.3 }, { groundAt: () => 0 });
  const b3 = Math.cos(0.3) * 17;
  near(camera.position.x, Math.SQRT1_2 * b3, 1e-9);
  near(camera.position.z, Math.SQRT1_2 * b3, 1e-9);
  assert.equal(camera.near, 0.35, 'default near restored');
  assert.equal(camera.far, 40000, 'default far restored');

  // pitch is clamped to [-0.08, 0.85]
  view.updateCamera(camera, { x: 0, y: 100, z: 0, yaw: 0, pitch: 99 }, { groundAt: () => 0 });
  near(camera.position.z, Math.cos(0.85) * 17, 1e-6, 'high pitch back');
  near(camera.position.y, 101.4 + Math.sin(0.85) * 17, 1e-6, 'high pitch up');
  view.updateCamera(camera, { x: 0, y: 100, z: 0, yaw: 0, pitch: -99 }, { groundAt: () => 0 });
  near(camera.position.z, Math.cos(-0.08) * 17, 1e-6, 'low pitch back');
  near(camera.position.y, 101.4 + Math.sin(-0.08) * 17, 1e-6, 'low pitch up');

  // floor: camera y >= groundAt(camX, camZ) + 1.5, and groundAt is asked about the camera's x/z
  let seen = null;
  view.updateCamera(camera, { x: 0, y: 10, z: 0, yaw: 0, pitch: 0.3 }, {
    groundAt: (gx, gz) => { seen = [gx, gz]; return 200; },
  });
  const rawBack = Math.cos(0.3) * 17;
  near(seen[0], 0, 1e-9);
  near(seen[1], rawBack, 1e-9);
  near(camera.position.y, 201.5, 1e-9, 'clamped to ground + 1.5');
  // non-finite ground height counts as 0, so a very low heli still keeps the camera at 1.5
  view.updateCamera(camera, { x: 0, y: -50, z: 0, yaw: 0, pitch: -0.08 }, { groundAt: () => NaN });
  near(camera.position.y, 1.5, 1e-9);

  // fov is forced back to HELI_FOV after a resize overwrites it, and the projection matrix is refreshed
  camera.fov = 50;
  camera.updateProjectionMatrix();
  const stale = camera.projectionMatrix.elements[5];
  view.updateCamera(camera, { x: 0, y: 10, z: 0, yaw: 0 }, { groundAt: () => 0 });
  assert.equal(camera.fov, 62);
  assert.notEqual(camera.projectionMatrix.elements[5], stale);
  near(camera.projectionMatrix.elements[5], 1 / Math.tan(THREE.MathUtils.degToRad(31)), 1e-6);
});

test('updateCamera(): non-finite or missing state and ground still leave a finite camera', () => {
  const { view } = makeView();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.35, 40000);
  const check = () => {
    camera.updateMatrixWorld(true);
    assert.equal(camera.fov, 62);
    for (const v of [...camera.position.toArray(), ...camera.quaternion.toArray(), ...camera.matrixWorld.elements]) {
      assert.ok(Number.isFinite(v));
    }
  };
  view.updateCamera(camera, Object.freeze({ x: NaN, y: Infinity, z: undefined, yaw: 'north', pitch: NaN }), { groundAt: () => 0 });
  check();
  near(camera.position.y, 1.4 + Math.sin(0.3) * 17, 1e-9, 'defaults to origin, yaw 0, pitch 0.3');
  view.updateCamera(camera, null);
  check();
  view.updateCamera(camera, { x: 5, y: 5, z: 5, yaw: 0, pitch: 0.3 }, { groundAt: () => Infinity });
  check();
});

test('dispose(): removes both groups from the scene, hides them and forgets the target', () => {
  const { scene, view } = makeView();
  view.show(true);
  view.setTarget({ x: 1, z: 2, kind: 'pickup' });
  view.dispose();
  assert.equal(view.group.parent, null);
  assert.equal(view.beacons.parent, null);
  assert.equal(view.group.visible, false);
  assert.equal(view.beacons.visible, false);
  assert.equal(view.target, null);
  assert.equal(scene.children.length, 0);
});
