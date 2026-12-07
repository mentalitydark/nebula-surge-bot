import { Events } from 'discord.js'
import { type ArgsOf, Discord, Guard, On } from 'discordx'
import { inject, injectable } from 'tsyringe'

import type { ProcessAutoBanVoteUseCase, TriggerAutoBanVoteUseCase } from '@/application/use-cases'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { Member } from '@/domain/value-objects'
import { NotBotMiddleware } from '@/presentation/middlewares'

@Discord()
@injectable()
export class AutoBan {

  public constructor(
    @inject(APPLICATION_TOKENS.TriggerAutoBanVoteUseCase)
    private readonly triggerAutoBanVoteUseCase: TriggerAutoBanVoteUseCase,
    @inject(APPLICATION_TOKENS.ProcessAutoBanVoteUseCase)
    private readonly processAutoBanVoteUseCase: ProcessAutoBanVoteUseCase
  ) { }

  @On({ event: Events.MessageCreate })
  @Guard(NotBotMiddleware)
  public async onMessageCreate([message]: ArgsOf<Events.MessageCreate>): Promise<void> {
    const { member, channel, guild } = message

    if (!member || !guild) return

    await this.triggerAutoBanVoteUseCase.execute({
      member: Member.create(member.id, guild.id),
      channelId: channel.id
    })
  }

  @On({ event: Events.MessageReactionAdd })
  @Guard(NotBotMiddleware)
  public async onVoteReaction([reaction, user]: ArgsOf<Events.MessageReactionAdd>): Promise<void> {
    const { message } = reaction
    const { guild } = message

    if (!guild) return

    await this.processAutoBanVoteUseCase.execute({
      voter: Member.create(user.id, guild.id),
      channelId: message.channelId,
      messageId: message.id
    })
  }

}
