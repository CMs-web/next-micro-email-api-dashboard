import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import BillingClient from '@/components/Billingclient'

export default async function BillingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/')

  const { data: developer } = await supabase
    .from('developers')
    .select('*')
    .eq('id', user.id)
    .single()

  return <BillingClient developer={developer} />
}