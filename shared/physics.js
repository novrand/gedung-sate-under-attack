// Fisika dunia AABB: gerak pemain + raycast. Identik di server dan klien.
export const PH = { half: 0.34, stand: 1.8, duck: 1.32, eye: 1.64, eyeDuck: 1.16, step: 0.46, g: 16.5, jump: 5.75 };
export const BTN = { F: 1, B: 2, L: 4, R: 8, JUMP: 16, DUCK: 32, WALK: 64, USE: 128, SCOPE: 256 };
const CELL = 4, EPS = 1e-4;

export class World {
  // boxes: [{a:[x0,y0,z0], b:[x1,y1,z1], clip?:true, m?:string}]
  constructor(boxes) {
    this.boxes = boxes;
    const n = boxes.length, d = this.d = new Float64Array(n * 6);
    this.clip = new Uint8Array(n);
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    boxes.forEach((b, i) => {
      d.set([b.a[0], b.a[1], b.a[2], b.b[0], b.b[1], b.b[2]], i * 6);
      this.clip[i] = b.clip ? 1 : 0;
      x0 = Math.min(x0, b.a[0]); z0 = Math.min(z0, b.a[2]); x1 = Math.max(x1, b.b[0]); z1 = Math.max(z1, b.b[2]);
    });
    this.x0 = x0; this.z0 = z0;
    this.nx = Math.ceil((x1 - x0) / CELL) + 1; this.nz = Math.ceil((z1 - z0) / CELL) + 1;
    this.cells = Array.from({ length: this.nx * this.nz }, () => []);
    boxes.forEach((b, i) => {
      const cx0 = Math.floor((b.a[0] - x0) / CELL), cx1 = Math.floor((b.b[0] - x0) / CELL);
      const cz0 = Math.floor((b.a[2] - z0) / CELL), cz1 = Math.floor((b.b[2] - z0) / CELL);
      for (let z = cz0; z <= cz1; z++) for (let x = cx0; x <= cx1; x++) this.cells[z * this.nx + x].push(i);
    });
    this.stamp = new Uint32Array(n); this.st = 0;
    this.hit = { t: 0, i: -1, nx: 0, ny: 0, nz: 0 };
  }
  // Apakah AABB bertabrakan? Mengembalikan index kotak atau -1.
  overlap(ax, ay, az, bx, by, bz) {
    const d = this.d, X0 = Math.max(0, Math.floor((ax - this.x0) / CELL)), X1 = Math.min(this.nx - 1, Math.floor((bx - this.x0) / CELL));
    const Z0 = Math.max(0, Math.floor((az - this.z0) / CELL)), Z1 = Math.min(this.nz - 1, Math.floor((bz - this.z0) / CELL));
    for (let z = Z0; z <= Z1; z++) for (let x = X0; x <= X1; x++) {
      const c = this.cells[z * this.nx + x];
      for (let k = 0; k < c.length; k++) {
        const o = c[k] * 6;
        if (ax < d[o + 3] && bx > d[o] && ay < d[o + 4] && by > d[o + 1] && az < d[o + 5] && bz > d[o + 2]) return c[k];
      }
    }
    return -1;
  }
  free(x, y, z, h) { const r = PH.half; return this.overlap(x - r, y + EPS, z - r, x + r, y + h, z + r) < 0; }
  // Raycast DDA pada grid xz. bullets=true → abaikan kotak "clip" (kaca/pagar).
  ray(ox, oy, oz, dx, dy, dz, max, bullets = true) {
    const h = this.hit; h.i = -1; h.t = max;
    const d = this.d, st = ++this.st, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let cx = Math.floor((ox - this.x0) / CELL), cz = Math.floor((oz - this.z0) / CELL);
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1;
    let tx = dx === 0 ? Infinity : ((cx + (dx > 0 ? 1 : 0)) * CELL + this.x0 - ox) * ix;
    let tz = dz === 0 ? Infinity : ((cz + (dz > 0 ? 1 : 0)) * CELL + this.z0 - oz) * iz;
    const ddx = Math.abs(CELL * ix), ddz = Math.abs(CELL * iz);
    let t = 0;
    while (t <= h.t) {
      if (cx >= 0 && cz >= 0 && cx < this.nx && cz < this.nz) {
        const c = this.cells[cz * this.nx + cx];
        for (let k = 0; k < c.length; k++) {
          const i = c[k];
          if (this.stamp[i] === st) continue;
          this.stamp[i] = st;
          if (bullets && this.clip[i]) continue;
          const o = i * 6;
          let a, b, t0 = -Infinity, t1 = Infinity, ax = 0;
          if (dx !== 0) { a = (d[o] - ox) * ix; b = (d[o + 3] - ox) * ix; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; ax = 0; } if (b < t1) t1 = b; } else if (ox < d[o] || ox > d[o + 3]) continue;
          if (dy !== 0) { a = (d[o + 1] - oy) * iy; b = (d[o + 4] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; ax = 1; } if (b < t1) t1 = b; } else if (oy < d[o + 1] || oy > d[o + 4]) continue;
          if (dz !== 0) { a = (d[o + 2] - oz) * iz; b = (d[o + 5] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; ax = 2; } if (b < t1) t1 = b; } else if (oz < d[o + 2] || oz > d[o + 5]) continue;
          if (t0 > t1 || t1 < 0 || t0 >= h.t) continue;
          if (t0 < 0) t0 = 0;
          h.t = t0; h.i = i; h.nx = ax === 0 ? -sx : 0; h.ny = ax === 1 ? (dy > 0 ? -1 : 1) : 0; h.nz = ax === 2 ? -sz : 0;
        }
      } else if ((cx < 0 && sx < 0) || (cz < 0 && sz < 0) || (cx >= this.nx && sx > 0) || (cz >= this.nz && sz > 0)) break;
      if (tx < tz) { t = tx; tx += ddx; cx += sx; } else { t = tz; tz += ddz; cz += sz; }
      if (t === Infinity) break;
    }
    return h.i >= 0 ? h : null;
  }
  los(ax, ay, az, bx, by, bz) {
    const dx = bx - ax, dy = by - ay, dz = bz - az, l = Math.hypot(dx, dy, dz) || 1e-6;
    return !this.ray(ax, ay, az, dx / l, dy / l, dz / l, l - 0.02, true);
  }
}

