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
const mail = (who: string) => `${who}.${run}@crm.lojist.app`;
const R = (reais: number) => reais * 100;
const inHours = (h: number) => new Date(Date.now() + h * 3_600_000).toISOString();

describe('CRM e funil de vendas (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: () => ReturnType<typeof request>;
  let admin: string;
  let vendA: string;
  let vendAId: string;
  let vendB: string;
  let otherAdmin: string;
  let leadId: string;
  let vehicleId: string;
  let branchId: string;

  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  async function login(email: string) {
    const res = await request(app.getHttpServer()).post('/api/auth/login').send({ email, password: PASSWORD });
    expect(res.status).toBe(200);
    return res.body.accessToken as string;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app, app.get(APP_CONFIG));
    await app.init();
    prisma = app.get(PrismaService);
    http = () => request(app.getHttpServer());

    const plan = await prisma.plan.create({ data: { code: `crm-${run}`, name: 'Plano', priceCents: 1, maxUsers: 10, maxBranches: 3 } });
    await prisma.user.create({ data: { email: mail('super'), name: 'Super', platformRole: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(PASSWORD, 4) } });
    const superToken = await login(mail('super'));
    for (const [name, email] of [['Loja CRM', mail('admin')], ['Outra', mail('outro')]]) {
      await http().post('/api/platform/companies').set(auth(superToken)).send({ name, planId: plan.id, admin: { name: `Admin ${name}`, email, password: PASSWORD } }).expect(201);
    }
    admin = await login(mail('admin'));
    otherAdmin = await login(mail('outro'));
    const me = await http().get('/api/auth/me').set(auth(admin));
    branchId = me.body.branches[0].id;
    const roles = await http().get('/api/roles').set(auth(admin));
    const vend = roles.body.find((r: any) => r.key === 'vendedor');
    const a = await http().post('/api/users').set(auth(admin)).send({ name: 'Vendedor A', email: mail('va'), password: PASSWORD, roleId: vend.id, allBranches: true }).expect(201);
    vendAId = a.body.id;
    await http().post('/api/users').set(auth(admin)).send({ name: 'Vendedor B', email: mail('vb'), password: PASSWORD, roleId: vend.id, allBranches: true }).expect(201);
    vendA = await login(mail('va'));
    vendB = await login(mail('vb'));
    const v = await http().post('/api/vehicles').set(auth(admin)).send({ branchId, brand: 'Hyundai', model: 'Creta', listPriceCents: R(110_000), acquisitionCents: R(95_000) }).expect(201);
    vehicleId = v.body.id;
  });

  afterAll(async () => {
    await app.close();
  });

  it('vendedor cria lead com cadastro rápido do cliente', async () => {
    const res = await http().post('/api/leads').set(auth(vendA)).send({
      customer: { name: 'Paula Interessada', phone: '(11) 97777-6666' },
      source: 'INSTAGRAM',
      vehicleId,
      interest: 'SUV automático',
      budgetCents: R(115_000),
      hasTradeIn: true,
      nextActionAt: inHours(2),
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ stage: 'NEW', source: 'INSTAGRAM', assignedToId: vendAId });
    expect(res.body.customer).toMatchObject({ name: 'Paula Interessada', phone: '11977776666' });
    expect(res.body.nextActionAt).toBeTruthy();
    leadId = res.body.id;
  });

  it('vendedor não atribui lead a outro vendedor', async () => {
    const res = await http().post('/api/leads').set(auth(vendB)).send({ customer: { name: 'X Y' }, assignedToId: vendAId });
    expect(res.status).toBe(403);
  });

  it('cada vendedor vê só os próprios leads; gerente/admin vê todos', async () => {
    const b = await http().get('/api/leads').set(auth(vendB));
    expect(b.body.leads.find((l: any) => l.id === leadId)).toBeUndefined();
    expect((await http().get(`/api/leads/${leadId}`).set(auth(vendB))).status).toBe(404);
    const adm = await http().get('/api/leads').set(auth(admin));
    expect(adm.body.leads.find((l: any) => l.id === leadId)).toBeTruthy();
  });

  it('ligação registrada move lead novo para "Em atendimento"', async () => {
    await http().post(`/api/leads/${leadId}/interactions`).set(auth(vendA)).send({ type: 'CALL', content: 'Cliente quer ver o Creta no sábado' }).expect(201);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(vendA));
    expect(l.body.stage).toBe('IN_SERVICE');
    expect(l.body.lastInteractionAt).toBeTruthy();
    expect(l.body.interactions.some((i: any) => i.type === 'STAGE_CHANGE')).toBe(true);
  });

  it('agendar visita move para "Visita agendada" e aparece na agenda', async () => {
    const when = inHours(1);
    const v = await http().post(`/api/leads/${leadId}/interactions`).set(auth(vendA)).send({ type: 'VISIT', scheduledAt: when });
    expect(v.status).toBe(201);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(vendA));
    expect(l.body.stage).toBe('VISIT_SCHEDULED');
    expect(new Date(l.body.nextActionAt).toISOString()).toBe(new Date(when).toISOString()); // visita é antes do retorno de 2h
    const agenda = await http().get('/api/leads/agenda').set(auth(vendA));
    expect(agenda.body.map((i: any) => i.id)).toContain(v.body.id);

    // Concluir a visita recalcula a próxima ação (retorno de 2h)
    await http().patch(`/api/leads/${leadId}/interactions/${v.body.id}`).set(auth(vendA)).send({ done: true }).expect(200);
    const after = await http().get(`/api/leads/${leadId}`).set(auth(vendA));
    expect(new Date(after.body.nextActionAt).getTime()).toBeGreaterThan(new Date(when).getTime());
  });

  it('perder lead exige motivo; venda concluída não pode ser marcada manualmente', async () => {
    expect((await http().post(`/api/leads/${leadId}/stage`).set(auth(vendA)).send({ stage: 'LOST' })).status).toBe(400);
    expect((await http().post(`/api/leads/${leadId}/stage`).set(auth(vendA)).send({ stage: 'WON' })).status).toBe(400);
  });

  it('proposta criada a partir do lead leva o cliente e move para "Proposta"', async () => {
    const sale = await http().post('/api/sales').set(auth(vendA)).send({ vehicleId, leadId, priceCents: R(108_000), payments: [{ method: 'PIX', amountCents: R(108_000) }] });
    expect(sale.status).toBe(201);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(vendA));
    expect(l.body.stage).toBe('PROPOSAL');
    expect(l.body.sales).toHaveLength(1);
    const s = await prisma.sale.findUniqueOrThrow({ where: { id: sale.body.id } });
    expect(s.customerId).toBe(l.body.customer.id);
  });

  it('venda concluída marca o lead como ganho e conta na conversão', async () => {
    const s = await prisma.sale.findFirstOrThrow({ where: { leadId } });
    await http().post(`/api/sales/${s.id}/complete`).set(auth(admin)).expect(200);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(admin));
    expect(l.body.stage).toBe('WON');
    expect(l.body.nextActionAt).toBeNull();
    // Lead perdido para compor a taxa de conversão
    const lost = await http().post('/api/leads').set(auth(vendA)).send({ customer: { name: 'Sem Retorno' }, source: 'WHATSAPP' });
    await http().post(`/api/leads/${lost.body.id}/stage`).set(auth(vendA)).send({ stage: 'LOST', lostReason: 'Sem retorno do cliente' }).expect(201);
    const m = await http().get('/api/leads/metrics').set(auth(admin));
    expect(m.body).toMatchObject({ wonThisMonth: 1, lostThisMonth: 1, conversionBps: 5000 });
    expect(m.body.createdThisMonth).toBeGreaterThanOrEqual(2);
    const d = await http().get('/api/dashboard/summary').set(auth(admin));
    expect(d.body.crm.conversionBps).toBe(5000);
  });

  it('lead ganho não muda de etapa manualmente; cancelar a venda devolve para negociação', async () => {
    expect((await http().post(`/api/leads/${leadId}/stage`).set(auth(admin)).send({ stage: 'NEGOTIATION' })).status).toBe(400);
    const s = await prisma.sale.findFirstOrThrow({ where: { leadId } });
    await http().post(`/api/sales/${s.id}/cancel`).set(auth(admin)).send({ reason: 'Cliente desistiu' }).expect(200);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(admin));
    expect(l.body.stage).toBe('NEGOTIATION');
  });

  it('gerente redistribui lead e o histórico registra', async () => {
    const users = await http().get('/api/users').set(auth(admin));
    const b = users.body.find((u: any) => u.email === mail('vb'));
    await http().patch(`/api/leads/${leadId}`).set(auth(admin)).send({ assignedToId: b.id }).expect(200);
    const l = await http().get(`/api/leads/${leadId}`).set(auth(vendB));
    expect(l.status).toBe(200);
    expect(l.body.interactions[0].content).toContain('transferido');
    expect((await http().patch(`/api/leads/${leadId}`).set(auth(vendB)).send({ assignedToId: vendAId })).status).toBe(403);
  });

  it('outra empresa não acessa os leads', async () => {
    expect((await http().get(`/api/leads/${leadId}`).set(auth(otherAdmin))).status).toBe(404);
    expect((await http().get('/api/leads').set(auth(otherAdmin))).body.leads).toHaveLength(0);
  });
});
