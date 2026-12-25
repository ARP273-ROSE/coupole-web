import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import donneesJson from '../../src/donnees/genere/trou_noir.json';
import { grandeurs } from '../../src/relativite/equations';
import { VOL_OCTETS, VOL_SHA256 } from '../../src/relativite/genere/vol';
import { cameraFilm, rattacherFilms, type Donnees } from '../../src/relativite/visite';
import { orbitesRemarquables, pasRond } from '../../src/app/vue_dessus';
import { decade, EN_VOL, IMPOSSIBLE, instancier, pousseeDeDepart, pousseeSurPlace, rythme, rythmeDeDepart, tendance, Trace } from '../../src/relativite/vol';

const fichier = readFileSync('public/trou-noir/vol.wasm');
const octets = (): ArrayBuffer => fichier.buffer.slice(fichier.byteOffset, fichier.byteOffset + fichier.byteLength) as ArrayBuffer;
const films = readFileSync('public/trou-noir/films.bin');
const donnees = donneesJson as unknown as Donnees;
rattacherFilms(donnees, new Float32Array(films.buffer, films.byteOffset, films.byteLength / 4));
const orbite = donnees.scenes[0]!;      // Sagittarius A*, orbite circulaire à r = 30

describe('vol piloté : le module', () => {
  it('le fichier livré est celui dont l’empreinte est inscrite, et il ne demande rien à la page', () => {
    expect(fichier.byteLength).toBe(VOL_OCTETS);
    expect(createHash('sha256').update(fichier).digest('hex')).toBe(VOL_SHA256);
    const module = new WebAssembly.Module(octets());
    expect(WebAssembly.Module.imports(module)).toEqual([]);
    expect(WebAssembly.Module.exports(module).map((e) => e.name).sort()).toEqual(['arreter', 'avancer', 'demarrer', 'disposition', 'memory', 'nombre_valeurs', 'orbite', 'prevoir', 'prevu', 'sur_place', 'valeur']);
  });

  it('un module altéré, tronqué ou d’une autre empreinte est refusé avant toute exécution', async () => {
    const altere = new Uint8Array(octets());
    altere[altere.length - 1]! ^= 1;
    await expect(instancier(altere.buffer)).rejects.toThrow(/empreinte/);
    await expect(instancier(octets().slice(0, 1000))).rejects.toThrow(/taille/);
    await expect(instancier(octets(), '0'.repeat(64))).rejects.toThrow(/empreinte/);
  });
});

