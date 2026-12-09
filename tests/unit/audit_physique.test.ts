import { beforeAll, describe, expect, it } from 'vitest';
import { Chirp } from '../../src/anim/animations/chirp';
import { Cratere } from '../../src/anim/animations/cratere';
import { Foyers } from '../../src/anim/animations/foyers';
import { Jwst } from '../../src/anim/animations/jwst';
import { Libration } from '../../src/anim/animations/libration';
import { Mutuels } from '../../src/anim/animations/mutuels';
import { OptiqueAdaptative } from '../../src/anim/animations/optique_adaptative';
import { Precession } from '../../src/anim/animations/precession';
import { RayonsX } from '../../src/anim/animations/rayons_x';
import { Resolution } from '../../src/anim/animations/resolution';
import { Roche } from '../../src/anim/animations/roche';
import { Seculaire } from '../../src/anim/animations/seculaire';
import * as lb from '../../src/calc/libration';
import { toutCharger, trEn } from '../../src/i18n/i18n';

beforeAll(async () => {
  await toutCharger();
});

/** Audit physique de décembre 2026 (jumeau de tests/test_audit_physique.py de Coupole) : libellés exacts. */
describe('audit physique : libellés des valeurs (non-régression)', () => {
  it('précession : le décalage du point vernal est négatif après 2000, et le libellé le dit (pas « recul » négatif)', () => {
    const a = new Precession().initialiser();
    a.annee.setValue(2026);
    const v = a.valeurs().find(([k]) => k.includes('point vernal'));
    expect(v).toBeDefined();
    expect(v![0]).toBe('Décalage du point vernal depuis l’an 2000 (négatif : recul)');
    expect(v![1].startsWith('−0,36')).toBe(true);
    a.annee.setValue(-6957);
    const w = a.valeurs().find(([k]) => k.includes('point vernal'))!;
    expect(w[1].startsWith('125,1')).toBe(true);
  });

  it('libration : sans rotation, la valeur affichée est ν et le libellé dit l = ν (pas ν − M)', () => {
    const a = new Libration().initialiser();
    const sync = a.valeurs()[1]!;
    expect(sync[0]).toBe('Libration en longitude l = ν − M');
    a.jours = 4.4;
    a.rotation.setCurrentIndex(a.rotation.findData('aucune'));
    const [k, v] = a.valeurs()[1]!;
    expect(k).toBe('Libration en longitude, Lune sans rotation : l = ν');
    const [l] = lb.libration(a.m(), a.e.value(), a.i.value(), a.varpi.value(), false);
    expect(l).toBeGreaterThan(5.0);
    expect(v.startsWith(l.toFixed(1).replace('.', ','))).toBe(true);
  });
});

/** Suite donnée aux constats APPROX. et NON SOURCÉ (jumeau de tests/test_audit_physique.py de Coupole). */
const tt = (cle: string): [string, string] => [trEn('fr', cle), trEn('en', cle)];
const vals = (a: { valeurs(): [string, string][] }): Map<string, string> => new Map(a.valeurs());

