'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

const LIMITS = { free: 100, pro: 10000 }

type Log = {
  id: string
  recipient_email: string
  email_type: string
  status: string
  created_at: string
  sent_at: string | null
  error_message: string | null
}

type Props = {
  developer: any
  apiKey: any
  usageCount: number
  logs: Log[]
  userId: string
}

export default function DashboardClient({ developer, apiKey, usageCount, logs, userId }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [newKey, setNewKey] = useState<string | null>(null)
  const [rolling, setRolling] = useState(false)
  const [copied, setCopied] = useState(false)

  const limit = LIMITS[developer?.plan_tier as 'free' | 'pro'] || 100
  const usagePercent = Math.min((usageCount / limit) * 100, 100)

  async function handleRollKey() {
    if (!confirm('This will revoke your current key immediately. All active integrations will break. Continue?')) return
    setRolling(true)
    const { data: { session } } = await supabase.auth.getSession()
    const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/internal/keys/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${session?.access_token}` }
    })
    const json = await res.json()
    if (json.key) {
      setNewKey(json.key)
      router.refresh()
    } else {
      alert('Failed to generate key: ' + (json.error || 'Unknown error'))
    }
    setRolling(false)
  }

  async function copyKey() {
    if (!newKey) return
    await navigator.clipboard.writeText(newKey)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/')
  }

  const statusColors: Record<string, string> = {
    sent: 'bg-green-100 text-green-700',
    queued: 'bg-blue-100 text-blue-700',
    failed: 'bg-red-100 text-red-700',
    dead: 'bg-zinc-100 text-zinc-600'
  }

  return (
    <div className="min-h-screen bg-zinc-50">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 px-6 py-4 flex items-center justify-between">
        <div className="font-bold text-zinc-900 text-lg">EmailAPI</div>
        <div className="flex items-center gap-4">
          <span className="text-sm text-zinc-500">{developer?.email}</span>
          <span className={`text-xs font-medium px-2 py-1 rounded-full ${developer?.plan_tier === 'pro' ? 'bg-violet-100 text-violet-700' : 'bg-zinc-100 text-zinc-600'}`}>
            {developer?.plan_tier?.toUpperCase()}
          </span>
          <button onClick={handleSignOut} className="text-sm text-zinc-500 hover:text-zinc-900">Sign out</button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10 space-y-8">

        {/* Usage Card */}
        <div className="bg-white rounded-xl border border-zinc-200 p-6">
          <h2 className="text-sm font-medium text-zinc-500 mb-1">Emails Sent This Month</h2>
          <div className="flex items-end gap-2 mb-3">
            <span className="text-3xl font-bold text-zinc-900">{usageCount.toLocaleString()}</span>
            <span className="text-zinc-400 text-lg mb-0.5">/ {limit.toLocaleString()}</span>
          </div>
          <div className="w-full bg-zinc-100 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${usagePercent > 90 ? 'bg-red-500' : usagePercent > 70 ? 'bg-yellow-500' : 'bg-green-500'}`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          <p className="text-xs text-zinc-400 mt-2">{Math.round(usagePercent)}% used · Resets on the 1st of each month</p>
          {developer?.plan_tier === 'free' && (
            <a href="/billing" className="inline-block mt-4 text-sm font-medium text-violet-600 hover:underline">
              Upgrade to Pro for 10,000 emails/month →
            </a>
          )}
        </div>

        {/* API Key Card */}
        <div className="bg-white rounded-xl border border-zinc-200 p-6">
          <h2 className="text-sm font-medium text-zinc-500 mb-4">API Key</h2>

          {newKey ? (
            <div className="space-y-3">
              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                <p className="text-amber-800 text-sm font-medium mb-2">⚠️ Copy this key now — it will never be shown again.</p>
                <div className="flex items-center gap-2">
                  <code className="flex-1 bg-white border border-amber-200 rounded px-3 py-2 text-sm font-mono break-all">{newKey}</code>
                  <button onClick={copyKey} className="text-sm bg-amber-600 text-white px-3 py-2 rounded hover:bg-amber-700 whitespace-nowrap">
                    {copied ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </div>
            </div>
          ) : apiKey ? (
            <div className="flex items-center gap-3">
              <code className="flex-1 bg-zinc-50 border border-zinc-200 rounded px-3 py-2 text-sm font-mono text-zinc-500">
                {apiKey.key_prefix}••••••••••••••••••••••••••••••••••••••••••••••
              </code>
              <button
                onClick={handleRollKey}
                disabled={rolling}
                className="text-sm bg-zinc-900 text-white px-4 py-2 rounded-lg hover:bg-zinc-700 disabled:opacity-50 whitespace-nowrap"
              >
                {rolling ? 'Rolling...' : 'Roll Key'}
              </button>
            </div>
          ) : (
            <div>
              <p className="text-zinc-500 text-sm mb-3">No API key yet.</p>
              <button
                onClick={handleRollKey}
                disabled={rolling}
                className="text-sm bg-zinc-900 text-white px-4 py-2 rounded-lg hover:bg-zinc-700 disabled:opacity-50"
              >
                {rolling ? 'Generating...' : 'Generate Key'}
              </button>
            </div>
          )}
          {apiKey && (
            <p className="text-xs text-zinc-400 mt-2">
              Last used: {apiKey.last_used_at ? new Date(apiKey.last_used_at).toLocaleString() : 'Never'}
            </p>
          )}
        </div>

        {/* Logs */}
        <div className="bg-white rounded-xl border border-zinc-200 p-6">
          <h2 className="text-sm font-medium text-zinc-500 mb-4">Recent Emails</h2>
          {logs.length === 0 ? (
            <p className="text-zinc-400 text-sm">No emails sent yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-zinc-400 border-b border-zinc-100">
                    <th className="pb-3 font-medium">Recipient</th>
                    <th className="pb-3 font-medium">Type</th>
                    <th className="pb-3 font-medium">Status</th>
                    <th className="pb-3 font-medium">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-50">
                  {logs.map(log => (
                    <tr key={log.id} title={log.error_message || ''}>
                      <td className="py-3 text-zinc-700 font-mono text-xs">{log.recipient_email}</td>
                      <td className="py-3 text-zinc-500">{log.email_type}</td>
                      <td className="py-3">
                        <span className={`text-xs px-2 py-1 rounded-full font-medium ${statusColors[log.status] || 'bg-zinc-100 text-zinc-600'}`}>
                          {log.status}
                        </span>
                      </td>
                      <td className="py-3 text-zinc-400 text-xs">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Start */}
        <div className="bg-zinc-900 rounded-xl p-6 text-white">
          <h2 className="font-semibold mb-3">Quick Start</h2>
          <pre className="text-xs text-zinc-300 overflow-x-auto">{`curl -X POST ${process.env.NEXT_PUBLIC_API_URL}/v1/send \\
  -H "Authorization: Bearer sk_live_your_key" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: unique-request-id" \\
  -d '{
    "to": "user@example.com",
    "type": "otp",
    "token": "123456"
  }'`}</pre>
        </div>

      </main>
    </div>
  )
}