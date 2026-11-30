export const BILLING_PLANS = {
  price_1T2xfbEGKumAbgWwOFOQCfvN: { tier: 'basico', monthly: 4900, setup: 39000, setupPrice: 'price_1UhYRfEGKumAbgWwCDJzvVqF' },
  price_1T2xgkEGKumAbgWwyX01T662: { tier: 'avanzado', monthly: 14900, setup: 99000, setupPrice: 'price_1UhYRzEGKumAbgWwVpyGrAjX' },
} as const;
export function billingPlan(price: unknown) {
  return typeof price === 'string' && Object.prototype.hasOwnProperty.call(BILLING_PLANS, price)
    ? BILLING_PLANS[price as keyof typeof BILLING_PLANS] : null;
}
export function requiresSignedEvent(secret: string | undefined, signature: string | null): boolean {
  return Boolean(secret?.trim() && signature?.trim());
}
export const BILLING_ORIGIN = 'https://flowbooking.lovable.app';
