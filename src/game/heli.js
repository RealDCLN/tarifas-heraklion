// The air taxi: a helicopter flying over the same city the cab drives through, and the jobs it flies.
// Nothing here touches Three.js, the DOM, a clock or the network: the scene hands it input and terrain, and draws what it reports.

export const HELI = {
  SPEED: 30, STRAFE: 20, VERTICAL: 12, TURN_RATE: 1.8, ACCEL: 4.5, VERT_ACCEL: 4,
  LOOK_SENS: 0.003, PITCH_MIN: -0.08, PITCH_MAX: 0.85, START_HEIGHT: 46,
  MIN_CLEARANCE: 3, MAX_ALT: 700, PICK_RADIUS: 38, PICK_MAX_ALT: 95, JOB_WAIT: 2.5,
};

const TAU = Math.PI * 2;
const PICKUP_BAND = [350, 3000]; // metres from where the helicopter is: a pickup worth flying out for
const DROP_BAND = [700, 5000]; // metres from the pickup: a dropoff worth charging for
const BANK_MAX = 0.35; // a full right turn (0.28) and a full right slide (0.07) together
const TILT_MAX = 0.12; // nose down at full forward
const VISUAL_EASE = 5;
const FARE_BASE = 8; // euros, and the flag fall
const FARE_METRES = 90; // metres per extra euro

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);
const axis = (v) => (Number.isFinite(v) ? clamp(v, -1, 1) : 0); // a stick: -1, 0 or 1, whatever is handed in

export class Helicopter {
  constructor() {
    this.active = false;
    this.x = 0; this.y = 0; this.z = 0;
    this.yaw = 0; this.pitch = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.bank = 0; this.tilt = 0;
    this.ground = 0;
    this._altitude = 0;
    this._speed = 0;
  }

  /** Metres above the ground directly below. */
  get altitude() { return this._altitude; }
  /** Horizontal speed in metres per second. */
  get speed() { return this._speed; }
  /** Compass heading: radians clockwise from north (-Z), in [0, 2π). */
  get heading() { const h = (-this.yaw) % TAU; return h < 0 ? h + TAU : h + 0; }

  /** Board the helicopter at a pose; whatever it was doing before is forgotten. */
  enter({ x = 0, y = 0, z = 0, yaw = 0, pitch = 0.3, ground = 0 } = {}) {
    this.active = true;
    this.x = finite(x);
    this.y = finite(y);
    this.z = finite(z);
    this.yaw = finite(yaw);
    this.pitch = finite(pitch, 0.3);
    this.ground = finite(ground);
    this.vx = this.vy = this.vz = 0;
    this.bank = this.tilt = 0;
    this._altitude = this.y - this.ground;
    this._speed = 0;
    return this;
  }

  /** Get out: the pose stays for the next time, the motion does not. */
  leave() {
    this.active = false;
    this.vx = this.vy = this.vz = 0;
    this.bank = this.tilt = 0;
    this._speed = 0;
    return this;
  }

  /** Look around while flying: dx turns the head, dy nods it. */
  look(dx, dy = 0) {
    if (!this.active) return this;
    this.yaw -= finite(dx) * HELI.LOOK_SENS;
    this.pitch = clamp(this.pitch + finite(dy) * HELI.LOOK_SENS, HELI.PITCH_MIN, HELI.PITCH_MAX);
    return this;
  }

