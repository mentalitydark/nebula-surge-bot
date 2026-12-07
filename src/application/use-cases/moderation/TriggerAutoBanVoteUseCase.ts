import { inject, injectable } from 'tsyringe'

import type {
  AutoBanConfigInterface,
  AutoBanVoteInterface,
  MemberInfoInterface,
  MemberMessageCleanerInterface,
  MemberRoleInterface,
  UseCaseInterface
} from '@/application/contracts'
import type { Member } from '@/domain/value-objects'

import { APPLICATION_TOKENS } from '@/application/container/tokens'

export interface TriggerAutoBanVoteUseCaseInput {
  readonly member: Member
  readonly channelId: string
}

@injectable()
export class TriggerAutoBanVoteUseCase implements UseCaseInterface<TriggerAutoBanVoteUseCaseInput, Promise<void>> {

  public constructor(
    @inject(APPLICATION_TOKENS.AutoBanConfigInterface)
    private readonly autoBanConfigProvider: AutoBanConfigInterface,
    @inject(APPLICATION_TOKENS.MemberInfoInterface)
    private readonly memberInfoProvider: MemberInfoInterface,
    @inject(APPLICATION_TOKENS.MemberMessageCleanerInterface)
    private readonly memberMessageCleanerProvider: MemberMessageCleanerInterface,
    @inject(APPLICATION_TOKENS.MemberRoleInterface)
    private readonly memberRoleProvider: MemberRoleInterface,
    @inject(APPLICATION_TOKENS.AutoBanVoteInterface)
    private readonly autoBanVoteProvider: AutoBanVoteInterface
  ) { }

  public async execute({ member, channelId }: TriggerAutoBanVoteUseCaseInput): Promise<void> {
    const config = await this.autoBanConfigProvider.getConfig(member.guildId)

    if (!config.monitoredChannels.includes(channelId)) {
      return
    }

    const memberInfo = await this.memberInfoProvider.getMemberInfo(member)

    if (!memberInfo || memberInfo.isStaff || memberInfo.isBot) {
      return
    }

    const deletedMessagesCount = await this.memberMessageCleanerProvider.deleteRecentMemberMessages(member)

    await this.memberRoleProvider.addRole(
      member,
      config.restrictedRoleId,
      'Auto ban por enviar mensagens em canais restritos'
    )

    await this.autoBanVoteProvider.publishVote({
      target: member,
      voteChannelId: config.voteChannelId,
      triggeredChannelId: channelId,
      restrictedRoleId: config.restrictedRoleId,
      deletedMessagesCount,
      minimumVotes: config.minimumVotes
    })
  }

}
