import { injectable } from 'tsyringe'

import type { StrikeConfigInterface, StrikeLevelDto } from '@/application/contracts'
import type { GuildId } from '@/domain/types'

import { rolesId } from '@/infrastructure/config'

@injectable()
export class StrikeConfigProvider implements StrikeConfigInterface {

  public async getStrikeLevels(_guildId: GuildId): Promise<ReadonlyArray<StrikeLevelDto>> {
    const levels: StrikeLevelDto[] = []

    rolesId.strikesLevels.forEach(strikeLevel => {
      levels.push(strikeLevel)
    })

    return levels
  }

  public async getNextStrikeLevel(guildId: GuildId, currentLevel: number): Promise<StrikeLevelDto | null> {
    const levels = await this.getStrikeLevels(guildId)
    const nextLevel = levels.find(level => level.level === currentLevel + 1)
    return nextLevel || null
  }

  public async getPreviousStrikeLevel(guildId: GuildId, currentLevel: number): Promise<StrikeLevelDto | null> {
    const levels = await this.getStrikeLevels(guildId)
    const previousLevel = levels.find(level => level.level === currentLevel - 1)
    return previousLevel || null
  }

}
