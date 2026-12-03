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
const mail = (who: string) => `${who}.${run}@sales.lojist.app`;
const R = (reais: number) => reais * 100;
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);

describe('Compra, venda, financeiro e comissão (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let http: () => ReturnType<typeof request>;
  let admin: string;
  let vendedor: string;
  let vendedorId: string;
  let otherAdmin: string;
  let branchId: string;
  let vehicleId: string;
  let customerId: string;
  let tradeInEvaluationId: string;
  let saleId: string;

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

    const plan = await prisma.plan.create({ data: { code: `vendas-${run}`, name: 'Plano', priceCents: 1, maxUsers: 10, maxBranches: 3 } });
    await prisma.user.create({ data: { email: mail('super'), name: 'Super', platformRole: 'SUPER_ADMIN', passwordHash: await bcrypt.hash(PASSWORD, 4) } });
    const superToken = await login(mail('super'));
    for (const [name, email] of [['Loja Vendas', mail('admin')], ['Outra Loja', mail('outro')]]) {
      await http().post('/api/platform/companies').set(auth(superToken)).send({ name, planId: plan.id, admin: { name: `Admin ${name}`, email, password: PASSWORD } }).expect(201);
    }
    admin = await login(mail('admin'));
    otherAdmin = await login(mail('outro'));
    const me = await http().get('/api/auth/me').set(auth(admin));
    branchId = me.body.branches[0].id;

    const roles = await http().get('/api/roles').set(auth(admin));
    const vendRole = roles.body.find((r: any) => r.key === 'vendedor');
    const v = await http().post('/api/users').set(auth(admin)).send({ name: 'Vendedor', email: mail('vend'), password: PASSWORD, roleId: vendRole.id, allBranches: true }).expect(201);
    vendedorId = v.body.id;
    vendedor = await login(mail('vend'));

    await http().put('/api/purchase-policy').set(auth(admin)).send({ marginType: 'FIXED', minDiscountCents: R(5_000) }).expect(200);
    await http().put('/api/commissions/rules').set(auth(admin)).send({ type: 'PERCENT_PROFIT', valueBps: 1000 }).expect(200);
  });

  afterAll(async () => {
    await app.close();
  });

  it('compra: avaliação aprovada vira estoque e gera conta a pagar parcelada ao vendedor', async () => {
    const ev = await http().post('/api/evaluations').set(auth(admin)).send({
      plate: 'VND1A23',
      vehicle: { brand: 'Toyota', model: 'Corolla', yearModel: 2022 },
      fipe: { fipeValueCents: R(160_000) },
      askingPriceCents: R(150_000),
      seller: { name: 'João Vendedor Particular', phone: '11999990000' },
    });
    expect(ev.body.result).toBe('WITHIN_POLICY');
    const conv = await http().post(`/api/evaluations/${ev.body.id}/convert`).set(auth(admin)).send({
      branchId, listPriceCents: R(175_000), status: 'AVAILABLE', payable: { dueDate: inDays(5), installments: 2 },
    });
    expect(conv.status).toBe(201);
    vehicleId = conv.body.id;
    const entries = await http().get(`/api/finance/entries?vehicleId=${vehicleId}`).set(auth(admin));
    expect(entries.body.items).toHaveLength(2);
    expect(entries.body.items.every((e: any) => e.type === 'PAYABLE' && e.counterparty === 'João Vendedor Particular')).toBe(true);
    expect(entries.body.items.reduce((a: number, e: any) => a + e.amountCents, 0)).toBe(R(150_000));
  });

  it('despesa do veículo entra no custo total', async () => {
    await http().post(`/api/vehicles/${vehicleId}/expenses`).set(auth(admin)).send({ description: 'Polimento e higienização', amountCents: R(3_000), dueDate: inDays(0) }).expect(201);
    const v = await http().get(`/api/vehicles/${vehicleId}`).set(auth(admin));
    expect(v.body.costs).toMatchObject({ expensesCents: R(3_000), totalCostCents: R(153_000), expectedMarginCents: R(22_000) });
    const vv = await http().get(`/api/vehicles/${vehicleId}`).set(auth(vendedor));
    expect(vv.body.costs).toBeNull();
  });

  it('vendedor registra proposta com troca, financiamento e PIX', async () => {
    const c = await http().post('/api/customers').set(auth(vendedor)).send({ name: 'Maria Compradora', phone: '(11) 98888-7777', document: '123.456.789-00' });
    expect(c.status).toBe(201);
    expect(c.body.document).toBe('12345678900');
    customerId = c.body.id;

    const tradeIn = await http().post('/api/evaluations').set(auth(admin)).send({
      plate: 'TRC2B34', vehicle: { brand: 'Fiat', model: 'Argo', yearModel: 2020 }, fipe: { fipeValueCents: R(50_000) }, askingPriceCents: R(40_000),
    });
    tradeInEvaluationId = tradeIn.body.id;

    const sale = await http().post('/api/sales').set(auth(admin)).send({
      vehicleId, customerId, sellerId: vendedorId, priceCents: R(170_000),
      payments: [
        { method: 'TRADE_IN', amountCents: R(40_000), tradeInEvaluationId },
        { method: 'FINANCING', amountCents: R(100_000), institution: 'Banco Exemplo', dueDate: inDays(30) },
        { method: 'PIX', amountCents: R(30_000), received: true },
      ],
    });
    expect(sale.status).toBe(201);
    expect(sale.body.number).toBe(1);
    saleId = sale.body.id;
  });

  it('não conclui com pagamentos diferentes do preço', async () => {
    const other = await http().post('/api/sales').set(auth(admin)).send({ vehicleId, customerId, priceCents: R(171_000), payments: [{ method: 'PIX', amountCents: R(1_000) }] });
    const res = await http().post(`/api/sales/${other.body.id}/complete`).set(auth(admin));
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('precisa ser igual ao preço');
  });

  it('vendedor não conclui venda; vê apenas as próprias', async () => {
    expect((await http().post(`/api/sales/${saleId}/complete`).set(auth(vendedor))).status).toBe(403);
    const list = await http().get('/api/sales').set(auth(vendedor));
    expect(list.body.items.map((s: any) => s.id)).toEqual([saleId]);
  });

  it('conclusão: vendido, troca no estoque, recebíveis, lucro e comissão', async () => {
    const res = await http().post(`/api/sales/${saleId}/complete`).set(auth(admin));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'COMPLETED', acquisitionCents: R(150_000), expensesCents: R(3_000), grossProfitCents: R(17_000) });

    const sold = await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } });
    expect(sold.status).toBe('SOLD');

    const detail = await http().get(`/api/sales/${saleId}`).set(auth(admin));
    const tradeInVehicle = detail.body.payments.find((p: any) => p.method === 'TRADE_IN').tradeInVehicle;
    const tv = await prisma.vehicle.findUniqueOrThrow({ where: { id: tradeInVehicle.id } });
    expect(tv).toMatchObject({ status: 'PREPARING', acquisitionCents: R(40_000), plate: 'TRC2B34' });

    const rec = detail.body.financialEntries.filter((e: any) => e.type === 'RECEIVABLE');
    expect(rec).toHaveLength(2);
    expect(rec.find((e: any) => e.amountCents === R(30_000)).status).toBe('PAID');
    expect(rec.find((e: any) => e.amountCents === R(100_000)).status).toBe('OPEN');
    // Troca não gera conta a pagar
    expect(await prisma.financialEntry.count({ where: { vehicleId: tv.id } })).toBe(0);

    // 10% de 17.000 de lucro
    expect(detail.body.commissions).toEqual([expect.objectContaining({ userId: vendedorId, amountCents: R(1_700), status: 'PENDING' })]);

    // Outra proposta do mesmo veículo foi encerrada
    expect(await prisma.sale.count({ where: { vehicleId, status: 'PROPOSAL' } })).toBe(0);
  });

  it('vendedor vê a própria comissão, mas não o lucro', async () => {
    const list = await http().get('/api/commissions').set(auth(vendedor));
    expect(list.body.items).toHaveLength(1);
    expect(list.body.totals.pendingCents).toBe(R(1_700));
    const s = await http().get(`/api/sales/${saleId}`).set(auth(vendedor));
    expect(s.body.grossProfitCents).toBeNull();
    expect(s.body.financialEntries).toEqual([]);
  });

  it('pagar a conta da comissão marca a comissão como paga', async () => {
    const c = await prisma.commission.findFirstOrThrow({ where: { saleId } });
    await http().post(`/api/finance/entries/${c.financialEntryId}/pay`).set(auth(admin)).send({ paymentMethod: 'PIX' }).expect(200);
    expect((await prisma.commission.findUniqueOrThrow({ where: { id: c.id } })).status).toBe('PAID');
  });

  it('fluxo de caixa mostra o recebido no mês', async () => {
    const res = await http().get('/api/finance/cash-flow?months=3').set(auth(admin));
    const current = res.body.months.find((m: any) => m.month === res.body.currentMonth);
    expect(current.receivedCents).toBeGreaterThanOrEqual(R(30_000));
    expect(current.paidCents).toBeGreaterThanOrEqual(R(1_700));
  });

  it('painel mostra venda do mês, lucro e ranking', async () => {
    const d = await http().get('/api/dashboard/summary').set(auth(admin));
    expect(d.body.sales.thisMonth).toMatchObject({ count: 1, revenueCents: R(170_000), grossProfitCents: R(17_000) });
    expect(d.body.sales.ranking[0]).toMatchObject({ sellerName: 'Vendedor', count: 1 });
    expect(d.body.finance.receivableOpen.amountCents).toBeGreaterThanOrEqual(R(100_000));
  });

  it('outra empresa não vê venda nem lançamentos', async () => {
    expect((await http().get(`/api/sales/${saleId}`).set(auth(otherAdmin))).status).toBe(404);
    const entries = await http().get('/api/finance/entries').set(auth(otherAdmin));
    expect(entries.body.total).toBe(0);
  });

  it('vendedor não acessa o financeiro', async () => {
    expect((await http().get('/api/finance/entries').set(auth(vendedor))).status).toBe(403);
  });

  it('lançamento manual parcelado soma o total', async () => {
    const cats = await http().get('/api/finance/categories').set(auth(admin));
    const rent = cats.body.find((c: any) => c.key === 'rent');
    const res = await http().post('/api/finance/entries').set(auth(admin)).send({ type: 'PAYABLE', categoryId: rent.id, description: 'Aluguel', amountCents: 100_000, dueDate: inDays(10), installments: 3 });
    expect(res.status).toBe(201);
    expect(res.body.map((e: any) => e.amountCents)).toEqual([33_334, 33_333, 33_333]);
    const wrongType = await http().post('/api/finance/entries').set(auth(admin)).send({ type: 'RECEIVABLE', categoryId: rent.id, description: 'X', amountCents: 1, dueDate: inDays(1) });
    expect(wrongType.status).toBe(400);
  });

  it('cancelamento da venda devolve o veículo e cancela o que está em aberto', async () => {
    const res = await http().post(`/api/sales/${saleId}/cancel`).set(auth(admin)).send({ reason: 'Financiamento não aprovado' });
    expect(res.status).toBe(200);
    expect(res.body.paidEntries).toBe(2); // PIX recebido e comissão paga: estorno manual
    expect((await prisma.vehicle.findUniqueOrThrow({ where: { id: vehicleId } })).status).toBe('AVAILABLE');
    const financing = await prisma.financialEntry.findFirstOrThrow({ where: { saleId, amountCents: R(100_000) } });
    expect(financing.status).toBe('CANCELED');
    const tradeIn = await prisma.salePayment.findFirstOrThrow({ where: { saleId, method: 'TRADE_IN' } });
    expect((await prisma.vehicle.findUniqueOrThrow({ where: { id: tradeIn.tradeInVehicleId! } })).status).toBe('WRITTEN_OFF');
  });
});
