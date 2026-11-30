import { describe, it, expect } from 'vitest';
import { billingPlan, requiresSignedEvent, BILLING_ORIGIN } from '../../supabase/functions/_shared/billing-policy';
describe('payment policy', () => {
  it('rejects unsigned payment events', () => {
    expect(requiresSignedEvent(undefined, 'signature')).toBe(false);
    expect(requiresSignedEvent('secret', null)).toBe(false);
    expect(requiresSignedEvent('secret', 'signature')).toBe(true);
  });
  it('rejects prices outside the server catalog', () => {
    expect(billingPlan('price_attacker')).toBeNull();
    expect(billingPlan('price_1T2xfbEGKumAbgWwOFOQCfvN')?.tier).toBe('basico');
  });
  it('charges Basic setup 390 euros and 49 euros monthly', () => {
    expect(billingPlan('price_1T2xfbEGKumAbgWwOFOQCfvN')).toMatchObject({setup:39000, monthly:4900});
  });
  it('charges Professional setup 990 euros and 149 euros monthly', () => {
    expect(billingPlan('price_1T2xgkEGKumAbgWwyX01T662')).toMatchObject({setup:99000, monthly:14900});
  });
  it('keeps payment return URLs on the published app', () => {
    expect(BILLING_ORIGIN).toBe('https://flowbooking.lovable.app');
  });
});