describe('vol piloté : la physique', () => {
  it('reprend l’orbite là où le film l’a laissée : moteurs coupés, le rayon et l’énergie ne bougent pas', async () => {
    const vol = await instancier(octets());
    const image = cameraFilm(orbite, 0.37);
    expect(vol.demarrer(orbite, image)).toBe(true);
    const avant = grandeurs(orbite, vol.image());
    // même position, même vitesse que le film (qui est en simple précision)
    for (let k = 0; k < 7; k++) expect(vol.image()[k]!).toBeCloseTo(image[k]!, 4);
    for (let i = 0; i < 600; i++) expect(vol.avancer(2, 1, { versAstre: 0, cote: 0 })).toBe(EN_VOL);
    const apres = grandeurs(orbite, vol.image());
    expect(apres.r).toBeCloseTo(avant.r, 2);      // départ lu dans un film en simple précision : orbite à peine excentrique
    expect(apres.energie).toBeCloseTo(avant.energie, 9);
    expect(apres.momentZ).toBeCloseTo(avant.momentZ, 8);
    expect(apres.norme).toBeCloseTo(-1, 9);
    expect(apres.energie).toBeCloseTo((1 - 2 / 30) / Math.sqrt(1 - 3 / 30), 4);
    expect(vol.etat().moteurs).toEqual([0, 0, 0, 0]);
    expect(vol.moteurs()).toEqual([0, 0, 0, 0]);
    expect(vol.rayon()).toBe(apres.r);
    // lecture légère : tout sauf les deux invariants de courbure
    const leger = vol.image(false);
    expect(leger.slice(0, 23)).toEqual(vol.image().slice(0, 23));
    expect(leger.slice(23).every(Number.isNaN)).toBe(true);
    expect(vol.etat().tau).toBeCloseTo(1200, 9);
    expect(apres.ricciMax).toBeLessThan(1e-9);
    vol.arreter();
  });

  it('pousser vers l’astre rapproche, pousser à l’opposé éloigne, et la poussée se lit dans les équations', async () => {
    const vol = await instancier(octets());
    const image = cameraFilm(orbite, 0);
    vol.demarrer(orbite, image);
    const r0 = vol.etat().r;
    for (let i = 0; i < 100; i++) vol.avancer(1, 2e-3, { versAstre: 1, cote: 0 });
    expect(vol.etat().r).toBeLessThan(r0 - 1);
    expect(tendance(vol.etat().vitesseRadiale)).toBe(-1);
    const q = grandeurs(orbite, vol.image(), vol.etat().moteurs);
    // a^μ est orthogonale à u (accélération propre) et de norme égale à la poussée demandée
    const g = (v: number[], w: number[]): number => v.reduce((s, vm, m) => s + w.reduce((t, wn, n) => t + q.g[4 * m + n]! * vm * wn, 0), 0);
    expect(g(q.moteurs, q.u)).toBeCloseTo(0, 9);
    expect(Math.sqrt(g(q.moteurs, q.moteurs))).toBeCloseTo(2e-3, 9);
    vol.demarrer(orbite, image);
    for (let i = 0; i < 100; i++) vol.avancer(1, 2e-3, { versAstre: -1, cote: 0 });
    expect(vol.etat().r).toBeGreaterThan(r0 + 1);
    vol.arreter();
  });

  it('la chute libre finit à la singularité, et plus rien n’avance ensuite', async () => {
    const vol = await instancier(octets());
    const chute = donnees.scenes.find((s) => !s.boucle && s.surface === 0)!;
    expect(vol.demarrer(chute, cameraFilm(chute, 0.5))).toBe(true);
    let sort = EN_VOL as number;
    for (let i = 0; i < 5000 && sort === EN_VOL; i++) sort = vol.avancer(0.5, 0, { versAstre: 0, cote: 0 });
    expect(sort).toBe(2);
    const tau = vol.etat().tau;
    expect(vol.avancer(1, 1, { versAstre: -1, cote: 0 })).toBe(2);
    expect(vol.etat().tau).toBe(tau);
    vol.arreter();
  });

  it('toutes les scènes de la visite se reprennent en main, et les entrées absurdes ne font rien', async () => {
    const vol = await instancier(octets());
    for (const scene of donnees.scenes) {
      expect(vol.demarrer(scene, cameraFilm(scene, 0.2)), scene.astre).toBe(true);
      expect(vol.image().every(Number.isFinite), scene.astre).toBe(true);
    }
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    const r = vol.etat().r;
    expect(vol.avancer(Number.NaN, Number.POSITIVE_INFINITY, { versAstre: Number.NaN, cote: 0 })).toBe(EN_VOL);
    expect(vol.avancer(-3, -1, { versAstre: 1, cote: 1 })).toBe(EN_VOL);
    expect(vol.etat().r).toBe(r);
    const sansVitesse = cameraFilm(orbite, 0).map((v, k) => (k === 3 ? Number.NaN : v));
    expect(vol.demarrer(orbite, sansVitesse)).toBe(false);
    vol.arreter();
    expect(Number.isNaN(vol.etat().r)).toBe(true);
  });
});

describe('vol piloté : réglages de départ', () => {
  it('poussée de départ : un dixième du sur-place, arrondi, au moins 0,01 g', () => {
    expect(decade(1640)).toBe(1000);
    expect(decade(0.04)).toBe(0.1);
    // Sagittarius A*, r = 30 : sur-place 1/(r²√(1 − 2/r)) = 1,15·10⁻³ c⁴/GM, soit environ 1 660 g
    const sp = 1 / (900 * Math.sqrt(1 - 2 / 30));
    expect(pousseeSurPlace(sp, orbite)).toBeCloseTo(1661, 0);
    expect(pousseeDeDepart(sp, orbite)).toBe(100);
    expect(pousseeDeDepart(Number.NaN, orbite)).toBe(1);
    expect(pousseeDeDepart(1e-12, orbite)).toBe(0.01);
  });

  it('à la poussée de départ, dix secondes de poussée de côté ne suffisent pas à s’échapper', async () => {
    const vol = await instancier(octets());
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    const e0 = vol.etat();
    const a = (pousseeDeDepart(e0.surPlace, orbite) * 9.80665) / orbite.acceleration_ms2;
    const pas = rythmeDeDepart(e0.r) / 60;
    for (let i = 0; i < 600; i++) vol.avancer(pas, a, { versAstre: 0, cote: 1 });
    expect(vol.etat().energie).toBeLessThan(1);
    vol.arreter();
  });

  it('rythme : une orbite en quarante secondes, ralenti près de l’horizon d’un trou noir seulement', () => {
    expect((2 * Math.PI * 30 ** 1.5) / rythmeDeDepart(30)).toBeCloseTo(40, 9);
    expect(rythme(25, 30, orbite)).toBe(25);
    expect(rythme(25, 2.5, orbite)).toBeCloseTo(((2 / 3) * 3 ** 1.5) / Math.SQRT2 / 25, 12);
    expect(rythme(0.01, 2.5, orbite)).toBe(0.01);
    const etoile = donnees.scenes.find((s) => s.surface > 0)!;
    expect(rythme(25, 1.2 * etoile.horizon, etoile)).toBe(25);
    expect([tendance(-0.2), tendance(1e-5), tendance(0.3)]).toEqual([-1, 0, 1]);
  });
});

