import { inject, injectable } from 'tsyringe'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import {
  type AutoBanConfigInterface,
  AutoBanVoteDecision,
  type AutoBanVoteInterface,
  type BanUserInterface,
  type MemberInfoInterface,
  type MemberRoleInterface,
  type UseCaseInterface
} from '@/application/contracts'
import { BanPeriod, type Member } from '@/domain/value-objects'

export interface ProcessAutoBanVoteUseCaseInput {
  readonly voter: Member
  readonly channelId: string
  readonly messageId: string
}

@injectable()
export class ProcessAutoBanVoteUseCase implements UseCaseInterface<ProcessAutoBanVoteUseCaseInput, Promise<void>> {

  private readonly processingVoteIds = new Set<string>()

  public constructor(
    @inject(APPLICATION_TOKENS.AutoBanConfigInterface)
    private readonly autoBanConfigProvider: AutoBanConfigInterface,
    @inject(APPLICATION_TOKENS.AutoBanVoteInterface)
    private readonly autoBanVoteProvider: AutoBanVoteInterface,
    @inject(APPLICATION_TOKENS.MemberInfoInterface)
    private readonly memberInfoProvider: MemberInfoInterface,
    @inject(APPLICATION_TOKENS.BanUserInterface)
    private readonly banUserProvider: BanUserInterface,
    @inject(APPLICATION_TOKENS.MemberRoleInterface)
    private readonly memberRoleProvider: MemberRoleInterface
  ) { }

  public async execute({ voter, channelId, messageId }: ProcessAutoBanVoteUseCaseInput): Promise<void> {
    if (this.processingVoteIds.has(messageId)) {
      return
    }

    this.processingVoteIds.add(messageId)

    try {
      await this.processVote({ voter, channelId, messageId })
    } finally {
      this.processingVoteIds.delete(messageId)
    }
  }

  private async processVote({ voter, channelId, messageId }: ProcessAutoBanVoteUseCaseInput) {
    const config = await this.autoBanConfigProvider.getConfig(voter.guildId)

    if (channelId !== config.voteChannelId) {
      return
    }

    const voterInfo = await this.memberInfoProvider.getMemberInfo(voter)

    if (!voterInfo || !voterInfo.isStaff || voterInfo.isBot) {
      return
    }

    const voteDetails = await this.autoBanVoteProvider.getVoteDetails(voter.guildId, channelId, messageId)

    if (!voteDetails) {
      return
    }

    const staffStatusByMemberId = new Map<string, boolean>([[voter.id, true]])
    const approveVotes = await this.countStaffVotes(voteDetails.approveVoters, staffStatusByMemberId)
    const rejectVotes = await this.countStaffVotes(voteDetails.rejectVoters, staffStatusByMemberId)

    const hasReachedApproveThreshold = approveVotes >= config.minimumVotes
    const hasReachedRejectThreshold = rejectVotes >= config.minimumVotes

    if (!hasReachedApproveThreshold && !hasReachedRejectThreshold) {
      return
    }

    const memberInfo = await this.memberInfoProvider.getMemberInfo(voteDetails.target)

    if (!memberInfo) {
      return
    }

    if (hasReachedApproveThreshold) {
      await this.banUserProvider.ban({
        guildId: voter.guildId,
        userId: voteDetails.target.id,
        reason: 'Auto ban por enviar mensagens em canais restritos',
        deleteMessageSeconds: BanPeriod.ONE_WEEK.value
      })

      await this.autoBanVoteProvider.finishVote({
        target: voteDetails.target,
        voteChannelId: config.voteChannelId,
        voteMessageId: messageId,
        restrictedRoleId: config.restrictedRoleId,
        decision: AutoBanVoteDecision.BANNED
      })

      return
    }

    await this.memberRoleProvider.removeRoles(
      voteDetails.target,
      [config.restrictedRoleId],
      'Auto ban cancelado'
    )

    await this.autoBanVoteProvider.finishVote({
      target: voteDetails.target,
      voteChannelId: config.voteChannelId,
      voteMessageId: messageId,
      restrictedRoleId: config.restrictedRoleId,
      decision: AutoBanVoteDecision.CANCELED
    })
  }

  private async countStaffVotes(
    voters: ReadonlyArray<Member>,
    staffStatusByMemberId: Map<string, boolean>
  ): Promise<number> {
    const uniqueVoters = new Map<string, Member>()

    for (const voter of voters) {
      uniqueVoters.set(voter.id, voter)
    }

    const checks = await Promise.all(
      Array.from(uniqueVoters.values()).map(async voter => {
        const cachedStatus = staffStatusByMemberId.get(voter.id)

        if (cachedStatus !== undefined) {
          return cachedStatus
        }

        const info = await this.memberInfoProvider.getMemberInfo(voter)
        const isValidStaff = Boolean(info && info.isStaff && !info.isBot)
        staffStatusByMemberId.set(voter.id, isValidStaff)

        return isValidStaff
      })
    )

    return checks.filter(Boolean).length
  }

}
