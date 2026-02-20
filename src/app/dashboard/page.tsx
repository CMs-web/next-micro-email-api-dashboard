import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import DashboardClient from '@/components/DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  // Fetch developer profile
  const { data: developer } = await supabase
    .from('developers')
    .select('*')
    .eq('id', user.id)
    .single()

  // Fetch active API key prefix (we never show the full key)
  const { data: apiKey } = await supabase
    .from('api_keys')
    .select('id, key_prefix, created_at, last_used_at')
    .eq('developer_id', user.id)
    .eq('is_active', true)
    .single()

  // Fetch monthly usage
  const { data: usageCount } = await supabase
    .rpc('get_monthly_usage', { p_developer_id: user.id })

  // Fetch recent 20 logs
  const { data: logs } = await supabase
    .from('usage_logs')
    .select('id, recipient_email, email_type, status, created_at, sent_at, error_message')
    .eq('developer_id', user.id)
    .order('created_at', { ascending: false })
    .limit(20)

  return (
    <DashboardClient
      developer={developer}
      apiKey={apiKey}
      usageCount={usageCount || 0}
      logs={logs || []}
      userId={user.id}
    />
  )
}