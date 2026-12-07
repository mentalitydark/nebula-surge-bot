import type { GuildId } from '@/domain/types'

export interface StrikeLevelDto {
  readonly level: number
  readonly roleId: string
}

export interface StrikeConfigInterface {
  getStrikeLevels(guildId: GuildId): Promise<ReadonlyArray<StrikeLevelDto>>
  getNextStrikeLevel(guildId: GuildId, currentLevel: number): Promise<StrikeLevelDto | null>
  getPreviousStrikeLevel(guildId: GuildId, currentLevel: number): Promise<StrikeLevelDto | null>
}
