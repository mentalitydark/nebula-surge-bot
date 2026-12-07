import type { GuildId } from '@/domain/types'

export interface AutoBanConfigDto {
  readonly monitoredChannels: readonly string[]
  readonly voteChannelId: string
  readonly restrictedRoleId: string
  readonly minimumVotes: number
}

export interface AutoBanConfigInterface {
  getConfig(guildId: GuildId): Promise<AutoBanConfigDto>
}
