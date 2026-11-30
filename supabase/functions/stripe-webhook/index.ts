import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import Stripe from "https://esm.sh/stripe@18.5.0";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { billingPlan, BILLING_ORIGIN, requiresSignedEvent } from "../_shared/billing-policy.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const log = (step: string, details?: any) => {
  console.log(`[STRIPE-WEBHOOK] ${step}${details ? ` - ${JSON.stringify(details)}` : ""}`);
};

const PRODUCT_TIER_MAP: Record<string, string> = {
  prod_U0ze0JqoMCb5Up: "basico",
  prod_U0zg0kxz3sqccL: "avanzado",
  prod_U0zhQ6qsR6xoSz: "personalizado",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY") || "", {
    apiVersion: "2025-08-27.basil",
  });

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false } }
  );

  try {
    const body = await req.text();
    const sig = req.headers.get("stripe-signature");
    const webhookSecret = Deno.env.get("STRIPE_WEBHOOK_SECRET");

    if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (!webhookSecret) return new Response("Payment verification is not configured", { status: 503 });
    if (!requiresSignedEvent(webhookSecret, sig) || !sig) return new Response("Signature required", { status: 400 });
    let event: Stripe.Event;
    try {
      event = await stripe.webhooks.constructEventAsync(body, sig, webhookSecret, undefined, Stripe.createSubtleCryptoProvider());
    } catch {
      return new Response("Invalid payment signature", { status: 400 });
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutCompleted(stripe, supabase, session);
        break;
      }
      case "invoice.paid": {
        const invoice = event.data.object as Stripe.Invoice;
        log("Invoice paid", { customer: invoice.customer, subscription: invoice.subscription });
        // Subscription renewal — ensure status stays active
        if (invoice.subscription) {
          await updateSubscriptionStatus(supabase, invoice.customer as string, "active");
        }
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        log("Payment failed", { customer: invoice.customer });
        await updateSubscriptionStatus(supabase, invoice.customer as string, "past_due");
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        log("Subscription cancelled", { customer: sub.customer });
        await updateSubscriptionStatus(supabase, sub.customer as string, "cancelled");
        break;
      }
      default:
        log("Unhandled event type", { type: event.type });
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    log("Payment processing failed");
    return new Response(JSON.stringify({ error: "Payment processing failed" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});

async function handleCheckoutCompleted(
  stripe: Stripe,
  supabase: any,
  session: Stripe.Checkout.Session
) {
  if (session.payment_status !== "paid" || session.mode !== "subscription") return;
  const email = (session.customer_email || session.customer_details?.email)?.toLowerCase();
  if (!email || typeof session.customer !== "string" || typeof session.subscription !== "string") throw new Error("Missing payment identity");
  const customerId = session.customer;
  const subscriptionId = session.subscription;
  const subscription = await stripe.subscriptions.retrieve(subscriptionId);
  const price = subscription.items.data[0]?.price;
  const plan = billingPlan(price?.id);
  if (!plan || !price || price.unit_amount !== plan.monthly || price.currency !== "eur") throw new Error("Subscription outside approved catalog");
  if (subscription.status !== "active") return;
  const tierName = plan.tier;
  let userId: string | null = null;
  // Paginate to avoid duplicate users once the platform exceeds the first auth page.
  for (let page = 1; ; page++) {
    const {data,error} = await supabase.auth.admin.listUsers({page,perPage:100});
    if(error) throw error;
    const found = data.users.find((u: any) => u.email?.toLowerCase() === email);
    if(found) { userId = found.id; break; }
    if(data.users.length < 100) break;
  }
  if(!userId) {
    // Invite: never silently confirm email or create a password unknown to the customer.
    const {data,error}=await supabase.auth.admin.inviteUserByEmail(email,{redirectTo:`${BILLING_ORIGIN}/auth`});
    if(error || !data.user) throw error || new Error("Account invitation failed");
    userId=data.user.id;
    const {error:profileError}=await supabase.from("profiles").upsert({user_id:userId,display_name:session.customer_details?.name || email.split("@")[0],language:"en"},{onConflict:"user_id"});
    if(profileError) throw profileError;
  }
  const {data:role,error:roleReadError}=await supabase.from("user_roles").select("id").eq("user_id",userId).eq("role","business_owner").maybeSingle();
  if(roleReadError) throw roleReadError;
  if(!role) { const {error}=await supabase.from("user_roles").insert({user_id:userId,role:"business_owner"}); if(error) throw error; }

  // 6. Check if business exists
  const { data: existingBusiness } = await supabase
    .from("businesses")
    .select("id")
    .eq("owner_id", userId)
    .maybeSingle();

  let businessId: string;

  if (existingBusiness) {
    businessId = existingBusiness.id;
    log("Existing business found", { businessId });
  } else {
    // Create business
    const businessName = session.customer_details?.name
      ? `${session.customer_details.name}'s Business`
      : `Business ${email.split("@")[0]}`;

    const { data: newBusiness, error: bizError } = await supabase
      .from("businesses")
      .insert({
        owner_id: userId,
        name: businessName,
        vertical: "servicios_profesionales",
        is_active: true,
      })
      .select("id")
      .single();

    if (bizError) {
      throw bizError;
    }
    businessId = newBusiness.id;

    // Link profile to business
    await supabase
      .from("profiles")
      .update({ business_id: businessId })
      .eq("user_id", userId);

    log("Business created", { businessId });
  }

  // 7. Find membership record
  const { data: membership } = await supabase
    .from("memberships")
    .select("id")
    .eq("tier", tierName)
    .maybeSingle();

  if (!membership) {
    throw new Error("Membership catalog missing");
  }

  // 8. Upsert business_membership
  const { data: existingMembership } = await supabase
    .from("business_memberships")
    .select("id")
    .eq("business_id", businessId)
    .maybeSingle();

  const now = new Date().toISOString();
  const membershipData = {
    business_id: businessId,
    membership_id: membership.id,
    status: "active",
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    start_date: now,
  };

  if (existingMembership) {
    const {error} = await supabase
      .from("business_memberships")
      .update({ ...membershipData, updated_at: now })
      .eq("id", existingMembership.id);
    if(error) throw error;
  } else {
    const {error} = await supabase.from("business_memberships").insert(membershipData);
    if(error) throw error;
  }

  log("Subscription activated", { businessId, tierName, status: "active" });
}

async function updateSubscriptionStatus(
  supabase: any,
  stripeCustomerId: string,
  status: string
) {
  const { data: membership } = await supabase
    .from("business_memberships")
    .select("id")
    .eq("stripe_customer_id", stripeCustomerId)
    .maybeSingle();

  if (membership) {
    const {error} = await supabase
      .from("business_memberships")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", membership.id);
    if(error) throw error;
    log("Subscription status updated", { stripeCustomerId, status });
  }
}
