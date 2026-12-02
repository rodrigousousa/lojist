import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/bootstrap';
import { APP_CONFIG } from '../src/config';
import { PrismaService } from '../src/prisma/prisma.service';

const PASSWORD = 'Senha12345segura';
const run = randomBytes(4).toString('hex');
const mail = (who: string) => `${who}.${run}@test.lojist.app`;

describe('Lojist API (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: () => ReturnType<typeof request>;
  let superToken: string;
  let planId: string;
  let companyA: string;
  let companyB: string;
  let adminA: string;
  let adminB: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function login(email: string, password = PASSWORD) {
    const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  }

  async function createCompany(name: string, adminEmail: string) {
    const res = await request(app.getHttpServer())
      .post('/api/platform/companies')
      .set(auth(superToken))
      .send({ name, planId, admin: { name: `Admin ${name}`, email: adminEmail, password: PASSWORD } });
    expect(res.status).toBe(201);
    return res.body.id as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, app.get(APP_CONFIG));
    await app.init();
    prisma = app.get(PrismaService);
    http = () => request(app.getHttpServer());

    const plan = await prisma.plan.create({
      data: { code: `teste-${run}`, name: 'Plano Teste', priceCents: 10_000, maxUsers: 4, maxBranches: 2, trialDays: 14 },
    });
    planId = plan.id;
    await prisma.user.create({
      data: { email: mail('super'), name: 'Super', platformRole: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(PASSWORD, 4) },
    });
    superToken = await login(mail('super'));
    companyA = await createCompany('Loja A', mail('admin-a'));
    companyB = await createCompany('Loja B', mail('admin-b'));
    adminA = await login(mail('admin-a'));
    adminB = await login(mail('admin-b'));
  });

  afterAll(async () => {
    await app.close();
  });

  describe('autenticação', () => {
    it('rejeita senha incorreta sem revelar se o e-mail existe', async () => {
      const a = await http().post('/api/auth/login').send({ email: mail('admin-a'), password: 'errada123456' });
      const b = await http().post('/api/auth/login').send({ email: mail('ninguem'), password: 'errada123456' });
      expect(a.status).toBe(401);
      expect(b.status).toBe(401);
      expect(a.body.message).toBe(b.body.message);
    });

    it('exige token nas rotas protegidas', async () => {
      expect((await http().get('/api/vehicles')).status).toBe(401);
    });

    it('rotaciona o refresh token e revoga a família ao detectar reuso', async () => {
      const first = await http().post('/api/auth/login').set('x-client-type', 'mobile').send({ email: mail('admin-a'), password: PASSWORD });
      const rt1 = first.body.refreshToken;
      const second = await http().post('/api/auth/refresh').set('x-client-type', 'mobile').send({ refreshToken: rt1 });
      expect(second.status).toBe(200);
      const rt2 = second.body.refreshToken;
      expect(rt2).not.toBe(rt1);
      // Reuso do token antigo: deve falhar e revogar o novo também.
      expect((await http().post('/api/auth/refresh').set('x-client-type', 'mobile').send({ refreshToken: rt1 })).status).toBe(401);
      expect((await http().post('/api/auth/refresh').set('x-client-type', 'mobile').send({ refreshToken: rt2 })).status).toBe(401);
    });

    it('web recebe refresh token apenas em cookie httpOnly', async () => {
      const res = await http().post('/api/auth/login').send({ email: mail('admin-a'), password: PASSWORD });
      expect(res.body.refreshToken).toBeUndefined();
      const cookie = String(res.headers['set-cookie']);
      expect(cookie).toContain('lojist_rt=');
      expect(cookie).toContain('HttpOnly');
    });
  });

  describe('separação plataforma × concessionária', () => {
    it('ADMIN de concessionária não acessa rotas da plataforma', async () => {
      expect((await http().get('/api/platform/companies').set(auth(adminA))).status).toBe(403);
    });

    it('Super Admin não acessa rotas de concessionária', async () => {
      expect((await http().get('/api/vehicles').set(auth(superToken))).status).toBe(403);
    });

    it('nova empresa recebe filial matriz e as quatro funções padrão', async () => {
      const roles = await http().get('/api/roles').set(auth(adminA));
      expect(roles.body.map((r: any) => r.key).sort()).toEqual(['admin', 'financeiro', 'gerente', 'vendedor']);
      const me = await http().get('/api/auth/me').set(auth(adminA));
      expect(me.body.branches).toHaveLength(1);
      expect(me.body.company.status).toBe('TRIAL');
    });
  });

  describe('isolamento multiempresa', () => {
    let vehicleA: string;
    let evaluationA: string;

    beforeAll(async () => {
      const me = await http().get('/api/auth/me').set(auth(adminA));
      const v = await http()
        .post('/api/vehicles')
        .set(auth(adminA))
        .send({ branchId: me.body.branches[0].id, brand: 'Fiat', model: 'Argo', plate: 'AAA1A11', acquisitionCents: 5_000_000 });
      expect(v.status).toBe(201);
      vehicleA = v.body.id;
      const e = await http().post('/api/evaluations').set(auth(adminA)).send({ plate: 'AAA1A11' });
      evaluationA = e.body.id;
    });

    it('empresa B não lista veículos da empresa A', async () => {
      const res = await http().get('/api/vehicles').set(auth(adminB));
      expect(res.status).toBe(200);
      expect(res.body.items.find((v: any) => v.id === vehicleA)).toBeUndefined();
    });

    it('empresa B não lê, altera nem transfere veículo da empresa A pelo id', async () => {
      expect((await http().get(`/api/vehicles/${vehicleA}`).set(auth(adminB))).status).toBe(404);
      expect((await http().patch(`/api/vehicles/${vehicleA}`).set(auth(adminB)).send({ listPriceCents: 1 })).status).toBe(404);
      const unchanged = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleA } });
      expect(unchanged.listPriceCents).toBeNull();
    });

    it('empresa B não acessa avaliações da empresa A', async () => {
      expect((await http().get(`/api/evaluations/${evaluationA}`).set(auth(adminB))).status).toBe(404);
      const list = await http().get('/api/evaluations').set(auth(adminB));
      expect(list.body.items.find((e: any) => e.id === evaluationA)).toBeUndefined();
    });

    it('empresa B não consegue cadastrar veículo em filial da empresa A', async () => {
      const meA = await http().get('/api/auth/me').set(auth(adminA));
      const res = await http().post('/api/vehicles').set(auth(adminB)).send({ branchId: meA.body.branches[0].id, brand: 'X', model: 'Y' });
      expect(res.status).toBe(400);
    });

    it('empresa B não atribui função da empresa A a um usuário', async () => {
      const rolesA = await http().get('/api/roles').set(auth(adminA));
      const res = await http()
        .post('/api/users')
        .set(auth(adminB))
        .send({ name: 'Intruso', email: mail('intruso'), password: PASSWORD, roleId: rolesA.body[0].id, allBranches: true });
      expect(res.status).toBe(400);
    });

    it('auditoria de uma empresa não mostra eventos da outra', async () => {
      const res = await http().get('/api/audit-logs').set(auth(adminB));
      expect(res.body.items.every((l: any) => l.companyId === companyB)).toBe(true);
    });
  });

  describe('política de compra', () => {
    it('somente quem tem policy.manage altera a política', async () => {
      const roles = await http().get('/api/roles').set(auth(adminA));
      const gerente = roles.body.find((r: any) => r.key === 'gerente');
      await http().post('/api/users').set(auth(adminA)).send({ name: 'Gerente A', email: mail('gerente-a'), password: PASSWORD, roleId: gerente.id, allBranches: true }).expect(201);
      const tokenGerente = await login(mail('gerente-a'));
      const res = await http().put('/api/purchase-policy').set(auth(tokenGerente)).send({ marginType: 'FIXED', minDiscountCents: 100 });
      expect(res.status).toBe(403);
    });

    it('cada alteração gera nova versão e a avaliação preserva a regra vigente na época', async () => {
      await http().put('/api/purchase-policy').set(auth(adminA)).send({ marginType: 'FIXED', minDiscountCents: 500_000 }).expect(200);
      const ev = await http().post('/api/evaluations').set(auth(adminA)).send({
        plate: 'BBB2B22',
        fipe: { fipeValueCents: 16_000_000 },
        askingPriceCents: 15_800_000,
      });
      expect(ev.body.result).toBe('OUTSIDE_POLICY');
      expect(ev.body.maxPurchasePriceCents).toBe(15_500_000);
      expect(ev.body.outcome.asking.remainingToNegotiateCents).toBe(300_000);
      const v1 = ev.body.policyVersion;

      // Nova política: 1% sobre a FIPE (mais branda)
      await http().put('/api/purchase-policy').set(auth(adminA)).send({ marginType: 'PERCENT', minDiscountBps: 100 }).expect(200);
      const history = await http().get('/api/purchase-policy/history').set(auth(adminA));
      expect(history.body[0].version).toBe(v1 + 1);
      expect(history.body.filter((p: any) => p.isCurrent)).toHaveLength(1);

      // A avaliação antiga continua com a regra antiga, mesmo ao renegociar.
      const updated = await http().put(`/api/evaluations/${ev.body.id}`).set(auth(adminA)).send({
        plate: 'BBB2B22',
        fipe: { fipeValueCents: 16_000_000 },
        askingPriceCents: 15_800_000,
        negotiatedPriceCents: 15_300_000,
      });
      expect(updated.body.policyVersion).toBe(v1);
      expect(updated.body.policyMarginType).toBe('FIXED');
      expect(updated.body.result).toBe('WITHIN_POLICY');

      // Uma nova avaliação usa a regra nova: 160.000 × 0,99 = 158.400
      const novo = await http().post('/api/evaluations').set(auth(adminA)).send({ fipe: { fipeValueCents: 16_000_000 }, askingPriceCents: 15_800_000 });
      expect(novo.body.maxPurchasePriceCents).toBe(15_840_000);
      expect(novo.body.result).toBe('WITHIN_POLICY');
    });

    it('políticas não podem ser excluídas nem pelo banco', async () => {
      const p = await prisma.purchasePolicy.findFirstOrThrow({ where: { companyId: companyA } });
      await expect(prisma.purchasePolicy.delete({ where: { id: p.id } })).rejects.toThrow();
    });

    it('avaliação sem FIPE fica aguardando avaliação', async () => {
      const ev = await http().post('/api/evaluations').set(auth(adminA)).send({ askingPriceCents: 1_000_000 });
      expect(ev.body.result).toBe('PENDING');
    });
  });

  describe('conversão de avaliação em estoque', () => {
    let branchA: string;
    beforeAll(async () => {
      const me = await http().get('/api/auth/me').set(auth(adminA));
      branchA = me.body.branches[0].id;
    });

    it('avaliação dentro da política vira veículo sem redigitar dados, uma única vez', async () => {
      const ev = await http().post('/api/evaluations').set(auth(adminA)).send({
        plate: 'CCC3C33',
        vehicle: { brand: 'Jeep', model: 'Compass', yearModel: 2022, color: 'Preto' },
        fipe: { fipeValueCents: 16_000_000, fipeCode: '001234-5', fipeReferenceMonth: 'novembro de 2026' },
        askingPriceCents: 15_000_000,
      });
      expect(ev.body.result).toBe('WITHIN_POLICY');
      const conv = await http().post(`/api/evaluations/${ev.body.id}/convert`).set(auth(adminA)).send({ branchId: branchA });
      expect(conv.status).toBe(201);
      expect(conv.body).toMatchObject({ plate: 'CCC3C33', brand: 'Jeep', model: 'Compass', color: 'Preto', acquisitionCents: 15_000_000, fipeValueCents: 16_000_000, fipeCode: '001234-5' });
      expect((await http().post(`/api/evaluations/${ev.body.id}/convert`).set(auth(adminA)).send({ branchId: branchA })).status).toBe(400);
    });

    it('fora da política exige autorização do ADMIN', async () => {
      const tokenGerente = await login(mail('gerente-a'));
      const ev = await http().post('/api/evaluations').set(auth(tokenGerente)).send({
        vehicle: { brand: 'VW', model: 'Polo' },
        fipe: { fipeValueCents: 10_000_000 },
        askingPriceCents: 9_990_000,
      });
      expect(ev.body.result).toBe('OUTSIDE_POLICY');
      expect((await http().post(`/api/evaluations/${ev.body.id}/convert`).set(auth(tokenGerente)).send({ branchId: branchA })).status).toBe(403);
      const ok = await http().post(`/api/evaluations/${ev.body.id}/convert`).set(auth(adminA)).send({ branchId: branchA });
      expect(ok.status).toBe(201);
      const log = await prisma.auditLog.findFirst({ where: { companyId: companyA, action: 'vehicle.purchased_outside_policy', entityId: ok.body.id } });
      expect(log).not.toBeNull();
    });
  });

  describe('permissões e escalada de privilégio', () => {
    let vendedorToken: string;

    beforeAll(async () => {
      const roles = await http().get('/api/roles').set(auth(adminA));
      const vendedor = roles.body.find((r: any) => r.key === 'vendedor');
      const me = await http().get('/api/auth/me').set(auth(adminA));
      await http().post('/api/users').set(auth(adminA)).send({
        name: 'Vendedor A', email: mail('vendedor-a'), password: PASSWORD, roleId: vendedor.id, branchIds: [me.body.branches[0].id],
      }).expect(201);
      vendedorToken = await login(mail('vendedor-a'));
    });

    it('vendedor não vê custo de aquisição', async () => {
      const list = await http().get('/api/vehicles').set(auth(vendedorToken));
      expect(list.status).toBe(200);
      expect(list.body.items.length).toBeGreaterThan(0);
      expect(list.body.items.every((v: any) => v.acquisitionCents === null)).toBe(true);
    });

    it('vendedor não cadastra usuários nem altera política', async () => {
      expect((await http().get('/api/users').set(auth(vendedorToken))).status).toBe(403);
      expect((await http().put('/api/purchase-policy').set(auth(vendedorToken)).send({ marginType: 'FIXED', minDiscountCents: 0 })).status).toBe(403);
    });

    it('gerente com roles.manage não pode conceder policy.manage', async () => {
      const roles = await http().get('/api/roles').set(auth(adminA));
      const gerente = roles.body.find((r: any) => r.key === 'gerente');
      await http().put(`/api/roles/${gerente.id}`).set(auth(adminA)).send({ name: gerente.name, permissions: [...gerente.permissions, 'roles.manage'] }).expect(200);
      const tokenGerente = await login(mail('gerente-a'));
      const res = await http().post('/api/roles').set(auth(tokenGerente)).send({ name: 'Super Vendedor', permissions: ['policy.manage'] });
      expect(res.status).toBe(403);
    });

    it('não é possível desativar o último Administrador', async () => {
      const users = await http().get('/api/users').set(auth(adminA));
      const me = users.body.find((u: any) => u.email === mail('admin-a'));
      const res = await http().patch(`/api/users/${me.id}`).set(auth(adminA)).send({ isActive: false });
      expect(res.status).toBe(400);
    });

    it('usuário desativado perde o acesso imediatamente', async () => {
      const users = await http().get('/api/users').set(auth(adminA));
      const v = users.body.find((u: any) => u.email === mail('vendedor-a'));
      await http().patch(`/api/users/${v.id}`).set(auth(adminA)).send({ isActive: false }).expect(200);
      expect((await http().get('/api/vehicles').set(auth(vendedorToken))).status).toBe(401);
    });

    it('respeita o limite de usuários do plano', async () => {
      const roles = await http().get('/api/roles').set(auth(adminB));
      const vendedor = roles.body.find((r: any) => r.key === 'vendedor');
      const statuses: number[] = [];
      for (let i = 0; i < 4; i++) {
        const r = await http().post('/api/users').set(auth(adminB)).send({ name: `U${i}`, email: mail(`b-user-${i}`), password: PASSWORD, roleId: vendedor.id, allBranches: true });
        statuses.push(r.status);
      }
      // Plano permite 4 usuários ativos: admin + 3.
      expect(statuses).toEqual([201, 201, 201, 403]);
    });
  });

  describe('assinatura', () => {
    it('empresa suspensa é bloqueada, mas ainda consegue ver a sessão', async () => {
      await http().patch(`/api/platform/companies/${companyB}/status`).set(auth(superToken)).send({ status: 'SUSPENDED' }).expect(200);
      const blocked = await http().get('/api/vehicles').set(auth(adminB));
      expect(blocked.status).toBe(402);
      expect(blocked.body.code).toBe('SUBSCRIPTION_INACTIVE');
      const me = await http().get('/api/auth/me').set(auth(adminB));
      expect(me.status).toBe(200);
      expect(me.body.company.subscription.canOperate).toBe(false);
      await http().patch(`/api/platform/companies/${companyB}/status`).set(auth(superToken)).send({ status: 'ACTIVE' }).expect(200);
      expect((await http().get('/api/vehicles').set(auth(adminB))).status).toBe(200);
    });
  });

  describe('integrações indisponíveis', () => {
    it('consulta de placa não configurada informa e permite seguir manualmente', async () => {
      const res = await http().post('/api/integrations/plate/lookup').set(auth(adminA)).send({ plate: 'ABC1D23' });
      expect(res.status).toBe(503);
      expect(res.body.manualFallback).toBe(true);
      const logged = await prisma.plateLookup.findFirst({ where: { companyId: companyA, plate: 'ABC1D23' } });
      expect(logged?.success).toBe(false);
    });

    it('placa inválida é rejeitada na validação', async () => {
      const res = await http().post('/api/integrations/plate/lookup').set(auth(adminA)).send({ plate: '123' });
      expect(res.status).toBe(400);
    });
  });
});
