import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { billingPlan, BILLING_ORIGIN } from '../_shared/billing-policy.ts';
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version', 'Content-Type': 'application/json' };
const json = (body: unknown, status=200) => new Response(JSON.stringify(body), {status,headers});
serve(async req => {
  if(req.method==='OPTIONS') return new Response(null,{headers});
  if(req.method!=='POST') return json({error:'Method not allowed'},405);
  try {
    const {priceId} = await req.json();
    const plan = billingPlan(priceId);
    if(!plan) return json({error:'This plan requires a quote or is not available for checkout.'},400);
    const key = Deno.env.get('STRIPE_SECRET_KEY');
    if(!key) return json({error:'Payments are not configured.'},503);
    const stripe = new Stripe(key,{apiVersion:'2025-08-27.basil'});
    // Optional session: the public funnel deliberately collects payment before signup.
    const auth = req.headers.get('Authorization');
    let user: {id:string;email?:string} | null = null;
    if(auth) {
      const client=createClient(Deno.env.get('SUPABASE_URL')??'',Deno.env.get('SUPABASE_ANON_KEY')??'');
      const {data}=await client.auth.getUser(auth.replace('Bearer ',''));
      user=data.user;
    }
    // Verify the catalog configuration before collecting money; never accept price_data.
    const [monthly,setup]=await Promise.all([stripe.prices.retrieve(priceId),stripe.prices.retrieve(plan.setupPrice)]);
    if(!monthly.active || !setup.active || monthly.unit_amount!==plan.monthly || setup.unit_amount!==plan.setup || monthly.currency!=='eur' || setup.currency!=='eur' || monthly.recurring?.interval!=='month' || monthly.livemode!==setup.livemode) {
      return json({error:'The payment catalog needs verification.'},503);
    }
    const session=await stripe.checkout.sessions.create({
      customer_email:user?.email,
      client_reference_id:user?.id,
      metadata:{tier:plan.tier,...(user ? {user_id:user.id}: {})},
      subscription_data:{metadata:{tier:plan.tier,...(user ? {user_id:user.id}: {})}},
      line_items:[{price:priceId,quantity:1},{price:plan.setupPrice,quantity:1}],
      mode:'subscription',
      success_url:`${BILLING_ORIGIN}/auth?checkout=success`,
      cancel_url:`${BILLING_ORIGIN}/#pricing`,
    });
    return json({url:session.url,test_mode:!monthly.livemode});
  } catch(e) {
    console.error('Checkout failed', e instanceof Error ? e.name : 'Error');
    return json({error:'Checkout could not be opened. Please try again.'},502);
  }
});
