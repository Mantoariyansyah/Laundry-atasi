import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../src/app';
import { getPrisma, disconnectPrisma } from '../../src/lib/prisma';
import { seedDatabase, TENANT_ID } from '../../src/seed/seed';

export { TENANT_ID };

export async function createTestApp(): Promise<FastifyInstance> {
  return buildApp({ logger: false });
}

export async function resetDatabase(): Promise<void> {
  await seedDatabase(getPrisma(), { reset: true });
}

export async function closeTestDb(): Promise<void> {
  await disconnectPrisma();
}

export interface LoginResult {
  token: string;
  user: { id: string; name: string; role: string; staffId: string; branchCode: string; title: string };
}

export async function login(app: FastifyInstance, role: 'owner' | 'employee', staffId: string, pin: string): Promise<LoginResult> {
  const response = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { role, staffId, pin } });
  if (response.statusCode !== 200) throw new Error(`Login failed (${response.statusCode}): ${response.body}`);
  // POST /auth/login returns a flat SessionUser whose `id` is the opaque bearer token.
  const user = response.json() as LoginResult['user'];
  return { token: user.id, user };
}

export function bearer(token: string): Record<string, string> {
  return { authorization: `Bearer ${token}` };
}

export async function ownerToken(app: FastifyInstance): Promise<string> {
  return (await login(app, 'owner', 'OWN-001', '1812')).token;
}

export async function cashierToken(app: FastifyInstance, branchCode = 'KMG'): Promise<string> {
  const pins: Record<string, string> = { KMG: '2401', DGO: '3182', MTG: '4726', SPD: '5308', PDI: '6145', BSD: '7260', BTR: '8354', KGD: '9417' };
  return (await login(app, 'employee', branchCode, pins[branchCode] ?? '2401')).token;
}
