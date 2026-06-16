import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('Pilot123!', 10);
  const result = await prisma.adminUser.upsert({
    where: { email: 'founder@clinicos.app' },
    update: { passwordHash: hash, isActive: true },
    create: {
      email: 'founder@clinicos.app',
      firstName: 'Apex',
      lastName: 'Execution',
      passwordHash: hash,
      role: 'SUPER_ADMIN',
      isActive: true,
    },
  });
  console.log('Admin user upserted:', result.email, result.role);

  // Verify the hash works
  const isMatch = await bcrypt.compare('Pilot123!', result.passwordHash);
  console.log('Password match verification:', isMatch);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
