import { AuthService, FORGOT_PASSWORD_MIN_MS } from './auth.service';

/**
 * « Mot de passe oublié » on Vercel: the email must be sent BEFORE the answer (the function is
 * stopped right after it), and the answer takes the same minimum time with or without an account.
 */
describe('AuthService.forgotPassword', () => {
  const message = 'Si un compte existe pour cet email, un code de vérification a été envoyé.';

  function monter(user: { id: number; email: string; actif: boolean } | null) {
    const ordre: string[] = [];
    const prisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(user),
        update: jest.fn().mockResolvedValue(user),
      },
    };
    const passwords = {
      generateResetCode: jest.fn().mockReturnValue('123456'),
      hashResetCode: jest.fn().mockReturnValue('hash'),
    };
    const mail = {
      send: jest.fn().mockImplementation(() => {
        ordre.push('email');
        return Promise.resolve(true);
      }),
    };
    const service = new AuthService(
      prisma as never,
      {} as never,
      passwords as never,
      mail as never,
      {} as never,
    );
    return { service, prisma, mail, ordre };
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("envoie l'email avant de répondre", async () => {
    const { service, mail, ordre } = monter({ id: 7, email: 'a@b.fr', actif: true });
    const reponse = service.forgotPassword({ email: 'a@b.fr' }).then((r) => {
      ordre.push('reponse');
      return r;
    });
    await jest.advanceTimersByTimeAsync(FORGOT_PASSWORD_MIN_MS);
    await expect(reponse).resolves.toEqual({ message });
    expect(mail.send).toHaveBeenCalledWith(
      'a@b.fr',
      expect.objectContaining({ subject: expect.any(String) }),
    );
    expect(ordre).toEqual(['email', 'reponse']);
  });

  it("répond pareil, sans email, quand le compte n'existe pas ou est désactivé", async () => {
    for (const user of [null, { id: 8, email: 'c@d.fr', actif: false }]) {
      const { service, mail, prisma } = monter(user);
      const reponse = service.forgotPassword({ email: 'c@d.fr' });
      await jest.advanceTimersByTimeAsync(FORGOT_PASSWORD_MIN_MS);
      await expect(reponse).resolves.toEqual({ message });
      expect(mail.send).not.toHaveBeenCalled();
      expect(prisma.user.update).not.toHaveBeenCalled();
    }
  });

  it('ne répond pas avant la durée minimale, compte ou pas', async () => {
    for (const user of [null, { id: 9, email: 'e@f.fr', actif: true }]) {
      const { service } = monter(user);
      let fini = false;
      const reponse = service.forgotPassword({ email: 'e@f.fr' }).then(() => {
        fini = true;
      });
      await jest.advanceTimersByTimeAsync(FORGOT_PASSWORD_MIN_MS - 100);
      expect(fini).toBe(false);
      await jest.advanceTimersByTimeAsync(100);
      await reponse;
      expect(fini).toBe(true);
    }
  });
});
