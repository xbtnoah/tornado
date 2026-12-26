// Real CC0 recordings (see audio/CREDITS.md), looped and mixed live.
import roar from '../audio/roar.mp3'; import leaves from '../audio/leaves.mp3'; import water from '../audio/water.mp3';
import t1 from '../audio/thunder1.mp3'; import t2 from '../audio/thunder2.mp3'; import t3 from '../audio/thunder3.mp3';
export class Sound {
  constructor() { this.muted = false; }
  async start() {
    if (this.c) { if (this.c.state === 'suspended') this.c.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : .9; const k = c.createDynamicsCompressor(); k.threshold.value = -12; k.ratio.value = 5; this.out.connect(k); k.connect(c.destination); this.k = k;
    const dec = u => c.decodeAudioData(u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength)); const [r, l, w, ...t] = await Promise.all([roar, leaves, water, t1, t2, t3].map(dec)); this.th = t;
    const loop = b => { const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); s.buffer = b; s.loop = true; s.loopStart = .05; s.loopEnd = b.duration - .05; g.gain.value = 0; s.connect(g); g.connect(p); p.connect(this.out); s.start(); return { s, g, p }; };
    this.l = { roar: loop(r), leaf: loop(l), water: loop(w) };
  }
  update({ spin, leaf, water }) { if (!this.l) return; const n = this.c.currentTime, set = (o, v) => o.g.gain.setTargetAtTime(v, n, .25), pan = Math.sin(n * 2.6) * .3; set(this.l.roar, .28 + .4 * Math.min(spin, 2)); set(this.l.leaf, .05 + leaf * .5); set(this.l.water, water * .6); this.l.roar.s.playbackRate.setTargetAtTime(.8 + .2 * Math.min(spin, 2.2), n, .4); for (const o of Object.values(this.l)) if (o.p.pan) o.p.pan.setTargetAtTime(pan, n, .05); }
  thunder(k) { if (!this.th) return; const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.th[Math.random() * 3 | 0]; s.playbackRate.value = .85 + Math.random() * .25; g.gain.value = .95 * k; s.connect(g); g.connect(this.out); s.start(this.c.currentTime + .03); }
  toggle() { this.muted = !this.muted; if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : .9, this.c.currentTime, .05); }
  stream() { if (!this.c) return null; if (!this.d) { this.d = this.c.createMediaStreamDestination(); this.k.connect(this.d); } return this.d.stream; }
}
