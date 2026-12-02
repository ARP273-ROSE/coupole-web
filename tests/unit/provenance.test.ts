/** Provenance affichée des animations hors ClassAction : jamais une clé brute (anim_<cle>_adapte), en FR comme en EN. */
import { describe, expect, it } from 'vitest';
import FR from '../../src/i18n/genere/anim.fr.json';
import EN from '../../src/i18n/genere/anim.en.json';
import CAT from '../../src/donnees/genere/catalogue.json';

describe('provenance des animations hors ClassAction', () => {
  const hors = Object.keys((CAT as { hors_classaction?: Record<string, unknown> }).hors_classaction ?? {});
  it('le catalogue en déclare', () => expect(hors.length).toBeGreaterThan(20));
  for (const id of hors) {
    it(id, () => {
      for (const t of [FR, EN] as Record<string, string>[]) {
        expect(t[`anim_${id}_adapte`], id).toBeTruthy();
      }
    });
  }
});
