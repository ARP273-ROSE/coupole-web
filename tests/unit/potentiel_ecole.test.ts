import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import donneesBrutes from '../../src/donnees/genere/trou_noir.json';
import { angleEntre, LECONS, ovale, type Situation } from '../../src/relativite/ecole_vol';
import { bornes, courbe, horizon, potentiel, radial, vitesseRadiale2 } from '../../src/relativite/potentiel';
import { cameraFilm, rattacherFilms, type Donnees } from '../../src/relativite/visite';
import { CHUTE_HORIZON, EN_VOL, FUITE, instancier, ORBITE } from '../../src/relativite/vol';

const donnees = donneesBrutes as unknown as Donnees;
const films = readFileSync('public/trou-noir/films.bin');
rattacherFilms(donnees, new Float32Array(films.buffer, films.byteOffset, films.byteLength / 4));
const fichier = readFileSync('public/trou-noir/vol.wasm');
const octets = (): ArrayBuffer => fichier.buffer.slice(fichier.byteOffset, fichier.byteOffset + fichier.byteLength) as ArrayBuffer;
const orbite = donnees.scenes[0]!;
const libre = { versAstre: 0, cote: 0 };

describe('potentiel effectif', () => {
  it('sans rotation : V = √[(1 − 2/r)(1 + L²/r²)], extremums aux orbites circulaires', () => {
    const c = { a: 0, energie: 0.97, momentZ: 4, carter: 0 };
    expect(potentiel(10, c)).toBeCloseTo(Math.sqrt(0.8 * 1.16), 12);
    // L = 4 : orbites circulaires à r = (L²/2)(1 ± √(1 − 12/L²)) = 12 (stable) et 4 (instable)
    const d = (r: number): number => (potentiel(r + 1e-5, c) - potentiel(r - 1e-5, c)) / 2e-5;
    expect(d(12)).toBeCloseTo(0, 8);
    expect(d(4)).toBeCloseTo(0, 8);
    expect(potentiel(4, c)).toBeGreaterThan(potentiel(12, c));
    // orbite circulaire stable à 12 : E = V(12) ; la constante de Carter compte comme du moment cinétique
    expect(potentiel(12, c)).toBeCloseTo((1 - 2 / 12) / Math.sqrt(1 - 3 / 12), 12);
    expect(potentiel(10, { ...c, momentZ: 0, carter: 16 })).toBeCloseTo(potentiel(10, c), 12);
    expect(potentiel(1.5, c)).toBeNaN();
    expect(horizon(0)).toBe(2);
  });

  it('Kerr : E = V₊ annule R(r), et l’orbite circulaire prograde y est un minimum', () => {
    const a = 0.9;
    // orbite circulaire équatoriale prograde à r = 6 (Bardeen 1972)
    const r = 6;
    const den = Math.sqrt(1 - 3 / r + (2 * a) / r ** 1.5);
    const e = (1 - 2 / r + a / r ** 1.5) / den;
    const l = (Math.sqrt(r) * (1 - (2 * a) / r ** 1.5 + (a * a) / (r * r))) / den;
    const c = { a, energie: e, momentZ: l, carter: 0 };
    expect(potentiel(r, c)).toBeCloseTo(e, 10);
    expect(radial(r, c)).toBeCloseTo(0, 8);
    expect(potentiel(r + 0.3, c)).toBeGreaterThan(e);
    expect(potentiel(r - 0.3, c)).toBeGreaterThan(e);
    for (const x of [2, 3.7, 9, 40]) expect(radial(x, { ...c, energie: potentiel(x, c) })).toBeCloseTo(0, 6);
    expect(horizon(a)).toBeCloseTo(1 + Math.sqrt(0.19), 12);
  });

  it('bornes : périastre et apoastre d’une orbite liée, chute, fuite', () => {
    const c = { a: 0, energie: 0.97, momentZ: 4, carter: 0 };
    const b = bornes(12, c);
    expect(b.bas).not.toBeNull();
    expect(b.haut).not.toBeNull();
    expect(c.energie - potentiel(b.bas!, c)).toBeCloseTo(0, 9);
    expect(c.energie - potentiel(b.haut!, c)).toBeCloseTo(0, 9);
    expect(b.bas!).toBeLessThan(12);
    expect(b.haut!).toBeGreaterThan(12);
    // sans moment cinétique : rien n'arrête la chute ; E ≥ 1 : pas d'apoastre
    expect(bornes(12, { a: 0, energie: 0.95, momentZ: 0, carter: 0 }).bas).toBeNull();
    expect(bornes(12, { ...c, energie: 1.05 }).haut).toBeNull();
    const k = courbe(2.01, 100, 50, c);
    expect(k.r).toHaveLength(50);
    expect(k.v.every(Number.isFinite)).toBe(true);
  });
});

