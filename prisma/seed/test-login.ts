import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();

async function testLogin() {
  // Try port 3000 first (API default), then 5000
  for (const port of [3000, 3001, 5000]) {
    try {
      const resp = await fetch(`http://localhost:${port}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'surgeon@sunrisedental.com', password: 'Pilot123!' }),
        signal: AbortSignal.timeout(3000),
      });
      const json = await resp.json() as any;
      const memberships = json?.data?.clinicMemberships ?? [];
      console.log(`✅ API responding on port ${port}`);
      console.log('clinicMemberships count:', memberships.length);
      memberships.forEach((m: any) => console.log(`  - ${m.clinicName} | ${m.role}`));
      console.log('user.role:', json?.data?.user?.role);
      return;
    } catch {
      console.log(`Port ${port}: not responding`);
    }
  }
}

testLogin().finally(() => p.$disconnect());
