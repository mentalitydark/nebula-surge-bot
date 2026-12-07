import { Events } from 'discord.js'
import { type ArgsOf, Discord, Guard, On } from 'discordx'
import { inject, injectable } from 'tsyringe'

import type { RemoveMessageAuditUseCase } from '@/application/use-cases'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { ForbiddenException } from '@/domain/errors'
import { Member } from '@/domain/value-objects'
import { NotBotMiddleware } from '@/presentation/middlewares'

@Discord()
@injectable()
export class RemoveMessage {

  public constructor(
    @inject(APPLICATION_TOKENS.RemoveMessageAuditUseCase)
    private readonly removeMessageAuditUseCase: RemoveMessageAuditUseCase
  ) { }

  @On({ event: Events.MessageCreate })
  @Guard(NotBotMiddleware)
  public async onMessageCreate([message]: ArgsOf<Events.MessageCreate>): Promise<void> {
    if (
      message.content.trim() !== '!remove' ||
      !message.member ||
      !message.guild ||
      !message.reference?.messageId
    ) {
      return
    }

    try {
      await this.removeMessageAuditUseCase.execute({
        executor: Member.create(message.member.id, message.guild.id),
        channelId: message.reference.channelId ?? message.channelId,
        commandMessageId: message.id,
        targetMessageId: message.reference.messageId
      })
    } catch (error) {
      if (error instanceof ForbiddenException) {
        await message.reply(error.message)
        return
      }

      throw error
    }
  }

}
