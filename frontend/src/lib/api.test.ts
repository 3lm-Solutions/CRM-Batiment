import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import { errorMessage, toProblem } from './api';

const reponse = (status: number, data?: unknown) =>
  new AxiosError('x', 'ERR', undefined, undefined, {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data,
  });

describe('messages d’erreur de l’API', () => {
  it('garde le message en français envoyé par le serveur, avec son code', () => {
    const p = toProblem(reponse(422, { message: 'Seul un prospect rejeté peut être rouvert.', code: 'PROSPECT_NON_REJETE' }));
    expect(p).toMatchObject({ status: 422, code: 'PROSPECT_NON_REJETE', message: 'Seul un prospect rejeté peut être rouvert.' });
  });

  it('assemble les messages de validation champ par champ', () => {
    expect(toProblem(reponse(400, { message: ['Nom obligatoire', 'Email invalide'] })).message).toBe('Nom obligatoire · Email invalide');
  });

  it('donne un message clair quand le serveur n’en envoie pas', () => {
    expect(errorMessage(reponse(401))).toBe('Votre session a expiré. Reconnectez-vous.');
    expect(errorMessage(reponse(403))).toMatch(/droits/);
    expect(errorMessage(reponse(413))).toMatch(/volumineux/);
    expect(errorMessage(reponse(429))).toMatch(/Patientez/);
    expect(errorMessage(reponse(502))).toMatch(/ne répond pas/);
    expect(errorMessage(reponse(418))).toBe('La demande n’a pas abouti.');
  });

  it('ajoute la référence de la requête aux erreurs du serveur, pour le support', () => {
    const msg = errorMessage(reponse(500, { message: 'Une erreur inattendue s’est produite.', requestId: '3f2a9c1e-77aa-4b1b-9b55-2c0d5c1d0a11' }));
    expect(msg).toBe('Une erreur inattendue s’est produite. (référence : 3f2a9c1e)');
    // not on a normal refusal
    expect(errorMessage(reponse(422, { message: 'Non', requestId: 'abc' }))).toBe('Non');
  });

  it('distingue serveur injoignable, délai dépassé et erreur inconnue', () => {
    expect(errorMessage(new AxiosError('Network Error', 'ERR_NETWORK'))).toMatch(/injoignable.*connexion/);
    expect(errorMessage(new AxiosError('timeout', 'ECONNABORTED'))).toMatch(/trop de temps/);
    expect(errorMessage(new Error('boom'))).toMatch(/inattendue/);
  });

  it('ne montre jamais de jargon technique au lieu d’un message', () => {
    const msg = errorMessage(reponse(500, '<html>Internal Server Error</html>'));
    expect(msg).not.toMatch(/html|Internal Server Error/);
  });
});
