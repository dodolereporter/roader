/** Regard strictement subjectif : siège, pied, cellule, chute. Toute transition part de l'œil et y revient. */
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { Pose, Quat, Vec3 } from '@roader/content';
import { rot, toWorld, wrap, yawOf, yawQuat } from '@roader/physics';
import { clamp, lerp, lerp3, mulQ, slerp } from './sync.ts';

const pitchQ = (a: number): Quat => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];
export interface Fall { t: number; dur: number; from: Vec3; v: Vec3; flat: boolean; yaw: number; ground: number }
export interface Eye { p: Vec3; q: Quat }

export class Rig {
  yaw = 0; pitch = 0; fall: Fall | null = null; private key = ''; private from: Eye | null = null; private t = 1; private last: Eye = { p: [0, 2, 0], q: [0, 0, 0, 1] }; private high = 1.62; /** hauteur d'une marche ou d'un objet franchi, encore à rattraper par l'œil */ private marche = 0; private pieds: { k: string; y: number } | null = null; private bob = 0; fov = 72;
  /** Pose lissée du module : seule son inclinaison est adoucie, le cap reste exact. */
  private tilt: Quat = [0, 0, 0, 1]; private tiltKey = '';
  /** Vitesses du véhicule dans le monde, suivie de près et de loin : leur écart dit accélération, virage et choc sans le bruit d'une dérivée. */
  private pres: Vec3 = [0, 0, 0]; private loin: Vec3 = [0, 0, 0]; private ou: Vec3 | null = null; private corps = ''; private route = 0; /** décalage avant-arrière de la tête, en mètres */ private recul = 0; private souffle = 0; private effort = 0;
  /** Décalage de la tête (repère du véhicule, en mètres) : elle recule quand on accélère, part vers l'avant au freinage et vers l'extérieur en virage. */
  tete(dt: number, key: string, m: Pose, sol: string, motion: boolean, /** vraie vitesse du véhicule : la pose affichée glisse après une correction du serveur, sa dérivée ferait croire à un coup d'accélérateur */ vraie: Vec3 | null = null): Vec3 {
    const o = this.ou; this.ou = [...m.p]; if (dt <= 0) return [0, 0, 0]; const v: Vec3 = o ? [(m.p[0] - o[0]) / dt, (m.p[1] - o[1]) / dt, (m.p[2] - o[2]) / dt] : [0, 0, 0], h = Math.hypot(v[0], v[2]);
    if (!o || key !== this.corps || h > 110) { this.corps = key; this.ou = h > 110 ? null : this.ou; this.pres = vraie ? [...vraie] : o && h <= 110 ? [...v] : [0, 0, 0]; this.loin = [...this.pres]; this.recul = 0; return [0, 0, 0]; }
    this.pres = lerp3(this.pres, vraie ?? v, 1 - Math.exp(-dt / 0.08)); this.loin = lerp3(this.loin, this.pres, 1 - Math.exp(-dt / 0.3)); this.route += h * dt; if (!motion) { this.recul = 0; return [0, 0, 0]; }
    const y = yawOf(m.q), c = Math.cos(y), s = Math.sin(y), d: Vec3 = [this.pres[0] - this.loin[0], this.pres[1] - this.loin[1], this.pres[2] - this.loin[2]], cote = d[0] * c - d[2] * s, long = d[0] * s + d[2] * c;
    // passage de rapport ou petit coup de gaz : sous le seuil la tête ne bouge pas, au-delà elle suit sans à-coup
    this.recul = lerp(this.recul, clamp(-Math.sign(long) * Math.max(0, Math.abs(long) - 0.35) * 0.03, -0.035, 0.05), 1 - Math.exp(-dt / 0.25));
    const g = (sol === 'asphalte' ? 0.0003 : sol === 'gravier' ? 0.0018 : 0.0026) * clamp(h / 12, 0, 1), k = this.route; // tremblement fin, par la distance parcourue : nul à l'arrêt
    return [clamp(-cote * 0.03, -0.045, 0.045), clamp(-d[1] * 0.03, -0.03, 0.03) + g * (Math.sin(k * 3.1) + 0.6 * Math.sin(k * 5.3 + 1)), this.recul];
  }
  /** À-coup vertical ressenti, en m/s : sert aussi au grincement des ressorts. */
  get choc() { return Math.abs(this.pres[1] - this.loin[1]); }
  private penche = 0;
  /** De 0 à 1 : combien on sort la tête, pour un siège à `x` du milieu et une vitre ouverte à `vitre`. */
  static dehors(yaw: number, x: number, vitre: number) { if (vitre < 0.6 || Math.abs(x) < 0.2) return 0; const u = clamp((yaw * Math.sign(x) - 1.2) / 0.45, 0, 1); return u * u * (3 - 2 * u); }
  /** Degrés ajoutés au champ de vision : rien sous 60 km/h, 4 à 150 km/h. */
  static large(v: number) { const u = clamp((Math.abs(v) * 3.6 - 60) / 90, 0, 1); return 4 * u * u * (3 - 2 * u); }
  turn(dx: number, dy: number, seated: boolean) { this.yaw = seated ? clamp(this.yaw + dx, -2.75, 2.75) : wrap(this.yaw + dx); this.pitch = clamp(this.pitch + dy, -1.45, 1.4); }
  private levelled(key: string, q: Quat, dt: number, motion: boolean): Quat {
    const y = yawQuat(yawOf(q)), t = mulQ([-y[0], -y[1], -y[2], y[3]], q); if (key !== this.tiltKey) { this.tiltKey = key; this.tilt = t; }
    this.tilt = slerp(this.tilt, t, 1 - Math.exp(-dt * (motion ? 14 : 3))); return mulQ(y, motion ? this.tilt : slerp([0, 0, 0, 1], this.tilt, 0.6));
  }
  /** le joueur pousse une commande : le passage de portière s'achève aussitôt */ presse = false; /** ouverture par où passe l'œil, dans le repère du véhicule */ private par: Vec3 | null = null;
  seat(dt: number, key: string, m: Pose, eye: Vec3, seatYaw: number, motion: boolean, sol = 'asphalte', vitre = 0, vitesse: Vec3 | null = null): Eye {
    // l'œil est devant le cou : tourner la tête le déplace vers le côté regardé, et l'épaule ne bouche plus la vue
    const l = this.yaw + seatYaw, av = 0.17, cou: Vec3 = [eye[0] + (Math.sin(l) - Math.sin(seatYaw)) * av, eye[1], eye[2] + (Math.cos(l) - Math.cos(seatYaw)) * av * 0.4], n = this.tete(dt, key, m, sol, motion, vitesse); for (let i = 0; i < 3; i++) cou[i]! += n[i]!;
    // vitre baissée et tête tournée vers elle : on se penche dehors, on se redresse en regardant devant
    this.penche = lerp(this.penche, Rig.dehors(this.yaw, eye[0], vitre), 1 - Math.exp(-dt * 6)); cou[0] += Math.sign(eye[0]) * this.penche * 0.42; cou[1] += this.penche * 0.03;
    const pli = clamp(n[2] * 0.22, -0.012, 0.016), roule = clamp(-n[0] * 0.45, -0.02, 0.02), corps: Quat = mulQ([Math.sin(pli / 2), 0, 0, Math.cos(pli / 2)], [0, 0, Math.sin(roule / 2), Math.cos(roule / 2)]);
    const q = this.levelled(key, m.q, dt, motion); return this.go(dt, 's' + key, { p: toWorld(m, cou), q: mulQ(mulQ(q, corps), mulQ(yawQuat(this.yaw + seatYaw), pitchQ(this.pitch))) }, this.par ? 1.05 : 0.55, this.par && toWorld(m, this.par));
  }
  /** On monte ou l'on descend : l'œil contourne le montant au lieu de traverser la tôle. */ porte(eye: Vec3 | null, m: Pose | null) { this.par = null; this.via = null; if (!eye || !m) return; const p: Vec3 = [eye[0] + Math.sign(eye[0] || 1) * 0.62, eye[1] + 0.1, eye[2] + 0.04]; this.par = p; this.via = toWorld(m, p); }
  private via: Vec3 | null = null;
  private ample = 0;
  walk(dt: number, key: string, m: Pose | null, feet: Vec3, eyeH: number, speed: number, motion: boolean): Eye {
    this.high = lerp(this.high, eyeH, 1 - Math.exp(-dt * 11)); this.bob += dt * speed * 3.4; this.ample = lerp(this.ample, motion ? Math.min(1, speed / 3) : 0, 1 - Math.exp(-dt * 7)); /* le balancement naît et s'éteint au lieu de sauter */ const b = this.ample, up = this.high + Math.abs(Math.sin(this.bob)) * 0.028 * b + this.respire(dt, speed) * (motion ? 1 - b : 0), sway = Math.sin(this.bob) * 0.014 * b;
    // les pieds montent d'un coup sur une caisse ou une marche ; l'œil suit en un cinquième de seconde. Une pente ou un saut, plus lents ou pieds en l'air, passent tels quels
    const q = this.pieds, dy = q && q.k === key && speed > 0 ? feet[1] - q.y : 0, trop = Math.abs(dy) > 0.6 ? 0 : Math.sign(dy) * Math.max(0, Math.abs(dy) - 2.6 * dt); this.pieds = { k: key, y: feet[1] }; this.marche = (q?.k === key ? this.marche * Math.exp(-dt * 11) : 0) - trop;
    const s: Vec3 = [Math.cos(this.yaw) * sway, up + this.marche, -Math.sin(this.yaw) * sway], p: Vec3 = [feet[0] + s[0], feet[1] + s[1], feet[2] + s[2]], look = mulQ(yawQuat(this.yaw), pitchQ(this.pitch));
    return this.go(dt, 'p' + key, m ? { p: toWorld(m, p), q: mulQ(this.levelled(key, m.q, dt, motion), look) } : { p, q: look }, this.via ? 0.9 : 0.55, this.via);
  }
  /** Souffle à l'arrêt : 3 mm, un cycle en 4 s ; plus ample et plus vif juste après une course. */
  private respire(dt: number, v: number) { this.effort = lerp(this.effort, v > 4 ? 1 : 0, 1 - Math.exp(-dt / (v > 4 ? 6 : 12))); this.souffle += dt * (1.57 + this.effort * 2.2); return Math.sin(this.souffle) * (0.003 + this.effort * 0.006); }
  /** Allongé, la tête sur l'oreiller : le regard reste libre. */
  allonge(dt: number, key: string, m: Pose | null, p: Vec3, motion: boolean): Eye { const q = mulQ(yawQuat(this.yaw), pitchQ(this.pitch)); this.high = 0.6; return this.go(dt, 'lit' + key, m ? { p: toWorld(m, p), q: mulQ(this.levelled(key, m.q, dt, motion), q) } : { p, q }, 1.1); }
  /** Chute vue par la victime : les pieds d'abord, puis le ciel. L'horizon reste droit, la rotation bornée. */
  falling(dt: number, f: Fall, motion: boolean): Eye {
    f.t += dt; const u = clamp(f.t / f.dur, 0, 1), air = 0.75, a = Math.min(f.t, air), slide = 1 - Math.exp(-Math.max(0, f.t - air) * 3), k = motion ? 1 : 0.35, h = Math.hypot(f.v[0], f.v[2]) || 1, r = Math.min(1, 9 / h) * k;
    const x = f.from[0] + f.v[0] * r * (a * 0.7 + slide * 0.22), z = f.from[2] + f.v[2] * r * (a * 0.7 + slide * 0.22), jump = motion ? Math.min(3.4, 1.4 + h * 0.18) : 0, floor = f.ground + (f.flat ? 0.16 : 0.3), y = Math.max(floor, f.from[1] + jump * a - 6.2 * a * a);
    const lift = u > 0.8 ? (u - 0.8) / 0.2 : 0, tip = motion ? (a < 0.4 ? lerp(this.pitch, 0.7, a / 0.4) : lerp(0.7, -0.85, clamp((f.t - 0.4) / 0.8, 0, 1))) : lerp(this.pitch, -0.35, clamp(f.t, 0, 1));
    return this.go(dt, 'chute', { p: [x, lerp(y, floor + 0.35, lift), z], q: mulQ(yawQuat(this.yaw), pitchQ(clamp(tip + (lift ? lift * 0.6 : 0), -1.2, 1.2))) }, 0.12);
  }
  /** Vol libre : la caméra seule, sans lissage ni relief. */
  vol(p: Vec3): Eye { this.key = 'vol'; return this.last = { p, q: mulQ(yawQuat(this.yaw), pitchQ(this.pitch)) }; }
  private go(dt: number, key: string, to: Eye, dur = 0.55, par: Vec3 | null = null): Eye {
    if (key !== this.key) { const far = Math.hypot(to.p[0] - this.last.p[0], to.p[1] - this.last.p[1], to.p[2] - this.last.p[2]) > 7; this.from = this.key && !far ? this.last : null; this.t = 0; this.key = key; }
    let out = to;
    if (this.from && this.t < dur) { this.t += dt * (par && this.presse ? 3.5 : 1); const u = clamp(par ? (this.t / dur - 0.1) / 0.9 : this.t / dur, 0, 1), s = u * u * (3 - 2 * u), p = par ? lerp3(lerp3(this.from.p, par, s), lerp3(par, to.p, s), s) : lerp3(this.from.p, to.p, s); out = { p, q: slerp(this.from.q, to.q, s) }; if (u >= 1) { this.from = null; this.par = this.via = null; } }
    return this.last = out;
  }
  apply(cam: FreeCamera, e: Eye, fov: number, dt: number) { cam.position.set(...e.p); cam.rotationQuaternion!.set(...e.q); this.fov = lerp(this.fov, fov, 1 - Math.exp(-dt * 10)); cam.fov = this.fov * Math.PI / 180; /* sans cela, cam.globalPosition reste celle de l'image précédente jusqu'au rendu : en roulant, le corps et ce que tiennent les mains se posaient une image en arrière du volant */ cam.getViewMatrix(true); }
  get eye() { return this.last; }
  get forward(): Vec3 { return rot(this.last.q, [0, 0, 1]); }
}