export const newState = (x = 0, y = 0, z = 0) => ({ x, y, z, vx: 0, vy: 0, vz: 0, ground: true, crouch: 0, h: PH.stand, jumpHeld: false, fall: 0 });
export const eyeY = (s) => s.y + PH.eye + (PH.eyeDuck - PH.eye) * s.crouch;

// Geser satu sumbu; berhenti tepat di permukaan kotak.
function slide(w, s, ax, amt) {
  if (!amt) return false;
  const r = PH.half, o = ax === 0 ? 'x' : ax === 1 ? 'y' : 'z';
  const prev = s[o]; s[o] += amt;
  let hit = false;
  for (let guard = 0; guard < 6; guard++) {
    const i = w.overlap(s.x - r, s.y + EPS, s.z - r, s.x + r, s.y + s.h, s.z + r);
    if (i < 0) break;
    hit = true;
    const d = w.d, k = i * 6;
    if (ax === 1) s.y = amt > 0 ? d[k + 1] - s.h - EPS * 2 : d[k + 4];
    else if (ax === 0) s.x = amt > 0 ? d[k] - r - EPS : d[k + 3] + r + EPS;
    else s.z = amt > 0 ? d[k + 2] - r - EPS : d[k + 5] + r + EPS;
    if (guard === 5 || (amt > 0 ? s[o] < prev - 0.6 : s[o] > prev + 0.6)) { s[o] = prev; break; }
  }
  return hit;
}

