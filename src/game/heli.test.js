// The air taxi without a browser, a map or a clock: the pilot's stick and the terrain are handed in, and everything it reports is checked.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AirTaxi, HELI, Helicopter } from './heli.js';

const TAU = Math.PI * 2;
const open = (x, z) => ({ x, z }); // empty sky: no walls anywhere
const near = (actual, expected, eps = 1e-9, msg = '') => assert.ok(Math.abs(actual - expected) <= eps, msg + ': ' + actual + ' is not within ' + eps + ' of ' + expected);

test('the helicopter is tuned with the agreed numbers', () => {
  assert.deepEqual(HELI, {
    SPEED: 30, STRAFE: 20, VERTICAL: 12, TURN_RATE: 1.8, ACCEL: 4.5, VERT_ACCEL: 4,
    LOOK_SENS: 0.003, PITCH_MIN: -0.08, PITCH_MAX: 0.85, START_HEIGHT: 46,
    MIN_CLEARANCE: 3, MAX_ALT: 700, PICK_RADIUS: 38, PICK_MAX_ALT: 95, JOB_WAIT: 2.5,
  });
});

// Motion that has been left behind: no velocity, no lean, no speed.
const still = (h) => {
  for (const k of ['vx', 'vy', 'vz', 'bank', 'tilt', 'speed']) assert.equal(h[k], 0, k);
};

test('entering sets the pose and clears stale motion; leaving parks it where it was', () => {
  const h = new Helicopter();
  assert.equal(h.active, false);
  assert.equal(h.update(0.1, { forward: 1, lift: 1 }), h, 'an inactive update is a no-op and returns the helicopter');
  still(h);
  assert.equal(h.speed, 0);
  assert.equal(h.altitude, 0);

  h.enter({ x: 10, y: 60, z: -20, yaw: 0.4, pitch: 0.5, ground: 12 });
  assert.equal(h.active, true);
  assert.deepEqual([h.x, h.y, h.z, h.yaw, h.pitch, h.ground], [10, 60, -20, 0.4, 0.5, 12]);
  assert.equal(h.altitude, 48);
  still(h);

  h.enter({ x: 1, y: HELI.START_HEIGHT, z: 2 });
  assert.deepEqual([h.yaw, h.pitch, h.ground, h.altitude], [0, 0.3, 0, HELI.START_HEIGHT], 'defaults: level, nose down a little, at y minus ground');

  h.update(0.1, { forward: 1, turn: 1, strafe: 1, lift: 1 }, { clampXZ: open });
  assert.ok(h.speed > 0 && h.bank > 0 && h.tilt > 0 && h.y > HELI.START_HEIGHT);
  h.leave();
  assert.equal(h.active, false);
  still(h);
  const parked = [h.x, h.y, h.z, h.yaw];
  h.update(0.1, { forward: 1, lift: -1 }, { clampXZ: open });
  assert.deepEqual([h.x, h.y, h.z, h.yaw], parked, 'nothing moves while inactive');
});

test('looking turns the head freely and nods it only between its stops', () => {
  const h = new Helicopter();
  h.look(100, 100);
  assert.deepEqual([h.yaw, h.pitch], [0, 0], 'ignored before entering');

  h.enter({ x: 0, y: 50, z: 0 });
  h.look(100, 0);
  near(h.yaw, -0.3);
  near(h.pitch, 0.3, 1e-12);
  h.look(0, 1000);
  assert.equal(h.pitch, HELI.PITCH_MAX);
  near(h.yaw, -0.3);
  h.look(0, -1000);
  assert.equal(h.pitch, HELI.PITCH_MIN);
  h.look(-50, 20);
  near(h.yaw, -0.15);
  near(h.pitch, -0.02);
  h.look(NaN, undefined);
  near(h.yaw, -0.15);
  near(h.pitch, -0.02);
});

