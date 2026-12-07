import type { GuildId } from '@/domain/types'
import type { Member } from '@/domain/value-objects'

export enum AutoBanVoteDecision {
  BANNED = 'BANNED',
  CANCELED = 'CANCELED'
}

export interface PublishAutoBanVoteDto {
  readonly target: Member
  readonly voteChannelId: string
  readonly triggeredChannelId: string
  readonly restrictedRoleId: string
  readonly deletedMessagesCount: number
  readonly minimumVotes: number
}

export interface AutoBanVoteDetailsDto {
  readonly target: Member
  readonly approveVoters: ReadonlyArray<Member>
  readonly rejectVoters: ReadonlyArray<Member>
}

export interface FinishAutoBanVoteDto {
  readonly target: Member
  readonly voteChannelId: string
  readonly voteMessageId: string
  readonly restrictedRoleId: string
  readonly decision: AutoBanVoteDecision
}

export interface AutoBanVoteInterface {
  publishVote(dto: PublishAutoBanVoteDto): Promise<void>
  getVoteDetails(guildId: GuildId, voteChannelId: string, voteMessageId: string): Promise<AutoBanVoteDetailsDto | null>
  finishVote(dto: FinishAutoBanVoteDto): Promise<void>
}
