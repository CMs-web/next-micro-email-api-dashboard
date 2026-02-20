import { createServerClient } from '@/lib/supabase';
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';

const razorpay = new Razorpay({
  key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST() {
  try {
    const supabase = await createServerClient();
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: developer } = await supabase
      .from('developers')
      .select('email, full_name, plan_tier, razorpay_subscription_id')
      .eq('id', session.user.id)
      .single();

    if (developer?.plan_tier === 'pro') {
      return NextResponse.json({ error: 'Already on Pro plan' }, { status: 400 });
    }

    // Create a Razorpay subscription
    const subscription = await razorpay.subscriptions.create({
      plan_id: process.env.RAZORPAY_PRO_PLAN_ID!,
      customer_notify: 1,
      quantity: 1,
      total_count: 120, // 10 years max
      notes: {
        developer_id: session.user.id,
        email: developer?.email || session.user.email,
      },
    });

    // Save subscription ID to developer record
    await supabase
      .from('developers')
      .update({ razorpay_subscription_id: subscription.id })
      .eq('id', session.user.id);

    return NextResponse.json({
      subscriptionId: subscription.id,
      key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      name: developer?.full_name || '',
      email: developer?.email || session.user.email,
    });
  } catch (err) {
    console.error('[/api/billing/subscribe]', err);
    return NextResponse.json({ error: 'Failed to create subscription' }, { status: 500 });
  }
}