test('forward flies north at yaw zero, and speed builds and fades the way drag allows', () => {
  const h = new Helicopter().enter({ x: 0, y: 100, z: 0 });
  const dt = 0.05;
  h.update(dt, { forward: 1 }, { clampXZ: open });
  const first = HELI.SPEED * (1 - Math.exp(-dt * HELI.ACCEL));
  near(h.vx, 0);
  near(h.vz, -first);
  assert.ok(h.z < 0 && h.x === 0, 'heading -Z is north');
  near(h.speed, first);
  assert.equal(h.y, 100, 'no lift, no climb');

  for (let i = 0; i < 400; i++) h.update(dt, { forward: 1 }, { clampXZ: open });
  near(h.vz, -HELI.SPEED, 0.01);
  near(h.speed, HELI.SPEED, 0.01);
  const cruise = h.z;
  h.update(dt, { forward: 0 }, { clampXZ: open });
  near(h.vz, -HELI.SPEED * Math.exp(-dt * HELI.ACCEL), 1e-6, 'released, it coasts down smoothly');
  assert.ok(h.z < cruise);
});

test('right is +X at yaw zero, and a positive turn swings the nose to the right', () => {
  const h = new Helicopter().enter({ x: 0, y: 100, z: 0 });
  for (let i = 0; i < 100; i++) h.update(0.05, { strafe: 1 }, { clampXZ: open });
  near(h.vx, HELI.STRAFE, 0.01);
  near(h.vz, 0);
  assert.ok(h.x > 0 && h.z === 0);

  h.enter({ x: 0, y: 100, z: 0 });
  h.update(0.1, { turn: 1 }, { clampXZ: open });
  near(h.yaw, -HELI.TURN_RATE * 0.1);
  near(h.heading, HELI.TURN_RATE * 0.1);
  h.yaw = -Math.PI / 2;
  near(h.heading, Math.PI / 2, 1e-12, 'a quarter turn right is east');
  h.yaw = -TAU;
  assert.equal(h.heading, 0);

  // A quarter turn right faces east (+X), where forward is +X and right is south (+Z).
  h.enter({ x: 0, y: 100, z: 0, yaw: -Math.PI / 2 });
  for (let i = 0; i < 100; i++) h.update(0.05, { forward: 1 }, { clampXZ: open });
  near(h.vx, HELI.SPEED, 0.01);
  near(h.vz, 0, 1e-3);
  assert.ok(h.x > 0 && Math.abs(h.z) < 1e-9);

  h.enter({ x: 0, y: 100, z: 0, yaw: -Math.PI / 2 });
  for (let i = 0; i < 100; i++) h.update(0.05, { strafe: 1 }, { clampXZ: open });
  near(h.vx, 0, 1e-3);
  near(h.vz, HELI.STRAFE, 0.01);
  assert.ok(h.z > 0 && Math.abs(h.x) < 1e-9);
});

test('lifting climbs at VERTICAL, stops at the ceiling, and descending stops at the clearance floor', () => {
  const h = new Helicopter().enter({ x: 0, y: 50, z: 0 });
  h.update(0.1, { lift: 1 }, { clampXZ: open });
  near(h.vy, HELI.VERTICAL * (1 - Math.exp(-0.1 * HELI.VERT_ACCEL)));
  assert.ok(h.y > 50);
  for (let i = 0; i < 800; i++) h.update(0.1, { lift: 1 }, { clampXZ: open });
  assert.equal(h.y, HELI.MAX_ALT);
  assert.equal(h.vy, 0, 'no upward speed is kept against the ceiling');
  assert.equal(h.altitude, HELI.MAX_ALT);

  h.enter({ x: 0, y: 6, z: 0 });
  for (let i = 0; i < 400; i++) h.update(0.1, { lift: -1 }, { clampXZ: open });
  assert.equal(h.y, HELI.MIN_CLEARANCE);
  assert.equal(h.vy, 0, 'no downward speed is kept into the ground');
  assert.equal(h.altitude, HELI.MIN_CLEARANCE);
  h.update(0.1, { lift: 1 }, { clampXZ: open });
  assert.ok(h.vy > 0 && h.y > HELI.MIN_CLEARANCE, 'and it can leave the floor again');
});

