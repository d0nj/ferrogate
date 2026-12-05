import { Text } from '@/components/ui/kit'
import { VStack } from '@/components/ui/kit'

import { api } from '@/api/client'
import { queryKeys } from '@/api/queryKeys'
import { formatUsd } from '@/utils/format'
import { useQuery } from '@tanstack/react-query'

export function TeamsStrip() {
  const teamsState = useQuery({
    queryKey: queryKeys.teams,
    queryFn: api.listTeams,
  })
  const teams = teamsState.data ?? []

  if (teams.length === 0) {
    return (
      <Text type="supporting" size="xs">
        No teams yet. Assign a team to a key to roll up spend by group.
      </Text>
    )
  }

  return (
    <VStack gap={0}>
      {teams.map((team) => (
        <div
          key={team.name}
          className="flex items-baseline justify-between gap-3 border-b py-2 last:border-b-0"
        >
          <Text weight="semibold" size="sm">
            {team.name}
          </Text>
          <Text type="supporting" size="xs" hasTabularNumbers>
            {team.keys === 1 ? '1 key' : `${team.keys} keys`} · {formatUsd(team.spend_usd)}
          </Text>
        </div>
      ))}
    </VStack>
  )
}
