import { useContext } from 'react'

import { Heading } from '@/components/ui/kit'
import { HStack, StackItem, VStack } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { Token } from '@/components/ui/kit'

import { PageActionContext } from '@/components/common/page-action-context'

import type { NavEntry } from '@/App'

export function ControlPlaneHeader({ page }: { page: NavEntry | undefined }) {
  const chrome = useContext(PageActionContext)
  const actions = chrome?.actions ?? null
  const detail = chrome?.detail ?? null

  if (!page) return null

  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b pb-5">
      <StackItem size="fill">
        <VStack gap={2}>
          <HStack gap={3} vAlign="center" wrap="wrap">
            <Heading level={1}>{page.label}</Heading>
            <Token label={page.scope ?? 'Local gateway'} size="sm" />
          </HStack>
          {detail ? (
            <Text color="secondary" size="sm">
              {detail}
            </Text>
          ) : null}
        </VStack>
      </StackItem>
      {actions ? (
        <HStack gap={2} vAlign="center">
          {actions}
        </HStack>
      ) : null}
    </div>
  )
}