  /**
   * Fly one frame. input: { forward, strafe, turn, lift }, each -1..1.
   * env: { clampXZ(x, z) -> { x, z }, heightAt(x, z) -> ground }; without them the world is the origin at sea level.
   */
  update(dt, input = {}, env = {}) {
    if (!this.active) return this;
    dt = Number.isFinite(dt) ? clamp(dt, 0, 0.1) : 0; // a stalled tab must not teleport the helicopter
    input = input || {};
    env = env || {};
    const forward = axis(input.forward), strafe = axis(input.strafe), turn = axis(input.turn), lift = axis(input.lift);

    this.yaw -= turn * HELI.TURN_RATE * dt; // positive turn is to the right, and right is a falling yaw
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const fx = -sin, fz = -cos; // yaw 0 faces north, -Z
    const rx = cos, rz = -sin; // and right is +X

    const slide = 1 - Math.exp(-dt * HELI.ACCEL), rise = 1 - Math.exp(-dt * HELI.VERT_ACCEL);
    this.vx += (fx * forward * HELI.SPEED + rx * strafe * HELI.STRAFE - this.vx) * slide;
    this.vz += (fz * forward * HELI.SPEED + rz * strafe * HELI.STRAFE - this.vz) * slide;
    this.vy += (lift * HELI.VERTICAL - this.vy) * rise;

    const rawX = this.x + this.vx * dt, rawZ = this.z + this.vz * dt;
    const held = typeof env.clampXZ === 'function' ? env.clampXZ(rawX, rawZ) : { x: 0, z: 0 };
    const nx = held && Number.isFinite(held.x) ? held.x : rawX;
    const nz = held && Number.isFinite(held.z) ? held.z : rawZ;
    if (nx !== rawX) this.vx = 0; // the edge of the map keeps no speed into the wall
    if (nz !== rawZ) this.vz = 0;
    this.x = nx;
    this.z = nz;

    const h = typeof env.heightAt === 'function' ? env.heightAt(this.x, this.z) : 0;
    this.ground = finite(h);
    this.y += this.vy * dt;
    const floor = this.ground + HELI.MIN_CLEARANCE;
    if (this.y < floor) { this.y = floor; if (this.vy < 0) this.vy = 0; }
    if (this.y > HELI.MAX_ALT) { this.y = HELI.MAX_ALT; if (this.vy > 0) this.vy = 0; }

    this._altitude = this.y - this.ground;
    this._speed = Math.hypot(this.vx, this.vz);

    const ease = 1 - Math.exp(-dt * VISUAL_EASE);
    this.bank = clamp(this.bank + (turn * 0.28 + strafe * 0.07 - this.bank) * ease, -BANK_MAX, BANK_MAX);
    this.tilt = clamp(this.tilt + (forward * 0.12 - this.tilt) * ease, -TILT_MAX, TILT_MAX);
    return this;
  }
}

/** Only real, nameable places on the map: a private copy, so nobody's edits leak into a job. */
function readPlaces(places) {
  if (!Array.isArray(places)) return [];
  const clean = [];
  for (const p of places) {
    if (!p || typeof p !== 'object') continue;
    const name = typeof p.name === 'string' && p.name.trim() ? p.name : '';
    if (!name || !Number.isFinite(p.x) || !Number.isFinite(p.z)) continue;
    clean.push({ name, x: p.x, z: p.z });
  }
  return clean;
}

export class AirTaxi {
  constructor({ places = [], random = Math.random, wait = HELI.JOB_WAIT } = {}) {
    this.places = readPlaces(places);
    this.random = typeof random === 'function' ? random : Math.random;
    this.wait = Number.isFinite(wait) && wait >= 0 ? wait : HELI.JOB_WAIT;
    this.stage = 'off';
    this.target = null;
    this.from = null;
    this.to = null;
    this.fare = 0;
    this.completed = 0;
    this.earned = 0;
    this.waitLeft = 0;
    // `distance` is the method below, so the last measured distance to the target is kept here.
    this.targetDistance = Infinity;
    this._heightAt = () => 0;
    this._x = 0;
    this._z = 0;
  }

  /** Begin a shift at (x, z): books cleared, a first pickup chosen, a distinct dropoff to go with it. */
  start(places, x, z, heightAt = () => 0) {
    if (places !== undefined) this.places = readPlaces(places);
    this._heightAt = typeof heightAt === 'function' ? heightAt : () => 0;
    this.completed = 0;
    this.earned = 0;
    this.fare = 0;
    this.waitLeft = 0;
    this.from = null;
    this.to = null;
    this.target = null;
    this.stage = 'off';
    this.targetDistance = Infinity;
    this._x = finite(x);
    this._z = finite(z);
    if (this.places.length < 2) return this;
    this._assign(this._x, this._z);
    this._measure(this._x, this._z);
    return this;
  }

  /** End the shift: the books stay as they are, the job goes. */
  stop() {
    this.stage = 'off';
    this.target = null;
    this.waitLeft = 0;
    this.targetDistance = Infinity;
    return this;
  }

  /** Horizontal distance from (x, z) to the current target, or Infinity when there is none. */
  distance(x, z) {
    const t = this.target;
    if (!t || !Number.isFinite(x) || !Number.isFinite(z)) return Infinity;
    return Math.hypot(t.x - x, t.z - z);
  }

