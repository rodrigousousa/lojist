import { subscriptionState } from './subscription';

describe('subscriptionState', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  it('trial vigente pode operar', () => {
    expect(subscriptionState({ status: 'TRIAL', trialEndsAt: new Date('2026-06-20') }, now).canOperate).toBe(true);
  });
  it('trial vencido bloqueia', () => {
    const s = subscriptionState({ status: 'TRIAL', trialEndsAt: new Date('2026-06-01') }, now);
    expect(s.canOperate).toBe(false);
    expect(s.trialExpired).toBe(true);
  });
  it('suspensa e cancelada bloqueiam', () => {
    expect(subscriptionState({ status: 'SUSPENDED', trialEndsAt: null }, now).canOperate).toBe(false);
    expect(subscriptionState({ status: 'CANCELED', trialEndsAt: null }, now).canOperate).toBe(false);
  });
  it('pagamento pendente opera com aviso', () => {
    const s = subscriptionState({ status: 'PAST_DUE', trialEndsAt: null }, now);
    expect(s.canOperate).toBe(true);
    expect(s.message).toBeTruthy();
  });
});
