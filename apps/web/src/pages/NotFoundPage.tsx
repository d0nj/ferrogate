import { useNavigate } from '@tanstack/react-router'

import { Button } from '@/components/ui/kit'
import { Heading } from '@/components/ui/kit'
import { HStack } from '@/components/ui/kit'
import { Text } from '@/components/ui/kit'
import { VStack } from '@/components/ui/kit'

export function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6 py-12">
      <VStack gap={6} className="w-full max-w-[420px]">
        <VStack gap={1}>
          <Heading level={1}>Not found</Heading>
          <Text color="secondary">This page does not exist.</Text>
        </VStack>
        <HStack gap={2}>
          <Button
            label="Back to overview"
            variant="primary"
            onClick={() => {
              void navigate({ to: '/' })
            }}
          />
        </HStack>
      </VStack>
    </main>
  )
}
