import 'dotenv/config';
import { getPrisma, disconnectPrisma } from '../src/lib/prisma.js';
import { seedDatabase } from '../src/seed/seed.js';

async function main(): Promise<void> {
  const prisma = getPrisma();
  await seedDatabase(prisma, { reset: true });
  console.log('Seed selesai: tenant atasi, 8 cabang, layanan, material, pelanggan, order, shift, buku stok & gaji.');
  await disconnectPrisma();
}

main().catch(async (error) => {
  console.error(error);
  await disconnectPrisma();
  process.exit(1);
});
