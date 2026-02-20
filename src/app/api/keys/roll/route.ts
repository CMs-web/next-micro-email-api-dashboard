import { createServerClient } from '@/lib/supabase';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import crypto from 'crypto';

function generateApiKey() {
  const randomBytes = crypto.randomBytes(32).toString('hex');
  const rawKey = `sk_live_${randomBytes}`;
  const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');
  const keyPrefix = rawKey.substring(0, 16);
  return { rawKey, keyHash, keyPrefix };
}

export async function POST() {
  try {
    const supabase = await createServerClient();
    const { data: { session } } = await supabase.auth.getSession();

    if (!session) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const userId = session.user.id;

    // Use service role to bypass RLS for bulk operations
    const adminSupabase = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Step 1: Revoke all active keys
    await adminSupabase
      .from('api_keys')
      .update({ is_active: false })
      .eq('developer_id', userId)
      .eq('is_active', true);

    // Step 2: Generate new key
    const { rawKey, keyHash, keyPrefix } = generateApiKey();
    const label = `Key created ${new Date().toLocaleDateString()}`;

    const { error: insertError } = await adminSupabase.from('api_keys').insert({
      developer_id: userId,
      key_hash: keyHash,
      key_prefix: keyPrefix,
      label,
      is_active: true,
    });

    if (insertError) {
      return NextResponse.json({ error: 'Failed to create key' }, { status: 500 });
    }

    // Return the raw key ONCE — never stored, never shown again
    return NextResponse.json({ rawKey, label });
  } catch (err) {
    console.error('[/api/keys/roll]', err);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}