test('time and input are clamped, a long frame is worth a tenth of a second, and nonsense counts as zero', () => {
  const a = new Helicopter().enter({ x: 0, y: 100, z: 0 });
  const b = new Helicopter().enter({ x: 0, y: 100, z: 0 });
  const c = new Helicopter().enter({ x: 0, y: 100, z: 0 });
  a.update(5, { forward: 1, strafe: -9, lift: 5 }, { clampXZ: open });
  b.update(0.1, { forward: 1, strafe: -1, lift: 1 }, { clampXZ: open });
  for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'vx', 'vy', 'vz', 'bank', 'tilt', 'speed', 'altitude']) assert.equal(a[k], b[k], k);

  c.update(-3, { forward: 1 }, { clampXZ: open });
  assert.deepEqual([c.x, c.y, c.z, c.vx, c.vy, c.vz, c.bank, c.tilt], [0, 100, 0, 0, 0, 0, 0, 0]);
  c.update(0.1, { forward: 1 }, { clampXZ: open });
  const k = Math.exp(-0.1 * HELI.ACCEL);
  const first = -HELI.SPEED * (1 - k);
  near(c.vz, first);
  c.update(0.1, { forward: NaN, strafe: 'right', turn: Infinity, lift: undefined }, { clampXZ: open });
  near(c.vz, first * k, 1e-9, 'NaN and missing inputs are neutral');
  near(c.vx, 0);
  near(c.vy, 0);
  assert.equal(c.yaw, 0);
});

test('the world clamps the way on the map, keeps no speed into its edge, and the ground pushes up', () => {
  const h = new Helicopter().enter({ x: 1, y: 100, z: 2 });
  h.update(0.1, {}, {});
  assert.deepEqual([h.x, h.z], [0, 0], 'without clampXZ the only place on the map is the origin');

  const env = {
    clampXZ: (x, z) => ({ x: Math.min(20, x), z }), // a wall along the east edge at x = 20
    heightAt: (x, z) => x * 0.5 + 10, // rises eastwards
  };
  h.enter({ x: 19, y: 100, z: 0 });
  for (let i = 0; i < 30; i++) h.update(0.05, { forward: 1, strafe: 1 }, env);
  assert.equal(h.x, 20);
  assert.equal(h.vx, 0, 'the eastern edge keeps no sideways speed');
  assert.ok(h.z < 0 && h.vz < 0, 'the part along the edge carries on northwards');
  assert.equal(h.ground, 20, 'heightAt is asked about the clamped position');
  assert.equal(h.altitude, h.y - 20);

  h.enter({ x: 0, y: 5, z: 0 });
  h.update(0, {}, { heightAt: () => 40 });
  assert.deepEqual([h.ground, h.y, h.altitude], [40, 43, 3], 'a hill rising under it lifts it clear');

  h.enter({ x: 0, y: 50, z: 0 });
  h.update(0.1, {}, { clampXZ: open, heightAt: () => NaN });
  assert.deepEqual([h.ground, h.y], [0, 50], 'a nonsense ground height counts as sea level');
  h.enter({ x: 0, y: 50, z: 0 });
  h.update(0.1, { lift: 1 }, { clampXZ: open, heightAt: (x, z) => 10 + x + z });
  assert.equal(h.ground, 10);
  assert.equal(h.altitude, h.y - 10);
});

test('the cabin banks right into a right turn and a right slide, and dips its nose for forward speed', () => {
  const ease = 1 - Math.exp(-0.05 * 5);
  const fly = (input, steps = 1) => {
    const h = new Helicopter().enter({ x: 0, y: 100, z: 0 });
    for (let i = 0; i < steps; i++) h.update(0.05, input, { clampXZ: open });
    return h;
  };
  let h = fly({ turn: 1 });
  near(h.bank, 0.28 * ease);
  assert.ok(h.bank > 0, 'banking right is positive');
  assert.equal(h.tilt, 0);
  near(fly({ strafe: 1 }).bank, 0.07 * ease);
  near(fly({ strafe: -1 }).bank, -0.07 * ease);
  near(fly({ turn: 1, strafe: 1 }).bank, 0.35 * ease);
  near(fly({ turn: -1, strafe: -1 }).bank, -0.35 * ease);

  h = fly({ forward: 1 });
  near(h.tilt, 0.12 * ease);
  assert.ok(h.tilt > 0, 'nose down is positive');
  near(fly({ forward: -1 }).tilt, -0.12 * ease);
  assert.equal(fly({ forward: 1 }).bank, 0);

  h = fly({ turn: 1, strafe: -1, forward: -1 }, 400);
  near(h.bank, 0.21, 1e-6, 'a right turn with a left slide leans less');
  near(h.tilt, -0.12, 1e-6);
  assert.ok(h.bank <= 0.35 && h.tilt >= -0.12 && h.tilt <= 0.12);
});

