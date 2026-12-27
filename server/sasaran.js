// Sasaran di tempat latihan: prajurit yang berdiri, jongkok, atau mondar-mandir dan tidak pernah menembak.
import { BTN } from '../shared/physics.js';
export class Sasaran {
  constructor(room, p, d) { this.r = room; this.p = p; this.d = d; this.ke = 1; this.reset(); }
  reset() { this.blind = 0; this.reply = 0; }
  newRound() {} onPlant() {} hurt() {} command() { return false; }
  think(dt) {
    const { p, d } = this, s = p.s; let btn = d.duck ? BTN.DUCK : 0; const a = this.r.map.LATIHAN.start; p.yaw = Math.atan2(-(a[0] - s.x), -(a[2] - s.z)); p.pitch = 0;
    if (d.to) { // bolak-balik antara titik asal dan d.to
      const t = this.ke ? d.to : [d.at[0], d.at[2]], dx = t[0] - s.x, dz = t[1] - s.z, l = Math.hypot(dx, dz); if (l < 0.4) this.ke ^= 1;
      else { const c = Math.cos(p.yaw), n = Math.sin(p.yaw), f = (-dx * n - dz * c) / l, k = (dx * c - dz * n) / l; if (f > 0.38) btn |= BTN.F; if (f < -0.38) btn |= BTN.B; if (k > 0.38) btn |= BTN.R; if (k < -0.38) btn |= BTN.L; if (!d.lari) btn |= BTN.WALK; }
    }
    this.r.drive(p, btn, dt);
  }
}