describe('vol : prévision, constantes, commandes selon le mouvement', () => {
  it('l’équation radiale du cours redonne le (dr/dτ)² de la trajectoire intégrée', async () => {
    const vol = await instancier(octets());
    for (const scene of [orbite, donnees.scenes.find((s) => s.rotation > 0)!]) {
      vol.demarrer(scene, cameraFilm(scene, 0.2));
      for (let i = 0; i < 300; i++) vol.avancer(0.5, 2e-4, { versAstre: i % 2, cote: -1 });
      for (let i = 0; i < 40; i++) vol.avancer(2, 0, libre);
      const e = vol.etat();
      const c = { a: scene.rotation, energie: e.energie, momentZ: e.momentZ, carter: e.carter };
      expect(e.vitesseRadiale ** 2).toBeGreaterThan(1e-7);
      expect(vitesseRadiale2(e.r, e.position[2]! / e.r, c) / e.vitesseRadiale ** 2).toBeCloseTo(1, 5);
    }
    vol.arreter();
  });

  it('→ accélère et élargit l’orbite, ← freine et la resserre, quel que soit le sens de l’orbite', async () => {
    const vol = await instancier(octets());
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    const p0 = vol.prevoir()!;
    expect(p0.issue).toBe(ORBITE);
    expect(ovale(p0)).toBeLessThan(1e-3);
    expect(p0.points.slice(0, 2)).toEqual(vol.etat().position.slice(0, 2));
    const e0 = vol.etat().energie;
    for (let i = 0; i < 60; i++) vol.avancer(1, 2e-4, { versAstre: 0, cote: 1 });
    expect(vol.etat().energie).toBeGreaterThan(e0);
    expect(vol.prevoir()!.rMax).toBeGreaterThan(31);
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    for (let i = 0; i < 60; i++) vol.avancer(1, 2e-4, { versAstre: 0, cote: -1 });
    const p = vol.prevoir()!;
    expect(vol.etat().energie).toBeLessThan(e0);
    expect(p.issue).toBe(ORBITE);
    expect(p.rMin).toBeLessThan(29);
    // les bornes de la prévision sont les points de rebroussement du potentiel
    const e = vol.etat();
    const b = bornes(e.r, { a: 0, energie: e.energie, momentZ: e.momentZ, carter: e.carter });
    expect(p.rMin / b.bas!).toBeCloseTo(1, 2);
    expect(p.rMax / b.haut!).toBeCloseTo(1, 2);
    // freiner longtemps : la prévision annonce l'horizon ; accélérer fort : la fuite
    for (let i = 0; i < 400 && vol.prevoir()?.issue !== CHUTE_HORIZON; i++) vol.avancer(1, 1e-3, { versAstre: 0, cote: -1 });
    expect(vol.prevoir()!.issue).toBe(CHUTE_HORIZON);
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    for (let i = 0; i < 400 && vol.etat().energie < 1.01; i++) vol.avancer(1, 1e-3, { versAstre: 0, cote: 1 });
    expect(vol.prevoir()!.issue).toBe(FUITE);
    vol.arreter();
    expect(vol.prevoir()).toBeNull();
  });
});

