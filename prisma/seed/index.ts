import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Running Clinic OS seed...');

  // ─── 1. Subscription Plans ───────────────────────────────────────────────
  let growthPlan = await prisma.subscriptionPlan.findFirst({ where: { tier: 'GROWTH' } });
  if (!growthPlan) {
    growthPlan = await prisma.subscriptionPlan.create({
      data: {
        name: 'Growth Pilot',
        tier: 'GROWTH',
        monthlyPriceINR: 5000,
        annualPriceINR: 50000,
        maxDoctors: 5,
      }
    });
  }

  // ─── 2. Platform Feature Flags ───────────────────────────────────────────
  let flag = await prisma.featureFlag.findFirst({ where: { key: 'BETA_WHATSAPP_ENABLED' } });
  if (!flag) {
    flag = await prisma.featureFlag.create({
      data: { key: 'BETA_WHATSAPP_ENABLED', isEnabled: true, description: 'Active Execution' }
    });
  }

  // ─── 3. Super Admin ───────────────────────────────────────────────────────
  const founderEmail = 'founder@clinicos.app';
  const dummyHash = await bcrypt.hash('Pilot123!', 10);
  const admin = await prisma.adminUser.upsert({
    where: { email: founderEmail },
    update: { passwordHash: dummyHash, isActive: true, role: 'SUPER_ADMIN' },
    create: {
      email: founderEmail,
      firstName: 'System',
      lastName: 'Founder',
      passwordHash: dummyHash,
      role: 'SUPER_ADMIN',
    }
  });

  // ─── 4. Clinic A — Sunrise Dental (primary clinic) ───────────────────────
  const clinicAPayload = {
    name: 'Sunrise Dental + Maxillofacial Residency',
    slug: 'sunrise-dental-residency',
    status: 'ACTIVE' as const,
  };
  let clinicA = await prisma.clinic.findFirst({ where: { slug: clinicAPayload.slug } });
  if (!clinicA) {
    clinicA = await prisma.clinic.create({ data: clinicAPayload });
  } else if (clinicA.status !== 'ACTIVE') {
    clinicA = await prisma.clinic.update({ where: { id: clinicA.id }, data: { status: 'ACTIVE' } });
  }
  const clinicAId = clinicA.id;

  // ─── 5. Clinic B — Green Valley Clinic (multi-clinic testing) ────────────
  // This is the second clinic used to validate the /clinic-select UI flow.
  const clinicBPayload = {
    name: 'Green Valley General Practice',
    slug: 'green-valley-gp',
    status: 'ACTIVE' as const,
    city: 'Bangalore',
    state: 'Karnataka',
  };
  let clinicB = await prisma.clinic.findFirst({ where: { slug: clinicBPayload.slug } });
  if (!clinicB) {
    clinicB = await prisma.clinic.create({ data: clinicBPayload });
    console.log('✅ Created Clinic B: Green Valley General Practice');
  } else if (clinicB.status !== 'ACTIVE') {
    clinicB = await prisma.clinic.update({ where: { id: clinicB.id }, data: { status: 'ACTIVE' } });
  }
  const clinicBId = clinicB.id;

  // ─── 6. Shared password hash ──────────────────────────────────────────────
  const demoHash = await bcrypt.hash('demo123', 10);

  // ─── 7. Users for Clinic A (Sunrise Dental) ───────────────────────────────
  const clinicARoles = [
    { email: 'owner@sunrisedental.com',    firstName: 'Dr. Rahul', lastName: 'Sharma',      role: 'CLINIC_OWNER',  status: 'ACTIVE',   hash: dummyHash },
    { email: 'frontdesk@sunrisedental.com',firstName: 'Priya',     lastName: 'Menon',       role: 'RECEPTIONIST',  status: 'ACTIVE',   hash: dummyHash },
    { email: 'surgeon@sunrisedental.com',  firstName: 'Dr. Vivek', lastName: 'Kumar',       role: 'DOCTOR',        status: 'ACTIVE',   hash: dummyHash },
    { email: 'pending.invite@sunrisedental.com', firstName: 'Trainee', lastName: 'One',     role: 'RECEPTIONIST',  status: 'INVITED',  hash: dummyHash },
    { email: 'accepted.idle@sunrisedental.com',  firstName: 'Trainee', lastName: 'Two',     role: 'RECEPTIONIST',  status: 'ACCEPTED', hash: dummyHash },
    // Demo accounts also active in Clinic A
    { email: 'owner@demo.com',       firstName: 'Demo', lastName: 'Owner',        role: 'CLINIC_OWNER', status: 'ACTIVE', hash: demoHash },
    { email: 'reception@demo.com',   firstName: 'Demo', lastName: 'Receptionist', role: 'RECEPTIONIST', status: 'ACTIVE', hash: demoHash },
    { email: 'doctor@demo.com',      firstName: 'Demo', lastName: 'Doctor',       role: 'DOCTOR',       status: 'ACTIVE', hash: demoHash },
  ];

  for (const r of clinicARoles) {
    let u = await prisma.user.findUnique({ where: { email: r.email } });
    if (!u) {
      u = await prisma.user.create({
        data: {
          email: r.email,
          phone: `+9198765${String(clinicARoles.indexOf(r)).padStart(5, '0')}`,
          firstName: r.firstName,
          lastName: r.lastName,
          passwordHash: r.hash,
        }
      });
    } else {
      await prisma.user.update({ where: { id: u.id }, data: { passwordHash: r.hash } });
    }

    const m = await prisma.clinicMember.findFirst({ where: { clinicId: clinicAId, userId: u.id } });
    if (!m) {
      await prisma.clinicMember.create({
        data: {
          clinicId: clinicAId,
          userId: u.id,
          role: r.role as any,
          status: r.status as any,
          joinedAt: r.status === 'ACTIVE' ? new Date() : null,
        }
      });
    } else {
      await prisma.clinicMember.update({
        where: { id: m.id },
        data: { role: r.role as any, status: r.status as any },
      });
    }
  }

  // ─── 8. Users for Clinic B (Green Valley) ─────────────────────────────────
  // IMPORTANT: surgeon@sunrisedental.com and doctor@demo.com are BOTH given
  // ACTIVE membership in Clinic B. This creates the multi-clinic scenario
  // required for /clinic-select to appear after login.
  const clinicBRoles = [
    // Owner of Green Valley (separate person)
    { email: 'owner@greenvalley.com',      firstName: 'Dr. Anjali', lastName: 'Nair',    role: 'CLINIC_OWNER', status: 'ACTIVE', hash: dummyHash },
    { email: 'frontdesk@greenvalley.com',  firstName: 'Ramesh',     lastName: 'Pillai',  role: 'RECEPTIONIST', status: 'ACTIVE', hash: dummyHash },
    // Multi-clinic doctor: SAME user as Clinic A — this triggers /clinic-select
    { email: 'surgeon@sunrisedental.com',  firstName: 'Dr. Vivek',  lastName: 'Kumar',   role: 'DOCTOR',       status: 'ACTIVE', hash: dummyHash },
    // Demo doctor also multi-clinic
    { email: 'doctor@demo.com',            firstName: 'Demo',       lastName: 'Doctor',  role: 'DOCTOR',       status: 'ACTIVE', hash: demoHash },
  ];

  for (const r of clinicBRoles) {
    let u = await prisma.user.findUnique({ where: { email: r.email } });
    if (!u) {
      u = await prisma.user.create({
        data: {
          email: r.email,
          phone: `+9187654${String(clinicBRoles.indexOf(r)).padStart(5, '0')}`,
          firstName: r.firstName,
          lastName: r.lastName,
          passwordHash: r.hash,
        }
      });
    } else {
      await prisma.user.update({ where: { id: u.id }, data: { passwordHash: r.hash } });
    }

    // Upsert membership in Clinic B — unique constraint is [userId, clinicId]
    const m = await prisma.clinicMember.findFirst({ where: { clinicId: clinicBId, userId: u.id } });
    if (!m) {
      await prisma.clinicMember.create({
        data: {
          clinicId: clinicBId,
          userId: u.id,
          role: r.role as any,
          status: r.status as any,
          joinedAt: r.status === 'ACTIVE' ? new Date() : null,
        }
      });
      console.log(`✅ Added ${r.email} → Clinic B (${r.role}, ACTIVE)`);
    } else {
      await prisma.clinicMember.update({
        where: { id: m.id },
        data: { role: r.role as any, status: r.status as any },
      });
    }
  }

  // ─── 9. Clinic A: Champion + Readiness + Pilot ────────────────────────────
  const championUser = await prisma.user.findUnique({ where: { email: 'frontdesk@sunrisedental.com' } });
  if (championUser) {
    await prisma.clinic.update({ where: { id: clinicAId }, data: { championId: championUser.id } });
  }

  await prisma.clinicReadiness.upsert({
    where: { clinicId: clinicAId },
    update: { championAssigned: true, emergencyBinderReady: true, fallbackSyncTested: true, inviteLifecycleDone: true, staffTrained: true, paymentFlowTested: true, isLive: true },
    create:  { clinicId: clinicAId, championAssigned: true, emergencyBinderReady: true, fallbackSyncTested: true, inviteLifecycleDone: true, staffTrained: true, paymentFlowTested: true, isLive: true },
  });

  await prisma.clinicPilot.upsert({
    where: { clinicId: clinicAId },
    update: { status: 'ACTIVE', ownerWillingROI: true, hasChampion: true, opdSizeValid: true, leakageAdmitted: true, freeForeverExpected: false, appointmentsRecovered: 14, revenueRecovered: 8500, duesRecovered: 2400 },
    create: { clinicId: clinicAId, status: 'ACTIVE', ownerWillingROI: true, hasChampion: true, opdSizeValid: true, leakageAdmitted: true, freeForeverExpected: false, appointmentsRecovered: 14, revenueRecovered: 8500, duesRecovered: 2400, courtesyLeakageReduced: 1200, startDate: new Date(Date.now() - 7 * 86400000) },
  });

  // ─── 10. Clinic B: Basic pilot setup ──────────────────────────────────────
  await prisma.clinicPilot.upsert({
    where: { clinicId: clinicBId },
    update: { status: 'ACTIVE', ownerWillingROI: true, hasChampion: true, opdSizeValid: true, leakageAdmitted: true, freeForeverExpected: false, appointmentsRecovered: 3, revenueRecovered: 2100, duesRecovered: 500 },
    create: { clinicId: clinicBId, status: 'ACTIVE', ownerWillingROI: true, hasChampion: true, opdSizeValid: true, leakageAdmitted: true, freeForeverExpected: false, appointmentsRecovered: 3, revenueRecovered: 2100, duesRecovered: 500, courtesyLeakageReduced: 0, startDate: new Date(Date.now() - 2 * 86400000) },
  });

  // ─── 11. Fee Template (Clinic A) ──────────────────────────────────────────
  let feeTempl = await prisma.feeTemplate.findFirst({ where: { clinicId: clinicAId, name: 'Root Canal Treatment' } });
  if (!feeTempl) {
    feeTempl = await prisma.feeTemplate.create({
      data: { clinicId: clinicAId, name: 'Root Canal Treatment', serviceType: 'PROCEDURE' as any, amount: 4500, currency: 'INR', isActive: true, isDefault: true }
    });
  }

  // ─── 12. Patient + Appointment + Invoice + Payment (Clinic A) ─────────────
  const doctorUser = await prisma.user.findUnique({ where: { email: 'surgeon@sunrisedental.com' } });
  const docMember  = await prisma.clinicMember.findFirst({ where: { userId: doctorUser!.id, clinicId: clinicAId } });

  let patient = await prisma.patient.findFirst({ where: { clinicId: clinicAId, phone: '+919999999999' } });
  if (!patient) {
    patient = await prisma.patient.create({ data: { clinicId: clinicAId, fullName: 'Aryan Patel', phone: '+919999999999' } });
  }

  let appointment = await prisma.appointment.findFirst({ where: { clinicId: clinicAId, patientId: patient.id } });
  if (!appointment) {
    appointment = await prisma.appointment.create({
      data: { clinicId: clinicAId, patientId: patient.id, doctorId: docMember!.id, bookedById: championUser!.id, scheduledAt: new Date(), status: 'COMPLETED' as any }
    });
  }

  let invoice = await prisma.invoice.findFirst({ where: { clinicId: clinicAId, patientId: patient.id } });
  if (!invoice) {
    invoice = await prisma.invoice.create({
      data: { clinicId: clinicAId, appointmentId: appointment.id, patientId: patient.id, createdById: championUser!.id, invoiceNumber: 'INV-SDR-' + Date.now(), status: 'ISSUED' as any, subtotal: 4500, totalAmount: 4500, outstandingAmount: 2000, paidAmount: 2500, lockedAt: new Date() }
    });
  }

  let payment = await prisma.payment.findFirst({ where: { referenceNo: 'UPI-123456789' } });
  if (!payment) {
    payment = await prisma.payment.create({
      data: { clinicId: clinicAId, invoiceId: invoice.id, amount: 2500, method: 'UPI' as any, status: 'COMPLETED' as any, referenceNo: 'UPI-123456789', collectedById: championUser!.id }
    });
  }

  // ─── 13. Audit log (Clinic A) ─────────────────────────────────────────────
  const auditExists = await prisma.auditLog.findFirst({ where: { clinicId: clinicAId, action: 'INVOICE_ISSUED' as any } });
  if (!auditExists) {
    await prisma.auditLog.createMany({
      data: [
        { clinicId: clinicAId, actorId: championUser!.id, actorType: 'USER' as any, actorRole: 'RECEPTIONIST', action: 'INVOICE_ISSUED' as any, entityType: 'INVOICE' as any, entityId: invoice.id },
        { clinicId: clinicAId, actorId: admin!.id, actorType: 'SYSTEM' as any, actorRole: 'SUPER_ADMIN', action: 'ADMIN_IMPERSONATION_STARTED' as any, entityType: 'CLINIC' as any, entityId: clinicAId, metadata: { reason: '[Customer Support Escalation] Debugging Sunrise Dental invoice generation during onboarding audit.' } },
        { clinicId: clinicAId, actorId: championUser!.id, actorType: 'USER' as any, actorRole: 'RECEPTIONIST', action: 'MEMBER_INVITED' as any, entityType: 'CLINIC' as any, entityId: clinicAId },
      ]
    });
  }

  // ─── Summary ──────────────────────────────────────────────────────────────
  console.log('\n✅ Seed complete.\n');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('MULTI-CLINIC TEST ACCOUNTS');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('  Doctor (2 clinics):  surgeon@sunrisedental.com / Pilot123!');
  console.log('  Doctor (2 clinics):  doctor@demo.com / demo123');
  console.log('  Clinic A:            Sunrise Dental + Maxillofacial Residency');
  console.log('  Clinic B:            Green Valley General Practice');
  console.log('  Expected flow:       login → /clinic-select → choose → dashboard');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('\nSingle-clinic accounts (no selector shown):');
  console.log('  Owner (Clinic A):    owner@sunrisedental.com / Pilot123!');
  console.log('  Owner (Clinic B):    owner@greenvalley.com / Pilot123!');
  console.log('  Receptionist A:      frontdesk@sunrisedental.com / Pilot123!');
  console.log('  Receptionist B:      frontdesk@greenvalley.com / Pilot123!');
  console.log('  Super Admin:         founder@clinicos.app / Pilot123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