describe('vol piloté : aides au pilotage', () => {
  it('« Se mettre en orbite ici » depuis une chute : le rayon ne bouge plus, la correction est comptée', async () => {
    const vol = await instancier(octets());
    const chute = donnees.scenes.find((s) => !s.boucle && s.surface === 0)!;
    vol.demarrer(chute, cameraFilm(chute, 0.1));
    const r = vol.etat().r;
    expect(vol.orbite()).toBe(true);
    expect(vol.etat().rapidite).toBeGreaterThan(0.1);
    expect(vol.etat().energie).toBeLessThan(1);
    for (let i = 0; i < 200; i++) vol.avancer(1, 0, { versAstre: 0, cote: 0 });
    expect(vol.etat().r).toBeCloseTo(r, 4);
    // horloges : en orbite circulaire, une seconde de bord vaut 1/√(1 − 3/r) secondes lointaines
    expect(vol.etat().taux).toBeCloseTo(Math.sqrt(1 - 3 / r), 4);
    expect(vol.etat().tLoin).toBeGreaterThan(vol.etat().tau);
    vol.arreter();
  });

  it('« Rester sur place » : position figée, moteurs opposés au terme de courbure ; impossible sous l’horizon', async () => {
    const vol = await instancier(octets());
    vol.demarrer(orbite, cameraFilm(orbite, 0));
    expect(vol.surPlace(5)).toBe(EN_VOL);
    const p = vol.etat().position;
    expect(vol.surPlace(50)).toBe(EN_VOL);
    expect(vol.etat().position).toEqual(p);
    const q = grandeurs(orbite, vol.image(), vol.moteurs());
    for (let k = 0; k < 4; k++) expect(q.moteurs[k]! + q.courbure[k]!).toBeCloseTo(0, 12);
    expect(vol.etat().taux).toBeCloseTo(Math.sqrt(1 - 2 / vol.etat().r), 9);
    // Cygnus X-1 (a = 0,998) : la scène d'observateurs immobiles se reprend immobile, hors de l'ergosphère
    const cygnus = donnees.scenes.find((s) => s.moteurs)!;
    vol.demarrer(cygnus, cameraFilm(cygnus, 0.3));
    expect(vol.surPlace(1)).toBe(EN_VOL);
    expect(vol.orbite()).toBe(false);      // hors du plan équatorial
    const chute = donnees.scenes.find((s) => !s.boucle && s.surface === 0)!;
    vol.demarrer(chute, cameraFilm(chute, 0.99));
    let sort = EN_VOL as number;
    for (let i = 0; i < 4000 && vol.etat().r > 1.9; i++) sort = vol.avancer(0.05, 0, { versAstre: 0, cote: 0 });
    expect(sort).toBe(EN_VOL);
    expect(vol.surPlace(1)).toBe(IMPOSSIBLE);
    expect(vol.orbite()).toBe(false);
    expect(vol.etat().tLoin).toBe(Number.POSITIVE_INFINITY);
    vol.arreter();
  });

  it('vue de dessus : trace économe, orbites remarquables exactes, pas d’échelle rond', () => {
    const t = new Trace();
    t.ajouter(30, 0, 30);
    t.ajouter(30.1, 0, 30);       // moins d'un centième de r : ignoré
    t.ajouter(30, 1, 30);
    t.ajouter(Number.NaN, 0, 30);
    expect(t.points).toEqual([30, 0, 30, 1]);
    expect(t.portee()).toBeCloseTo(Math.hypot(30, 1), 12);
    for (let i = 0; i < 4000; i++) t.ajouter(i, 0, 1);
    expect(t.points.length).toBeLessThanOrEqual(6000);
    expect(orbitesRemarquables(0)).toEqual({ photons: 3, isco: 6 });
    const cygnus = donnees.scenes.find((s) => s.rotation > 0)!;
    expect(orbitesRemarquables(cygnus.rotation).isco).toBeCloseTo(cygnus.disque_interne, 9);
    expect([pasRond(0.9), pasRond(2.6), pasRond(4), pasRond(80)]).toEqual([1, 2, 5, 100]);
  });
});
