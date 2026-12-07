import { inject, injectable } from 'tsyringe'

import type {
  MemberInfoInterface,
  MessageModerationInterface,
  RemovedMessageAuditLogInterface,
  UseCaseInterface
} from '@/application/contracts'
import type { Member } from '@/domain/value-objects'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { ForbiddenException } from '@/domain/errors'

export interface RemoveMessageAuditUseCaseInput {
  readonly executor: Member
  readonly channelId: string
  readonly commandMessageId: string
  readonly targetMessageId: string
}

@injectable()
export class RemoveMessageAuditUseCase implements UseCaseInterface<RemoveMessageAuditUseCaseInput, Promise<void>> {

  public constructor(
    @inject(APPLICATION_TOKENS.MemberInfoInterface)
    private readonly memberInfoProvider: MemberInfoInterface,
    @inject(APPLICATION_TOKENS.MessageModerationInterface)
    private readonly messageModerationProvider: MessageModerationInterface,
    @inject(APPLICATION_TOKENS.RemovedMessageAuditLogInterface)
    private readonly removedMessageAuditLogProvider: RemovedMessageAuditLogInterface
  ) { }

  public async execute({
    executor,
    channelId,
    commandMessageId,
    targetMessageId
  }: RemoveMessageAuditUseCaseInput): Promise<void> {
    const executorInfo = await this.memberInfoProvider.getMemberInfo(executor)

    if (!executorInfo || !executorInfo.isStaff || executorInfo.isBot) {
      throw new ForbiddenException('Você não tem permissão para usar este comando.')
    }

    const targetMessage = await this.messageModerationProvider.getMessage(
      executor.guildId,
      channelId,
      targetMessageId
    )

    if (!targetMessage) {
      return
    }

    await this.removedMessageAuditLogProvider.log({
      executor,
      targetMessage,
      removedAt: new Date()
    })

    await this.messageModerationProvider.deleteMessage(
      executor.guildId,
      channelId,
      targetMessageId
    )

    await this.messageModerationProvider.deleteMessage(
      executor.guildId,
      channelId,
      commandMessageId
    )
  }

}