const HARBOUR = [
  { name: 'Λιμάνι', x: 0, z: 0 },
  { name: 'Κνωσός', x: 1200, z: 0 },
  { name: 'Φορτέτσα', x: 0, z: -1800 },
  { name: 'Ξηροκρήνη', x: -900, z: 300 },
];

test('a shift starts with a pickup and a distinct dropoff, priced in whole euros, without touching the caller\'s places', () => {
  const calls = [];
  const places = HARBOUR.map((p) => ({ ...p }));
  const taxi = new AirTaxi({ places, random: () => { calls.push(1); return 0; }, wait: 1 });
  assert.equal(taxi.stage, 'off');
  assert.equal(taxi.target, null);
  assert.equal(taxi.distance(0, 0), Infinity);
  assert.equal(taxi.wait, 1);

  taxi.start(places, 0, 0);
  // From the harbour, Κνωσός (1200 m), Φορτέτσα (1800 m) and Ξηροκρήνη (949 m) are in the pickup band; roll 0 picks the first.
  // From Κνωσός, every other place is in the dropoff band; roll 0 picks the harbour again, 1200 m back.
  assert.equal(taxi.stage, 'pickup');
  assert.deepEqual(taxi.target, { name: 'Κνωσός', x: 1200, z: 0, kind: 'pickup' });
  assert.deepEqual(taxi.from, { name: 'Κνωσός', x: 1200, z: 0 });
  assert.deepEqual(taxi.to, { name: 'Λιμάνι', x: 0, z: 0 });
  assert.equal(taxi.fare, 21, '8 + 1200 / 90 = 21.33');
  assert.equal(taxi.distance(0, 0), 1200);
  assert.equal(taxi.targetDistance, 1200);
  assert.deepEqual([taxi.completed, taxi.earned, taxi.waitLeft], [0, 0, 0]);
  assert.equal(calls.length, 2, 'one roll for the pickup, one for the dropoff');

  assert.deepEqual(places[0], { name: 'Λιμάνι', x: 0, z: 0 }, 'the caller\'s places are never written to');
  places[1].x = 9e9;
  assert.equal(taxi.target.x, 1200, 'and later edits to them do not move a job in progress');
});

test('pickups are rolled from the 350–3000 m band and dropoffs from distinct places 700–5000 m from the pickup', () => {
  const places = [
    { name: 'P', x: 0, z: 0 },
    { name: 'tooNear', x: 699, z: 0 },
    { name: 'edge700', x: 700, z: 0 },
    { name: 'edge5000', x: 5000, z: 0 },
    { name: 'tooFar', x: 5001, z: 0 },
  ];
  // From (-1000, 0), the pickup band holds P (1000 m), tooNear (1699 m) and edge700 (1700 m); roll 0 picks P.
  // From P, only edge700 and edge5000 are both distinct and in 700–5000 m.
  const drop = (r) => {
    const seq = [0, r]; // first roll picks the pickup, second the dropoff
    const taxi = new AirTaxi({ places, random: () => seq.shift() ?? 0 });
    taxi.start(places, -1000, 0);
    assert.equal(taxi.from.name, 'P');
    assert.ok(taxi.to.name !== taxi.from.name);
    return taxi.to.name;
  };
  assert.equal(drop(0), 'edge700');
  assert.equal(drop(0.49), 'edge700');
  assert.equal(drop(0.5), 'edge5000');
  assert.equal(drop(0.99), 'edge5000');
  assert.equal(drop(1), 'edge5000', 'a roll of exactly 1 still lands on the last candidate');
  assert.equal(drop(-3), 'edge700', 'and a nonsense roll lands on the first');

  // Pickup band edges: 349 m is too close, 350 m and 3000 m are in, 3001 m is too far.
  const edges = [
    { name: 'near', x: 349, z: 0 },
    { name: 'edge350', x: 350, z: 0 },
    { name: 'edge3000', x: 3000, z: 0 },
    { name: 'past', x: 3001, z: 0 },
  ];
  const pick = (r) => {
    const taxi = new AirTaxi({ places: edges, random: () => r });
    taxi.start(edges, 0, 0);
    return taxi.from.name;
  };
  assert.equal(pick(0), 'edge350');
  assert.equal(pick(0.499), 'edge350');
  assert.equal(pick(0.5), 'edge3000');
  assert.equal(pick(0.999), 'edge3000');

  // With nothing in either band: the nearest place is the pickup, the farthest other place is the dropoff.
  const clustered = [
    { name: 'far', x: 100, z: 250 },
    { name: 'middle', x: 200, z: 0 },
    { name: 'nearest', x: 100, z: 0 },
  ];
  const taxi = new AirTaxi({ places: clustered, random: () => 0.9 });
  taxi.start(clustered, 0, 0);
  assert.deepEqual([taxi.from.name, taxi.to.name], ['nearest', 'far']);
});

