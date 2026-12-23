import { describe, expect, it } from 'vitest';
import { href, parseRoute, ROUTES, type RouteName } from './router';

describe('routes', () => {
  it('fait l’aller-retour pour chaque route', () => {
    for (const name of Object.keys(ROUTES) as RouteName[]) {
      expect(parseRoute(href(name))).toEqual({ name });
    }
  });

  it('lit le paramètre et renvoie à l’accueil si la route est inconnue', () => {
    expect(parseRoute('#/lecon/piano-1-1')).toEqual({ name: 'lesson', param: 'piano-1-1' });
    expect(parseRoute('#/inconnu')).toEqual({ name: 'home' });
  });
});
