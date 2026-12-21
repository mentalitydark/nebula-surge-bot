import type { RecruitmentRecord } from '@/domain/entities'
import type { GuildId } from '@/domain/types'

export interface RecruitmentWriterInterface {
  write(guildId: GuildId, record: RecruitmentRecord): Promise<void>
}