test('a full shift: pickup, dropoff, a wait, then the next job offered near where the last one ended', () => {
  const places = [
    { name: 'A', x: 500, z: 0 },
    { name: 'B', x: 1300, z: 0 },
    { name: 'C', x: 1300, z: -1000 },
    { name: 'D', x: 1300, z: 1000 },
    { name: 'E', x: 1300, z: 5000 },
  ];
  // Start (0,0): pickup band [A, B, C, D] -> A; from A dropoff band [B, C, D] -> B.
  // After the wait at B (1300,0): pickup band [A, C, D] -> C; from C dropoff band [A, B, D] -> D.
  const rolls = [0, 0, 0.5, 0.99];
  let roll = 0;
  const taxi = new AirTaxi({ places, random: () => rolls[roll++], wait: 1.25 });
  const events = [];
  const opts = { onPickup: (e) => events.push(['pickup', e]), onDeliver: (e) => events.push(['deliver', e]) };
  const AB = { from: { name: 'A', x: 500, z: 0 }, to: { name: 'B', x: 1300, z: 0 } };
  const CD = { from: { name: 'C', x: 1300, z: -1000 }, to: { name: 'D', x: 1300, z: 1000 } };

  taxi.start(places, 0, 0);
  assert.deepEqual([taxi.stage, taxi.from.name, taxi.to.name, taxi.fare, taxi.distance(0, 0)], ['pickup', 'A', 'B', 17, 500]);

  // At the pickup pad: the passenger boards and the job becomes its dropoff.
  taxi.update(0.016, { x: 500, z: 0, y: 40 }, opts);
  assert.equal(taxi.stage, 'dropoff');
  assert.deepEqual(taxi.target, { name: 'B', x: 1300, z: 0, kind: 'dropoff' });
  assert.equal(taxi.distance(500, 0), 800);
  assert.equal(taxi.targetDistance, 800);
  assert.deepEqual(events, [['pickup', { ...AB, fare: 17 }]]);

  // En route it reports the shrinking distance and nothing else.
  taxi.update(0.016, { x: 900, z: 0, y: 40 }, opts);
  assert.deepEqual([taxi.stage, taxi.targetDistance], ['dropoff', 400]);
  assert.equal(events.length, 1);

  // Over the dropoff: delivered and paid, then a wait with no target.
  assert.equal(taxi.update(0.016, { x: 1300, z: 0, y: 40 }, opts), null);
  assert.deepEqual([taxi.stage, taxi.target, taxi.waitLeft, taxi.completed, taxi.earned], ['wait', null, 1.25, 1, 17]);
  assert.equal(taxi.distance(1300, 0), Infinity);
  assert.deepEqual(events[1], ['deliver', { ...AB, fare: 17, completed: 1, earned: 17 }]);

  // Waiting: no target, no new job, no rng spent.
  assert.equal(taxi.update(0.5, { x: 1300, z: 0, y: 40 }, opts), null);
  assert.deepEqual([taxi.stage, taxi.target, taxi.waitLeft, events.length, roll], ['wait', null, 0.75, 2, 2]);

  // The wait runs out: the next pickup is chosen around where the helicopter is now, and it is not the old dropoff.
  assert.equal(taxi.update(0.75, { x: 1300, z: 0, y: 40 }, opts), taxi.target);
  assert.equal(taxi.stage, 'pickup');
  assert.deepEqual(taxi.target, { name: 'C', x: 1300, z: -1000, kind: 'pickup' });
  assert.deepEqual([taxi.from.name, taxi.to.name, taxi.fare, taxi.distance(1300, 0)], ['C', 'D', 30, 1000]);
  assert.deepEqual([taxi.waitLeft, events.length, roll], [0, 2, 4], 'choosing the next job is not a pickup yet');

  taxi.update(0.016, { x: 1300, z: -1000, y: 40 }, opts);
  taxi.update(0.016, { x: 1300, z: 1000, y: 40 }, opts);
  assert.deepEqual(events.slice(2), [
    ['pickup', { ...CD, fare: 30 }],
    ['deliver', { ...CD, fare: 30, completed: 2, earned: 47 }],
  ]);
  assert.deepEqual([taxi.stage, taxi.target, taxi.waitLeft, taxi.completed, taxi.earned], ['wait', null, 1.25, 2, 47]);

  // A fresh shift clears the books and starts over.
  taxi.start(places, 1300, 0);
  assert.deepEqual([taxi.stage, taxi.completed, taxi.earned, taxi.waitLeft], ['pickup', 0, 0, 0]);
});

