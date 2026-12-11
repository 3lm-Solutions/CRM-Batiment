import { poolOptions } from './prisma.service';

describe('Pool de connexions PostgreSQL', () => {
  it('petit sur Vercel, normal ailleurs, réglable par DB_POOL_MAX', () => {
    expect(poolOptions(undefined, true).max).toBe(3);
    expect(poolOptions(undefined, false).max).toBe(10);
    expect(poolOptions(5, true).max).toBe(5);
  });

  it('une requête n’attend jamais une connexion plus de 10 s', () => {
    expect(poolOptions(undefined, false).connectionTimeoutMillis).toBe(10_000);
  });
});
