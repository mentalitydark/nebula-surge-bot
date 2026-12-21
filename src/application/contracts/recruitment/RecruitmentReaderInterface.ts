import type { GuildId } from '@/domain/types'
import type { RecruitmentPeriod, UserId } from '@/domain/value-objects'

export interface RecruitmentSummaryDto {
  readonly recruiterId: UserId;
  readonly createdAt: Date;
}

export interface RecruitmentReaderInterface {
  listByPeriod(guildId: GuildId, period: RecruitmentPeriod): Promise<ReadonlyArray<RecruitmentSummaryDto>>
}
