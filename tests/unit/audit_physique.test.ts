import { beforeAll, describe, expect, it } from 'vitest';
import { Libration } from '../../src/anim/animations/libration';
import { Precession } from '../../src/anim/animations/precession';
import * as lb from '../../src/calc/libration';
import { toutCharger } from '../../src/i18n/i18n';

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