describe('audit physique : approximations dites et sources citées', () => {
  it('foyers : surface focale et dérotateur sourcés (VLT-SPE-ESO-10000-2723), argent de Gemini, rayons méridiens', () => {
    const rc = tt('anim_telescopefoci_comb_rc');
    expect(rc[0]).toContain('2\u202f089,6 mm');
    expect(rc[1]).toContain('2,089.6 mm');
    for (const t of rc) expect(t).toContain('VLT-SPE-ESO-10000-2723');
    expect(rc[0]).not.toContain('2,09 m');
    const pose = tt('anim_telescopefoci_pose_aide');
    expect(pose[0]).toContain('0,1″');
    expect(pose[1]).toContain('0.1″');
    for (const t of pose) expect(t).toContain('§ 3.3.6, p. 16');
    const ag = tt('anim_telescopefoci_src_ag_visible');
    expect(ag[0]).toContain('90 à 93 % à 470 nm');
    expect(ag[1]).toContain('90 to 93 % at 470 nm');
    const a = new Foyers().initialiser();
    a.montage.setCurrentIndex(a.montage.findData('combinaisons'));
    expect(vals(a).get('Étalement au meilleur plan pour ce champ (rayons méridiens)')!.startsWith('4,4 µm')).toBe(true);
  });

  it('JWST : surface du modèle en hexagones parfaits, largeur des bras estimée', () => {
    const a = new Jwst().initialiser();
    a.montage.setCurrentIndex(a.montage.findData('pupille'));
    const v = vals(a).get('Surface collectrice (modèle)')!;
    expect(v.startsWith('26,28 m², 18 segments hexagonaux parfaits')).toBe(true);
    expect(v).toContain('25,4 m²');
    expect(v).toContain('3 %');
    expect(tt('anim_jwstmirrors_largeur_aide')[0]).toContain('aucune source trouvée');
  });

  it('optique adaptative : exp(−σ²) signalé comme approximation au-delà de σ² = 1', () => {
    const a = new OptiqueAdaptative().initialiser();
    expect(vals(a).get('Bilan du modèle (rad² à λ)')).not.toContain('approximation');
    a.lam.setValue(0.5);
    expect(vals(a).get('Bilan du modèle (rad² à λ)')!.endsWith('(approximation : σ² > 1 rad², hors du domaine de Maréchal)')).toBe(true);
  });

  it('chirp : le calcul de 35 à 150 Hz prolonge la formule au-delà de la dernière orbite stable', () => {
    const v = vals(new Chirp().initialiser()).get('Comparaison publiée')!;
    expect(v.endsWith('cycles en 0,16 s, formule prolongée au-delà de la dernière orbite stable, 62,3 Hz)')).toBe(true);
  });

  it('Roche : 2,44 arrondi, 2,455 des ellipsoïdes de Roche', () => {
    expect(vals(new Roche().initialiser()).has('Limite de Roche, satellite fluide 2,44 R ∛(ρₚ/ρₛ) (arrondi ; 2,455 selon Chandrasekhar)')).toBe(true);
    for (const t of tt('anim_roche_modele_aide')) expect(t.includes('2,455') || t.includes('2.455')).toBe(true);
  });

  it('rayons X : λ comparable à la distance entre atomes entre 4 et 12 keV', () => {
    const v = vals(new RayonsX().initialiser()).get('Photon')!;
    expect(v.startsWith('E = 1,00 keV, λ = hc/E = 1,240 nm')).toBe(true);
    expect(v).toContain('entre 4 et 12 keV ;');
  });

  it('résolution : convention 1,22 λ/D = seeing dite', () => {
    const a = new Resolution().initialiser();
    a.seeing.setValue(1.0);
    expect(vals(a).has('Diamètre où le rayon d’Airy 1,22 λ/D égale le seeing (largeur à mi-hauteur)')).toBe(true);
  });

  it('cratère : diamètres réels des exemples, mégatonne et seuil de 200 m présentés comme tels', () => {
    const a = new Cratere().initialiser();
    let v = vals(a);
    expect(v.has('Cratère réel')).toBe(false);
    expect(v.get('Énergie ½ m v²')!.endsWith('définition : 4,184 × 10¹⁵ J)')).toBe(true);
    a.exemple.setCurrentIndex(a.exemple.findData('meteor_crater'));
    v = vals(a);
    expect(v.get('Cratère réel')!.startsWith('Meteor Crater : 1,18 km')).toBe(true);
    expect(v.get('Cratère réel')!.endsWith('1,52 km (+29 %)')).toBe(true);
    expect(v.get('Attention')!.startsWith('impacteur de moins de 200 m environ (ordre de grandeur')).toBe(true);
    a.exemple.setCurrentIndex(a.exemple.findData('chicxulub'));
    v = vals(a);
    expect(v.get('Cratère réel')).toContain('180 km (Hildebrand et al. 1991');
    expect(v.get('Cratère réel')!.endsWith('(−21 % par rapport à 150 km)')).toBe(true);
    a.v.setValue(25.0);
    expect(vals(a).has('Cratère réel')).toBe(false);
  });

  it('précession séculaire : ordre de grandeur aux fortes excentricités', () => {
    const a = new Seculaire().initialiser();
    const k = 'Précession A = (n/4) Σ (m/M☉) α² b(α)';
    expect(vals(a).get(k)!.endsWith('par an (ordre de grandeur aux fortes excentricités)')).toBe(true);
    a.e.setValue(0.1);
    expect(vals(a).get(k)!.endsWith('″ par an')).toBe(true);
  });

  it('phénomènes mutuels : angle de phase jusqu’à 12°', () => {
    const a = new Mutuels().initialiser();
    expect(a.phase.maxi).toBe(12.0);
    const aide = tt('anim_mutualevents_phase_aide');
    expect(aide[0]).toContain('12° au plus');
    expect(aide[1]).toContain('12° at most');
    expect(aide[0]).not.toContain('11°');
  });

  it('Orion : source de la distance d’Alnitak dans l’aide', () => {
    for (const t of tt('anim_orion3d_barres_aide')) {
      expect(t).toContain('387 ± 54 pc');
      expect(t).toContain('Hummel et al. 2013 (A&A 554, A52, § 3)');
    }
  });
});
