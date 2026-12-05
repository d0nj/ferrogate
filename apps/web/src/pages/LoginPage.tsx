import { useState } from 'react'

import { Banner } from '@/components/ui/kit'
import { Button } from '@/components/ui/kit'
import { Heading } from '@/components/ui/kit'
import { TextInput } from '@/components/ui/kit'
import { FerroGateLogo } from '@/components/common/FerroGateLogo'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { loginWithCredentials } from '@/api/auth'

export function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [wasChanged] = useState(
    () => new URLSearchParams(window.location.search).get('changed') === '1',
  )

  async function submit() {
    if (!email.trim()) {
      setError('Enter your email address.')
      return
    }
    if (!password) {
      setError('Enter your password.')
      return
    }
    setError(null)
    setIsSubmitting(true)
    try {
      await loginWithCredentials(email.trim(), password)
      const redirect = new URLSearchParams(window.location.search).get('redirect')
      const target =
        redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/'
      window.location.assign(target)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setIsSubmitting(false)
    }
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[1.15fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-[#181510] p-12 text-[#f4f1e8] lg:flex">
        <div className="flex items-center gap-3">
          <FerroGateLogo size={28} />
          <div>
            <div className="font-display text-[22px] leading-none font-semibold">FerroGate</div>
            <div className="mt-1 font-mono text-[9px] uppercase tracking-[0.18em] text-[#a89f8e]">
              Control plane
            </div>
          </div>
        </div>
        <div className="max-w-xl">
          <div className="mb-5 h-px w-16 bg-[#b4431f]" />
          <h1 className="font-display text-[52px] leading-[1.02] font-semibold">
            Operate the gate.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-[#c9c2b2]">
            Every request, provider, key and dollar that crosses this gateway, in one place.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-6 border-t border-[#38332a] pt-5 font-mono text-[9px] uppercase tracking-[0.12em] text-[#8f8778]">
          <span>Routing</span>
          <span>Observability</span>
          <span>Budgets</span>
        </div>
      </section>

      <main className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[360px]">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <FerroGateLogo size={24} />
            <span className="font-display text-xl font-semibold">FerroGate</span>
          </div>
          <div className="mb-8">
            <div className="mb-2 font-mono text-[9px] uppercase tracking-[0.16em] text-muted-foreground">
              Local gateway
            </div>
            <Heading level={2} className="text-[30px]">
              Sign in
            </Heading>
            <p className="mt-2 text-sm text-muted-foreground">
              Use the control-plane account issued when this database was created.
            </p>
          </div>
          <div className="flex flex-col gap-4">
            {wasChanged ? (
              <Banner status="success" title="Password changed. Sign in again." />
            ) : null}
            <ErrorBanner message={error} />
            <TextInput
              label="Email"
              type="email"
              value={email}
              onChange={setEmail}
              placeholder="admin@ferrogate.local"
              hasAutoFocus
              onEnter={submit}
              autoComplete="username"
            />
            <TextInput
              label="Password"
              type="password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              onEnter={submit}
              autoComplete="current-password"
            />
            <Button
              label="Sign in"
              variant="primary"
              onClick={submit}
              isLoading={isSubmitting}
              className="mt-2 w-full"
            />
          </div>
          <p className="mt-6 border-t pt-4 font-mono text-[9px] uppercase leading-relaxed tracking-[0.1em] text-muted-foreground">
            Session cookies are http-only · 12 hour expiry
          </p>
        </div>
      </main>
    </div>
  )
}