test('a boarding or a dropoff needs the pad radius and a height above the terrain between -1 and 95 m', () => {
  const places = [{ name: 'P', x: 1000, z: 0 }, { name: 'D', x: 1800, z: 0 }];
  const taxi = new AirTaxi({ places, random: () => 0, wait: 5 });
  let pickups = 0, delivers = 0;
  const opts = { heightAt: () => 10, onPickup: () => pickups++, onDeliver: () => delivers++ };
  taxi.start(places, 0, 0);
  assert.deepEqual([taxi.from.name, taxi.to.name, taxi.fare], ['P', 'D', 17]);

  // 38 m is the edge of the pad: 38.01 m is too far.
  taxi.update(0.016, { x: 1000 + 38.01, z: 0, y: 20 }, opts);
  assert.equal(pickups, 0);
  // Ground here is 10 m: 105.01 m up is 95.01 m over it, too high; 8.99 m is 1.01 m under it, too low.
  taxi.update(0.016, { x: 1000, z: 0, y: 105.01 }, opts);
  taxi.update(0.016, { x: 1000, z: 0, y: 8.99 }, opts);
  assert.equal(pickups, 0);
  assert.deepEqual([taxi.stage, taxi.target], ['pickup', { name: 'P', x: 1000, z: 0, kind: 'pickup' }]);

  // 38 m away and 1 m under the terrain is tolerated: the passenger is waiting right there.
  taxi.update(0.016, { x: 1038, z: 0, y: 9 }, opts);
  assert.equal(pickups, 1);
  assert.deepEqual([taxi.stage, taxi.target], ['dropoff', { name: 'D', x: 1800, z: 0, kind: 'dropoff' }]);
  assert.equal(taxi.distance(1038, 0), 762);
  assert.equal(taxi.targetDistance, 762);

  // At the dropoff, 95.01 m over the ground is too high even though 38 m would be close enough horizontally.
  taxi.update(0.016, { x: 1800 - 10, z: 0, y: 105.01 }, opts);
  assert.equal(delivers, 0);
  // 95 m over the ground counts, even though y itself (105 m) is above 95 m.
  taxi.update(0.016, { x: 1800, z: 0, y: 105 }, opts);
  assert.equal(delivers, 1);
  assert.deepEqual([taxi.stage, taxi.target, taxi.completed], ['wait', null, 1]);
  // Standing there afterwards is just waiting.
  taxi.update(0.016, { x: 1800, z: 0, y: 105 }, opts);
  assert.deepEqual([delivers, taxi.completed, taxi.stage], [1, 1, 'wait']);
});

