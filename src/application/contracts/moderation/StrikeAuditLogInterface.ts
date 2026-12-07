import type { StrikeAction } from './StrikeAction'
import type { Member } from '@/domain/value-objects'

export interface StrikeAuditLogDto {
  readonly target: Member
  readonly executor: Member
  readonly action: StrikeAction
  readonly reason: string
}

export interface StrikeAuditLogInterface {
  log(dto: StrikeAuditLogDto): Promise<void>
}
