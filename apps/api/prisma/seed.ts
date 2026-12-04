/**
 * Seed inicial.
 *  - Planos de assinatura padrão.
 *  - Super Administrador da plataforma (Ralyze Tech).
 *  - Opcional (SEED_DEMO=true): concessionária de demonstração com usuários
 *    de cada perfil. Nenhum valor FIPE é inventado: os veículos de exemplo
 *    não possuem FIPE e estão marcados como demonstração.
 */
import { PrismaClient } from '@prisma/client';
import { loadLocalEnv } from '../src/env';

loadLocalEnv();
import * as bcrypt from 'bcryptjs';
import { DEFAULT_ROLES, SYSTEM_ROLE_KEYS } from '@lojist/shared';

const prisma = new PrismaClient();

const PLANS = [
  { code: 'essencial', name: 'Essencial', priceCents: 29_900, maxUsers: 3, maxBranches: 1, maxEvaluationsPerMonth: 100, trialDays: 14 },
  { code: 'profissional', name: 'Profissional', priceCents: 59_900, maxUsers: 10, maxBranches: 2, maxEvaluationsPerMonth: 500, trialDays: 14 },
  { code: 'rede', name: 'Rede', priceCents: 129_900, maxUsers: 50, maxBranches: 10, maxEvaluationsPerMonth: null, trialDays: 14 },
];

async function main() {
  for (const plan of PLANS) {
    await prisma.plan.upsert({ where: { code: plan.code }, update: {}, create: plan });
  }

  const email = (process.env.SEED_SUPERADMIN_EMAIL ?? 'admin@ralyze.com.br').toLowerCase();
  const password = process.env.SEED_SUPERADMIN_PASSWORD;
  if (!password || password.length < 10) throw new Error('Defina SEED_SUPERADMIN_PASSWORD (mínimo 10 caracteres).');
  await prisma.user.upsert({
    where: { email },
    update: {},
    create: { email, name: 'Super Admin Ralyze', passwordHash: await bcrypt.hash(password, 12), platformRole: 'SUPER_ADMIN' },
  });
  console.log(`Super Admin: ${email}`);

  if (process.env.SEED_DEMO === 'true') await seedDemo();
}

async function seedDemo() {
  // A loja de demonstração pode ter sido renomeada nas configurações: além do
  // nome, verifica se algum usuário de demonstração já existe.
  const existente =
    (await prisma.company.findFirst({ where: { name: 'Demo Seminovos' } })) ??
    (await prisma.user.findFirst({ where: { email: { endsWith: '@demo.lojist.app' } } }));
  if (existente) {
    console.log('Empresa de demonstração já existe.');
    return;
  }
  const plan = await prisma.plan.findUniqueOrThrow({ where: { code: 'profissional' } });
  const passwordHash = await bcrypt.hash('Demo@12345', 12);

  await prisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: { name: 'Demo Seminovos', tradeName: 'Demo Seminovos', planId: plan.id, status: 'TRIAL', trialEndsAt: new Date(Date.now() + 30 * 86_400_000) },
    });
    const matriz = await tx.branch.create({ data: { companyId: company.id, name: 'Matriz', city: 'São Paulo', state: 'SP', isMain: true } });
    const filial = await tx.branch.create({ data: { companyId: company.id, name: 'Filial Zona Sul', city: 'São Paulo', state: 'SP' } });
    const roles: Record<string, string> = {};
    for (const r of DEFAULT_ROLES) {
      const role = await tx.role.create({ data: { companyId: company.id, key: r.key, name: r.name, description: r.description, permissions: r.permissions, isSystem: true } });
      roles[r.key] = role.id;
    }
    const users = [
      { name: 'Ana Proprietária', email: 'admin@demo.lojist.app', role: SYSTEM_ROLE_KEYS.ADMIN, all: true },
      { name: 'Bruno Gerente', email: 'gerente@demo.lojist.app', role: SYSTEM_ROLE_KEYS.MANAGER, all: true },
      { name: 'Carla Vendedora', email: 'vendedor@demo.lojist.app', role: SYSTEM_ROLE_KEYS.SALES, all: false },
      { name: 'Diego Financeiro', email: 'financeiro@demo.lojist.app', role: SYSTEM_ROLE_KEYS.FINANCE, all: true },
    ];
    let adminId = '';
    for (const u of users) {
      const created = await tx.user.create({
        data: {
          companyId: company.id, roleId: roles[u.role], name: u.name, email: u.email, passwordHash, allBranches: u.all,
          branches: u.all ? undefined : { create: [{ branchId: matriz.id, companyId: company.id }] },
        },
      });
      if (u.role === SYSTEM_ROLE_KEYS.ADMIN) adminId = created.id;
    }
    await tx.purchasePolicy.create({
      data: { companyId: company.id, version: 1, marginType: 'FIXED', minDiscountCents: 500_000, isCurrent: true, createdById: adminId, createdByName: 'Ana Proprietária', notes: 'Política inicial de demonstração.' },
    });
    await tx.commissionRule.create({ data: { companyId: company.id, userId: null, type: 'PERCENT_PROFIT', valueBps: 1000, updatedById: adminId } });
    await tx.customer.create({ data: { companyId: company.id, name: 'Cliente Demonstração', phone: '11999999999', email: 'cliente@exemplo.com', createdById: adminId, notes: 'Cliente fictício de demonstração.' } });
    const demo = [
      { brand: 'Volkswagen', model: 'T-Cross', version: '1.0 200 TSI Comfortline', yearManufacture: 2022, yearModel: 2023, mileage: 28_500, color: 'Branco', fuel: 'FLEX', transmission: 'AUTOMATIC', listPriceCents: 12_990_000, acquisitionCents: 11_200_000, status: 'AVAILABLE', branchId: matriz.id, plate: 'DEM1A23' },
      { brand: 'Toyota', model: 'Corolla', version: '2.0 XEi', yearManufacture: 2021, yearModel: 2021, mileage: 45_200, color: 'Prata', fuel: 'FLEX', transmission: 'CVT', listPriceCents: 13_490_000, acquisitionCents: 11_900_000, status: 'PREPARING', branchId: matriz.id, plate: 'DEM2B34' },
      { brand: 'Honda', model: 'HR-V', version: '1.5 EXL', yearManufacture: 2023, yearModel: 2023, mileage: 15_000, color: 'Cinza', fuel: 'FLEX', transmission: 'CVT', listPriceCents: 16_490_000, acquisitionCents: 14_500_000, status: 'AVAILABLE', branchId: filial.id, plate: 'DEM3C45' },
    ] as const;
    for (const v of demo) {
      await tx.vehicle.create({
        data: { ...v, companyId: company.id, createdById: adminId, createdByName: 'Ana Proprietária', notes: 'Veículo de demonstração (dados fictícios, sem valor FIPE).',
          events: { create: { companyId: company.id, type: 'created', data: { source: 'seed' }, userId: adminId, userName: 'Ana Proprietária' } } },
      });
    }
  });
  console.log('Empresa de demonstração criada. Usuários *@demo.lojist.app — senha Demo@12345');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