  /**
   * Fly one tick at { x, z, y }. opts: { heightAt(x, z), onPickup(result), onDeliver(result) }.
   * Returns the current target, or null while waiting or off.
   */
  update(dt, { x, z, y } = {}, opts = {}) {
    if (this.stage === 'off') return null;
    dt = Number.isFinite(dt) && dt > 0 ? dt : 0;
    opts = opts || {};
    const px = Number.isFinite(x) ? x : this._x, pz = Number.isFinite(z) ? z : this._z;
    this._x = px;
    this._z = pz;

    if (this.stage === 'wait') {
      this.waitLeft = Math.max(0, this.waitLeft - dt);
      if (this.waitLeft > 0) return null;
      this.waitLeft = 0;
      this._assign(px, pz);
      this._measure(px, pz);
      return this.target;
    }
    if (!this.target) { this.stage = 'off'; this.targetDistance = Infinity; return null; }

    const d = this.distance(px, pz);
    this.targetDistance = d;
    const heightAt = typeof opts.heightAt === 'function' ? opts.heightAt : this._heightAt;
    const ground = finite(typeof heightAt === 'function' ? heightAt(px, pz) : 0);
    const altitude = y - ground;
    if (d > HELI.PICK_RADIUS || altitude > HELI.PICK_MAX_ALT || altitude < -1) return this.target;

    if (this.stage === 'pickup') {
      this.stage = 'dropoff';
      this.target = { ...this.to, kind: 'dropoff' };
      this._measure(px, pz);
      if (typeof opts.onPickup === 'function') opts.onPickup({ from: { ...this.from }, to: { ...this.to }, fare: this.fare });
      return this.target;
    }

    if (this.stage === 'dropoff') {
      this.completed += 1;
      this.earned += this.fare;
      const result = { from: { ...this.from }, to: { ...this.to }, fare: this.fare, completed: this.completed, earned: this.earned };
      this.stage = 'wait';
      this.target = null;
      this.waitLeft = this.wait;
      this.targetDistance = Infinity;
      if (typeof opts.onDeliver === 'function') opts.onDeliver(result);
      return null;
    }
    return null;
  }

  /** Pick the next pickup and dropoff for a helicopter at (x, z). */
  _assign(x, z) {
    const places = this.places;
    this.stage = 'off';
    this.target = null;
    this.from = null;
    this.to = null;
    this.fare = 0;
    if (places.length < 2) return false;

    const pickupAt = this._pickup(places, x, z);
    const dropAt = this._dropoff(places, pickupAt);
    const pickup = places[pickupAt], drop = places[dropAt];
    this.from = { name: pickup.name, x: pickup.x, z: pickup.z };
    this.to = { name: drop.name, x: drop.x, z: drop.z };
    this.fare = Math.max(FARE_BASE, Math.round(FARE_BASE + Math.hypot(drop.x - pickup.x, drop.z - pickup.z) / FARE_METRES));
    this.stage = 'pickup';
    this.target = { ...this.from, kind: 'pickup' };
    return true;
  }

  /** A place in the pickup band if there is one, otherwise the nearest. */
  _pickup(places, x, z) {
    const [lo, hi] = PICKUP_BAND;
    const band = [];
    let nearest = 0, best = Infinity;
    for (let i = 0; i < places.length; i++) {
      const d = Math.hypot(places[i].x - x, places[i].z - z);
      if (d >= lo && d <= hi) band.push(i);
      if (d < best) { best = d; nearest = i; }
    }
    return band.length ? band[this._roll(band.length)] : nearest;
  }

  /** A place other than the pickup, in the dropoff band if there is one, otherwise the farthest. */
  _dropoff(places, pickupAt) {
    const [lo, hi] = DROP_BAND;
    const pickup = places[pickupAt];
    const band = [];
    let farthest = -1, best = -1;
    for (let i = 0; i < places.length; i++) {
      if (i === pickupAt) continue;
      const d = Math.hypot(places[i].x - pickup.x, places[i].z - pickup.z);
      if (d >= lo && d <= hi) band.push(i);
      if (d > best) { best = d; farthest = i; }
    }
    return band.length ? band[this._roll(band.length)] : farthest;
  }

  /** One roll of the injected random source, turned into an index in 0..n-1. */
  _roll(n) {
    const r = Number(this.random());
    return Math.min(n - 1, Math.max(0, Math.floor((Number.isFinite(r) ? r : 0) * n)));
  }

  _measure(x, z) {
    this.targetDistance = this.distance(x, z);
  }
}