test('one boarding and one delivery at most per tick, with payload copies that cannot rewrite the job', () => {
  const places = [{ name: 'P', x: 1000, z: 0 }, { name: 'D', x: 1700, z: 0 }];
  const taxi = new AirTaxi({ places, random: () => 0, wait: 2 });
  const log = [];
  const opts = { onPickup: (e) => log.push(['pickup', e]), onDeliver: (e) => log.push(['deliver', e]) };
  taxi.start(places, 0, 0);
  assert.equal(taxi.fare, 16, '700 m: 8 + 7.78 rounded');

  const atP = { x: 1000, z: 0, y: 30 };
  taxi.update(0, atP, opts);
  taxi.update(0, atP, opts);
  taxi.update(0.016, atP, opts);
  assert.equal(log.length, 1);
  assert.equal(log[0][0], 'pickup');

  const atD = { x: 1700, z: 0, y: 30 };
  taxi.update(0.016, atD, opts); // delivered
  taxi.update(0.016, atD, opts); // waiting
  taxi.update(0, atD, opts); // still waiting, even with no time passing
  taxi.update(0.016, atD, opts);
  assert.deepEqual(log.map(([kind]) => kind), ['pickup', 'deliver']);
  assert.deepEqual([taxi.stage, taxi.target, taxi.completed, taxi.earned], ['wait', null, 1, 16]);
  near(taxi.waitLeft, 2 - 0.032); // two 16 ms ticks after the delivery tick itself

  const AB = { from: { name: 'P', x: 1000, z: 0 }, to: { name: 'D', x: 1700, z: 0 } };
  assert.deepEqual(log[0][1], { ...AB, fare: 16 });
  assert.deepEqual(log[1][1], { ...AB, fare: 16, completed: 1, earned: 16 });
  log[1][1].to.x = 9999;
  log[1][1].earned = 1e6;
  assert.deepEqual([taxi.to.x, taxi.earned], [1700, 16], 'the callback got copies');
});

test('the fare is whole euros: eight plus one per ninety metres, halves rounding up, and never below eight', () => {
  // A is the only pickup in range from (-400, 0); with nothing else within 700 m of A, B is the farthest fallback dropoff.
  const job = (bx) => {
    const places = [{ name: 'A', x: 0, z: 0 }, { name: 'B', x: bx, z: 0 }];
    const taxi = new AirTaxi({ places, random: () => 0 });
    taxi.start(places, -400, 0);
    assert.deepEqual([taxi.from.name, taxi.to.name], ['A', 'B'], 'bx=' + bx);
    return taxi;
  };
  const fares = [[0, 8], [5, 8], [44, 8], [45, 9], [135, 10], [700, 16], [720, 16], [5000, 64]];
  for (const [metres, euros] of fares) {
    const taxi = job(metres);
    assert.equal(taxi.fare, euros, metres + ' m');
    assert.ok(Number.isInteger(taxi.fare));
    assert.equal(taxi.fare, Math.max(8, Math.round(8 + metres / 90)), 'formula at ' + metres + ' m');
  }
});

test('unusable places are dropped, and fewer than two usable places means no work at all', () => {
  const junk = [
    { name: 'Good', x: 1000, z: 0 },
    { name: 'Far', x: 1800, z: 0, note: 'extra fields are not carried into jobs' },
    null,
    'not a place',
    { name: '', x: 10, z: 10 },
    { name: '   ', x: 10, z: 10 },
    { name: 'NaN x', x: NaN, z: 10 },
    { name: 'Infinite z', x: 10, z: Infinity },
    { name: 'String x', x: '10', z: 10 },
    { x: 10, z: 10 },
    { name: 42, x: 100, z: 100 }, // a number is no name to show a passenger
  ];
  const taxi = new AirTaxi({ places: junk, random: () => 0 });
  assert.deepEqual(taxi.places, [{ name: 'Good', x: 1000, z: 0 }, { name: 'Far', x: 1800, z: 0 }]);
  taxi.start(junk, 0, 0);
  assert.equal(taxi.stage, 'pickup');
  assert.deepEqual(taxi.target, { name: 'Good', x: 1000, z: 0, kind: 'pickup' });
  assert.deepEqual(taxi.to, { name: 'Far', x: 1800, z: 0 });

  // Defaults: no places, no work, default wait, never a crash.
  const idle = new AirTaxi();
  assert.deepEqual([idle.places, idle.stage, idle.target, idle.wait, idle.waitLeft], [[], 'off', null, HELI.JOB_WAIT, 0]);
  assert.equal(idle.update(1, { x: 0, z: 0, y: 0 }), null);
  assert.equal(idle.distance(0, 0), Infinity);

  // One usable place (the rest junk): still no job, no target, no events.
  const solo = new AirTaxi({ places: [{ name: 'Only', x: 100, z: 0 }], random: () => 0, wait: 1 });
  assert.equal(solo.stage, 'off');
  const boom = () => { throw new Error('no event may fire without a job'); };
  assert.equal(solo.update(1, { x: 100, z: 0, y: 20 }, { onPickup: boom, onDeliver: boom }), null);
  solo.start([{ name: 'Only', x: 100, z: 0 }, null, { name: '', x: 0, z: 0 }], 0, 0);
  assert.deepEqual([solo.stage, solo.target, solo.from, solo.to, solo.fare], ['off', null, null, null, 0]);
  assert.equal(solo.distance(100, 0), Infinity);
  assert.equal(solo.update(1, { x: 100, z: 0, y: 20 }, { onPickup: boom, onDeliver: boom }), null);
  solo.start([], 0, 0);
  assert.equal(solo.stage, 'off');

  // If the list runs dry while waiting, the next job simply never comes and the books stay.
  const dry = new AirTaxi({ places: [{ name: 'Good', x: 1000, z: 0 }, { name: 'Far', x: 1800, z: 0 }], random: () => 0, wait: 1 });
  dry.start(undefined, 0, 0); // no list given: keep the places from the constructor
  assert.equal(dry.stage, 'pickup');
  dry.update(0.016, { x: 1000, z: 0, y: 20 });
  dry.update(0.016, { x: 1800, z: 0, y: 20 });
  assert.deepEqual([dry.stage, dry.completed, dry.earned], ['wait', 1, 17], '800 m is 17 euros');
  dry.places = dry.places.slice(0, 1);
  assert.equal(dry.update(1, { x: 1800, z: 0, y: 20 }), null);
  assert.deepEqual([dry.stage, dry.target, dry.completed, dry.earned], ['off', null, 1, 17]);
});

