'use client'
import { useState } from 'react'

declare global {
  interface Window { Razorpay: any }
}

type Props = { developer: any }

export default function BillingClient({ developer }: Props) {
  const [loading, setLoading] = useState(false)
  const isPro = developer?.plan_tier === 'pro'

  async function handleUpgrade() {
    setLoading(true)
    try {
      // Create Razorpay order from our API
      const res = await fetch('/api/billing/create-order', { method: 'POST' })
      const { order_id, amount, currency, key_id } = await res.json()

      const options = {
        key: key_id,
        amount,
        currency,
        name: 'EmailAPI',
        description: 'Pro Plan — ₹799/month',
        order_id,
        handler: async function (response: any) {
          // Verify payment on backend
          const verifyRes = await fetch('/api/billing/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            })
          })
          const verifyJson = await verifyRes.json()
          if (verifyJson.success) {
            alert('🎉 Upgraded to Pro! Reloading...')
            window.location.href = '/dashboard'
          } else {
            alert('Payment verification failed. Contact support.')
          }
        },
        prefill: { email: developer?.email },
        theme: { color: '#18181b' }
      }

      // Load Razorpay script if not already loaded
      if (!window.Razorpay) {
        await new Promise<void>((resolve) => {
          const script = document.createElement('script')
          script.src = 'https://checkout.razorpay.com/v1/checkout.js'
          script.onload = () => resolve()
          document.body.appendChild(script)
        })
      }

      const rzp = new window.Razorpay(options)
      rzp.open()
    } catch (err) {
      console.error(err)
      alert('Failed to initiate payment. Try again.')
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-zinc-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl border border-zinc-200 p-8 max-w-md w-full">
        <h1 className="text-2xl font-bold text-zinc-900 mb-2">Upgrade to Pro</h1>
        <p className="text-zinc-500 mb-8">Scale your email sending with higher limits.</p>

        <div className="space-y-4 mb-8">
          {[
            { label: 'Monthly emails', free: '100', pro: '10,000' },
            { label: 'Email templates', free: '✓', pro: '✓' },
            { label: 'Priority queue', free: '—', pro: '✓' },
            { label: 'Support', free: 'Community', pro: 'Email' }
          ].map(row => (
            <div key={row.label} className="flex justify-between text-sm">
              <span className="text-zinc-600">{row.label}</span>
              <div className="flex gap-8">
                <span className="text-zinc-400 w-16 text-right">{row.free}</span>
                <span className="text-zinc-900 font-medium w-16 text-right">{row.pro}</span>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-between text-xs text-zinc-400 mb-4">
          <span></span>
          <div className="flex gap-8">
            <span className="w-16 text-right font-medium">Free</span>
            <span className="w-16 text-right font-medium text-violet-600">Pro</span>
          </div>
        </div>

        {isPro ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-center">
            <p className="text-green-700 font-medium">You are on the Pro plan ✓</p>
          </div>
        ) : (
          <button
            onClick={handleUpgrade}
            disabled={loading}
            className="w-full bg-zinc-900 text-white rounded-lg py-3 font-semibold hover:bg-zinc-700 disabled:opacity-50 transition-colors"
          >
            {loading ? 'Loading...' : 'Upgrade for ₹799/month'}
          </button>
        )}

        <a href="/dashboard" className="block text-center mt-4 text-sm text-zinc-400 hover:text-zinc-600">
          ← Back to dashboard
        </a>
      </div>
    </div>
  )
}









