import type { GuildId } from '@/domain/types'

export interface RecruitmentConfigDto {
  readonly recruitmentChannelId: string
  readonly recruiterRoleId: string
}

export interface RecruitmentConfigInterface {
  getConfig(guildId: GuildId): Promise<RecruitmentConfigDto>
}