test('distance measures flat to the current target, and stopping ends the job without wiping the books', () => {
  const places = [{ name: 'P', x: 1000, z: 0 }, { name: 'D', x: 1600, z: 800 }];
  const taxi = new AirTaxi({ places, random: () => 0, wait: 3 });
  assert.equal(taxi.distance(0, 0), Infinity, 'no target, no distance');
  taxi.start(places, 0, 0);
  assert.deepEqual([taxi.from.name, taxi.to.name, taxi.fare], ['P', 'D', 19]);
  assert.equal(taxi.distance(0, 0), 1000);
  assert.equal(taxi.distance(1000, 0), 0);
  assert.equal(taxi.distance(0, 1000), Math.hypot(1000, -1000));
  assert.equal(taxi.distance(NaN, 0), Infinity);

  taxi.update(0.016, { x: 1000, z: 0, y: 20 });
  assert.equal(taxi.stage, 'dropoff');
  assert.deepEqual(taxi.target, { name: 'D', x: 1600, z: 800, kind: 'dropoff' });
  assert.equal(taxi.distance(1000, 0), 1000, '600 east and 800 south');
  assert.equal(taxi.targetDistance, 1000);
  taxi.update(0.016, { x: 1300, z: 400, y: 20 });
  assert.equal(taxi.stage, 'dropoff');
  assert.equal(taxi.targetDistance, 500, 'refreshed every tick, even when nothing triggers');

  taxi.update(0.016, { x: 1600, z: 800, y: 20 });
  assert.deepEqual([taxi.stage, taxi.target, taxi.distance(1600, 800), taxi.targetDistance], ['wait', null, Infinity, Infinity]);

  taxi.start(places, 0, 0);
  taxi.update(0.016, { x: 1000, z: 0, y: 20 });
  taxi.update(0.016, { x: 1600, z: 800, y: 20 });
  assert.deepEqual([taxi.completed, taxi.earned], [1, 19]);
  taxi.start(places, 0, 0);
  taxi.update(0.016, { x: 1000, z: 0, y: 20 });
  taxi.update(0.016, { x: 1600, z: 800, y: 20 });
  taxi.stop();
  assert.deepEqual([taxi.stage, taxi.target, taxi.waitLeft, taxi.distance(0, 0)], ['off', null, 0, Infinity]);
  assert.deepEqual([taxi.completed, taxi.earned], [1, 19], 'stopping keeps what was earned');
  let fired = false;
  assert.equal(taxi.update(10, { x: 1000, z: 0, y: 20 }, { onPickup: () => { fired = true; } }), null);
  assert.equal(fired, false);
  assert.equal(taxi.stage, 'off');
});
