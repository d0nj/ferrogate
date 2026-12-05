import { useState } from 'react'

import { api } from '@/api/client'
import { FerroGateLogo } from '@/components/common/FerroGateLogo'
import { ErrorBanner } from '@/components/common/ErrorBanner'
import { Button } from '@/components/ui/kit'
import { Heading } from '@/components/ui/kit'
import { TextInput } from '@/components/ui/kit'

export function ChangePasswordPage() {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit() {
    if (!currentPassword) {
      setError('Enter your current password.')
      return
    }
    if (!newPassword) {
      setError('Enter a new password.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.')
      return
    }
    setError(null)
    setIsSubmitting(true)
    try {
      await api.changeOwnPassword(currentPassword, newPassword)
      window.location.assign('/login?changed=1')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
      setIsSubmitting(false)
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <div className="w-full max-w-[380px] rounded-[2px] border bg-card p-8">
        <div className="mb-8 flex items-center gap-3">
          <FerroGateLogo size={24} />
          <span className="font-display text-xl font-semibold">FerroGate</span>
        </div>
        <div className="mb-6">
          <Heading level={2} className="text-[30px]">
            Change password
          </Heading>
          <p className="mt-2 text-sm text-muted-foreground">
            Set a new password for your account.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          <ErrorBanner message={error} />
          <TextInput
            label="Current password"
            type="password"
            value={currentPassword}
            onChange={setCurrentPassword}
            hasAutoFocus
            onEnter={submit}
            autoComplete="current-password"
          />
          <TextInput
            label="New password"
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            onEnter={submit}
            autoComplete="new-password"
          />
          <TextInput
            label="Confirm new password"
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            onEnter={submit}
            autoComplete="new-password"
          />
          <Button
            label="Change password"
            variant="primary"
            onClick={submit}
            isLoading={isSubmitting}
            className="mt-2 w-full"
          />
        </div>
      </div>
    </main>
  )
}
