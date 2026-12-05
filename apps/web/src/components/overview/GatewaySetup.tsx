import { useState } from 'react'

import { Button } from '@/components/ui/kit'
import { Heading } from '@/components/ui/kit'
import { Link } from '@/components/ui/kit'
import { Section } from '@/components/ui/kit'
import { HStack, VStack } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { Link as TanStackRouterLink } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'

import { api } from '@/api/client'
import { queryKeys } from '@/api/queryKeys'

const HIDDEN_KEY = 'ferrogate.setup-hidden'

interface SetupStep {
  title: string
  description: string
  isDone: boolean
  linkLabel: string
  href: string
}

function isHidden(): boolean {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === 'true'
  } catch {
    return false
  }
}

export function GatewaySetup() {
  const [hidden, setHidden] = useState(isHidden)
  const providersState = useQuery({
    queryKey: queryKeys.providers,
    queryFn: api.listProviders,
  })
  const keysState = useQuery({
    queryKey: queryKeys.keys,
    queryFn: api.listKeys,
  })

  if (hidden) return null

  const providerCount = providersState.data?.length ?? 0
  const keyCount = keysState.data?.length ?? 0

  const steps: SetupStep[] = [
    {
      title: 'Connect a model provider',
      description:
        providerCount > 0
          ? `${providerCount} ${providerCount === 1 ? 'provider is' : 'providers are'} configured.`
          : 'Add an upstream provider and its credentials before routing traffic.',
      isDone: providerCount > 0,
      linkLabel: 'Open Providers',
      href: '/routing',
    },
    {
      title: 'Create an API key',
      description:
        keyCount > 0
          ? `${keyCount} ${keyCount === 1 ? 'key is' : 'keys are'} ready to use.`
          : 'Issue a virtual key so clients can authenticate against the gateway.',
      isDone: keyCount > 0,
      linkLabel: 'Create a key',
      href: '/keys',
    },
    {
      title: 'Send your first request',
      description:
        'Point an OpenAI-compatible client at /v1/chat/completions, or try a model in the Playground.',
      isDone: false,
      linkLabel: 'Open Playground',
      href: '/playground',
    },
  ]

  function hide() {
    setHidden(true)
    try {
      window.localStorage.setItem(HIDDEN_KEY, 'true')
    } catch {
      // The card stays hidden for this visit.
    }
  }

  return (
    <Section padding={0} className="border-l-2 border-l-primary">
      <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap" className="border-b p-4">
        <VStack gap={1}>
          <Text type="label">Setup</Text>
          <Heading level={2}>Get started</Heading>
        </VStack>
        <Button label="Hide" variant="ghost" size="sm" onClick={hide} />
      </HStack>
      <Text type="supporting" className="block border-b px-4 py-3">
        Three steps to your first request. Traffic, tokens and cost appear here as soon as it
        lands.
      </Text>
      <div>
        {steps.map((step, index) => (
          <HStack
            key={step.title}
            gap={4}
            vAlign="start"
            className="border-b p-4 last:border-b-0"
          >
            <span className="w-5 shrink-0 pt-0.5 font-mono text-[10px] text-muted-foreground">
              {String(index + 1).padStart(2, '0')}
            </span>
            <VStack gap={1}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text weight="semibold">{step.title}</Text>
                <span
                  className={
                    step.isDone
                      ? 'font-mono text-[9px] uppercase tracking-[0.1em] text-[color:var(--status-ok)]'
                      : 'font-mono text-[9px] uppercase tracking-[0.1em] text-primary'
                  }
                >
                  {step.isDone ? 'Done' : 'Next'}
                </span>
              </HStack>
              <Text type="supporting" color="secondary">
                {step.description}
              </Text>
              <Link as={TanStackRouterLink} href={step.href} size="sm" className="w-fit">
                {step.linkLabel}
              </Link>
            </VStack>
          </HStack>
        ))}
      </div>
    </Section>
  )
}
