import { beforeAll, describe, expect, it } from 'vitest';
import { BinaireEclipses } from '../../src/anim/animations/binaire_eclipses';
import { Configurations } from '../../src/anim/animations/configurations';
import { Interferometrie } from '../../src/anim/animations/interferometrie';
import { ModuleDistance } from '../../src/anim/animations/module_distance';
import { Seidel } from '../../src/anim/animations/seidel';
import { VueEnsembleSoleil } from '../../src/anim/animations/trajectoires_soleil';
import { toutCharger } from '../../src/i18n/i18n';
import { Peintre, Rect } from '../../src/noyau/peintre';
import { fauxContexte } from './faux_canvas';

beforeAll(async () => {
  await toutCharger();
});

describe('réglages sans effet (jumeau de tests/test_anim_cours.py)', () => {
  it('vue d’ensemble du Soleil : heure masquée et indication tant qu’aucune étape 3/4 (non-régression)', () => {
    const a = new VueEnsembleSoleil().initialiser();
    expect(a.heure.visible).toBe(false);
    expect(a.etapes.some((c) => c.isChecked())).toBe(false);
    const dessine = (): string[] => {
      const { ctx, bilan } = fauxContexte();
      a.peindre(new Peintre(ctx), new Rect(0, 0, 900, 600));
      return bilan.textes;
    };
    expect(dessine().some((t) => t.startsWith('Cochez les étapes'))).toBe(true);
    a.etapes[2]!.setChecked(true);
    expect(a.heure.visible).toBe(true);
    expect(dessine().some((t) => t.startsWith('Cochez les étapes'))).toBe(false);
    a.etapes[2]!.setChecked(false);
    a.etapes[3]!.setChecked(true);
    expect(a.heure.visible).toBe(true);
    a.etapes[3]!.setChecked(false);
    expect(a.heure.visible).toBe(false);
  });

  it('masqués ou signalés : Seidel à H = 0, ω à e = 0, verrou, pause, interférométrie', () => {
    const s = new Seidel().initialiser();
    expect(s.w131.texte.endsWith('(sans effet à H = 0)')).toBe(true);
    s.champ.setValue(0.5);
    expect(s.w131.texte).toBe('Coma W₁₃₁');
    const b = new BinaireEclipses().initialiser();
    expect(b.w.texte.endsWith('(sans effet si e = 0)')).toBe(true);
    b.e.setValue(0.2);
    expect(b.w.texte.endsWith(')')).toBe(false);
    const m = new ModuleDistance().initialiser();
    const verrou = [m.m, m.M, m.d].filter((w) => !w.actif);
    expect(verrou.length).toBe(1);
    expect(verrou[0]!.texte.endsWith('(verrouillée)')).toBe(true);
    const c = new Configurations().initialiser();
    expect(c.duree_pause.visible).toBe(false);
    c.action.setCurrentIndex(c.action.findData('pause'));
    expect(c.duree_pause.visible).toBe(true);
    const i = new Interferometrie().initialiser();
    i.objet.setCurrentIndex(i.objet.findData('point'));
    expect(i.taille.visible || i.dmag.visible).toBe(false);
    i.objet.setCurrentIndex(i.objet.findData('capella'));
    expect(i.taille.visible && i.dmag.visible).toBe(true);
  });
});