describe('école de pilotage', () => {
  it('huit leçons, textes présents dans les deux langues', async () => {
    const { UI_TROU_NOIR } = await import('../../src/i18n/ui_trou_noir');
    expect(LECONS).toHaveLength(8);
    for (const l of LECONS) for (const s of ['titre', 'but', 'geste', 'pourquoi', 'bravo']) {
      const t = UI_TROU_NOIR[`tn_ecole_${l.cle}_${s}`];
      expect(t, `${l.cle}_${s}`).toBeDefined();
      expect(t![0].length).toBeGreaterThan(3);
      expect(t![1].length).toBeGreaterThan(3);
    }
  });

  it('chaque leçon est faisable : un vol scripté atteint son but', async () => {
    const vol = await instancier(octets());
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    let angle = 0;
    let immobile = 0;
    let avant = vol.etat().position;
    const s = (): Situation => ({ etat: vol.etat(), prevision: vol.prevoir(), angle, immobile });
    const pas = (duree: number, acc: number, cote: number): void => {
      vol.avancer(duree, acc, { versAstre: 0, cote });
      const ici = vol.etat().position;
      angle += angleEntre(avant, ici);
      avant = ici;
    };
    const lecon = (cle: string): ((x: Situation) => number) => LECONS.find((l) => l.cle === cle)!.avancement;
    // 1. un quart de tour sans pousser
    expect(lecon('lire')(s())).toBe(0);
    for (let i = 0; i < 400 && lecon('lire')(s()) < 1; i++) pas(1, 0, 0);
    expect(lecon('lire')(s())).toBe(1);
    // 2. freiner : périastre sous 20
    expect(lecon('descendre')(s())).toBeLessThan(0.1);
    for (let i = 0; i < 2000 && lecon('descendre')(s()) < 1; i++) pas(1, 2e-4, -1);
    expect(lecon('descendre')(s())).toBe(1);
    expect(lecon('circulariser')(s())).toBeLessThan(1);
    // 3. descendre au périastre puis circulariser
    for (let i = 0; i < 4000 && vol.etat().r > vol.prevoir()!.rMin * 1.002; i++) pas(0.5, 0, 0);
    expect(vol.orbite()).toBe(true);
    expect(lecon('circulariser')(s())).toBe(1);
    // 4. accélérer : apoastre au-dessus de 40
    for (let i = 0; i < 4000 && lecon('monter')(s()) < 1; i++) pas(1, 2e-4, 1);
    expect(lecon('monter')(s())).toBe(1);
    expect(vol.etat().energie).toBeLessThan(1);
    // 5. immobile huit secondes
    expect(vol.surPlace(1)).toBe(EN_VOL);
    immobile = 8;
    expect(lecon('surplace')(s())).toBe(1);
    // 6. orbite ronde près de la dernière orbite stable
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    for (let i = 0; i < 4000 && vol.prevoir()!.rMin > 7.2; i++) pas(1, 2e-4, -1);
    expect(vol.prevoir()!.issue).toBe(ORBITE);
    for (let i = 0; i < 8000 && vol.etat().r > vol.prevoir()!.rMin * 1.002; i++) pas(0.5, 0, 0);
    expect(vol.orbite()).toBe(true);
    expect(lecon('isco')(s())).toBe(1);
    // 7. fuite
    for (let i = 0; i < 4000 && lecon('fuir')(s()) < 1; i++) pas(0.5, 2e-3, 1);
    expect(lecon('fuir')(s())).toBe(1);
    // 8. plonger
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    expect(lecon('plonger')(s())).toBe(0);
    for (let i = 0; i < 6000 && vol.etat().r > vol.etat().horizon && vol.etat().sort === EN_VOL; i++) pas(0.5, vol.prevoir()?.issue === CHUTE_HORIZON ? 0 : 1e-3, -1);
    expect(lecon('plonger')(s())).toBe(1);
    vol.arreter();
  });
});