// Satu langkah gerak. maxSpeed dari senjata yang dipegang.
export function move(w, s, btn, yaw, dt, maxSpeed, frozen) {
  // jongkok
  const want = btn & BTN.DUCK ? 1 : 0;
  if (want) s.crouch = Math.min(1, s.crouch + dt * 8);
  else if (s.crouch > 0) {
    const c = Math.max(0, s.crouch - dt * 8), nh = PH.stand + (PH.duck - PH.stand) * c;
    if (w.free(s.x, s.y, s.z, nh)) s.crouch = c;
  }
  s.h = PH.stand + (PH.duck - PH.stand) * s.crouch;

  let fx = 0, fz = 0;
  if (!frozen) {
    if (btn & BTN.F) fz -= 1; if (btn & BTN.B) fz += 1;
    if (btn & BTN.L) fx -= 1; if (btn & BTN.R) fx += 1;
  }
  const l = Math.hypot(fx, fz);
  let sp = maxSpeed;
  if (s.crouch > 0.5) sp *= 0.38; else if (btn & BTN.WALK) sp *= 0.52;
  if (btn & BTN.SCOPE) sp *= 0.5;
  let wx = 0, wz = 0;
  if (l) { const c = Math.cos(yaw), n = Math.sin(yaw); wx = (fx * c + fz * n) / l; wz = (-fx * n + fz * c) / l; }

  if (s.ground) {
    const v = Math.hypot(s.vx, s.vz);
    if (v > 0) { const k = Math.max(0, v - Math.max(v, 2) * 9 * dt) / v; s.vx *= k; s.vz *= k; }
  }
  if (l) {
    const cur = s.vx * wx + s.vz * wz, cap = s.ground ? sp : 1.1, add = cap - cur;
    if (add > 0) { const a = Math.min(add, (s.ground ? 12 : 26) * sp * dt); s.vx += wx * a; s.vz += wz * a; }
  }
  const jump = !!(btn & BTN.JUMP) && !frozen;
  let jumped = false;
  if (jump && !s.jumpHeld && s.ground) { s.vy = PH.jump; s.ground = false; jumped = true; }
  s.jumpHeld = jump;
  if (!s.ground) s.vy -= PH.g * dt; else s.vy = 0;

  // horizontal + naik anak tangga
  const wasGround = s.ground, ox = s.x, oy = s.y, oz = s.z, mx = s.vx * dt, mz = s.vz * dt;
  const hx = slide(w, s, 0, mx), hz = slide(w, s, 2, mz);
  if ((hx || hz) && (wasGround || s.vy <= 0)) {
    const nx = s.x, nz = s.z;
    s.x = ox; s.z = oz;
    if (w.free(s.x, s.y + PH.step, s.z, s.h)) {
      s.y += PH.step;
      const h2x = slide(w, s, 0, mx), h2z = slide(w, s, 2, mz);
      const better = (s.x - ox) * mx + (s.z - oz) * mz > (nx - ox) * mx + (nz - oz) * mz + 1e-7;
      const top = s.y; slide(w, s, 1, -PH.step - 0.01);
      if (better && s.y > oy + 0.001 && s.y <= top && (wasGround || s.y - oy < 0.25)) {
        if (h2x) s.vx = 0; if (h2z) s.vz = 0;
        s.ground = true; s.vy = 0;
      } else { s.x = nx; s.z = nz; s.y = oy; if (hx) s.vx = 0; if (hz) s.vz = 0; }
    } else { s.x = nx; s.z = nz; if (hx) s.vx = 0; if (hz) s.vz = 0; }
  }
  // vertikal
  let land = 0;
  if (s.ground && !jumped) {
    const y = s.y, hit = slide(w, s, 1, -PH.step); // menempel saat menuruni tangga
    if (!hit) { s.y = y; s.ground = false; }
  } else {
    const vy = s.vy;
    if (slide(w, s, 1, s.vy * dt)) { if (vy < 0) { s.ground = true; land = -vy; } s.vy = 0; }
  }
  s.fall = land;
  if (s.y < -20) { s.y = 5; s.vy = 0; }
  return s;
}

// Hitbox pemain: kepala (bola), badan & kaki (kapsul tegak). Mengembalikan {t, part}.
export function hitPlayer(ox, oy, oz, dx, dy, dz, max, p, yaw) {
  const k = 1 - 0.29 * p.crouch;
  let best = null;
  const lean = 0.1, hx = p.x - Math.sin(yaw) * lean, hz = p.z - Math.cos(yaw) * lean;
  const sph = (cx, cy, cz, r) => { const x = ox - cx, y = oy - cy, z = oz - cz, b = x * dx + y * dy + z * dz, c = x * x + y * y + z * z - r * r, q = b * b - c; if (q < 0) return -1; const t = -b - Math.sqrt(q); return t; };
  const cap = (cx, cz, y0, y1, r) => {
    const x = ox - cx, z = oz - cz, A = dx * dx + dz * dz, B = x * dx + z * dz, C = x * x + z * z - r * r;
    if (A > 1e-9) { const q = B * B - A * C; if (q >= 0) { const t = (-B - Math.sqrt(q)) / A, y = oy + dy * t; if (t >= 0 && y >= y0 && y <= y1) return t; } }
    const a = sph(cx, y0, cz, r), b = sph(cx, y1, cz, r);
    return a >= 0 && (b < 0 || a < b) ? a : b;
  };
  const test = (t, part) => { if (t >= 0 && t < max && (!best || t < best.t)) best = { t, part }; };
  test(sph(hx, p.y + 1.66 * k, hz, 0.155), 'head');
  test(cap(p.x, p.z, p.y + 0.95 * k, p.y + 1.32 * k, 0.25), 'body');
  test(cap(p.x, p.z, p.y + 0.2, p.y + 0.78 * k, 0.21), 'legs');
  return best;
}
