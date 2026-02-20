import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const adminSupabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
  try {
    const body = await req.text();
    const signature = req.headers.get('x-razorpay-signature');

    if (!signature) {
      return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
    }

    // Verify webhook signature
    const expectedSignature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
      .update(body)
      .digest('hex');

    if (expectedSignature !== signature) {
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const event = JSON.parse(body);
    const { event: eventType, payload } = event;

    console.log(`[Razorpay Webhook] Event: ${eventType}`);

    if (eventType === 'subscription.activated' || eventType === 'subscription.charged') {
      const subscriptionId = payload.subscription?.entity?.id;
      const developerNotes = payload.subscription?.entity?.notes;
      const developerId = developerNotes?.developer_id;

      if (!developerId) {
        console.error('[Webhook] No developer_id in subscription notes');
        return NextResponse.json({ error: 'No developer ID' }, { status: 400 });
      }

      // Upgrade developer to pro
      const { error } = await adminSupabase
        .from('developers')
        .update({
          plan_tier: 'pro',
          razorpay_subscription_id: subscriptionId,
        })
        .eq('id', developerId);

      if (error) {
        console.error('[Webhook] Failed to upgrade developer:', error);
        return NextResponse.json({ error: 'DB update failed' }, { status: 500 });
      }

      console.log(`[Webhook] ✅ Developer ${developerId} upgraded to Pro`);
    }

    if (eventType === 'subscription.cancelled' || eventType === 'subscription.expired') {
      const developerNotes = payload.subscription?.entity?.notes;
      const developerId = developerNotes?.developer_id;

      if (developerId) {
        await adminSupabase
          .from('developers')
          .update({ plan_tier: 'free' })
          .eq('id', developerId);

        console.log(`[Webhook] Developer ${developerId} downgraded to Free`);
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error('[Razorpay Webhook] Error:', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}