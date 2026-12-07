import { userMention } from 'discord.js'
import { injectable, inject } from 'tsyringe'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { type StrikeAuditLogDto, type StrikeAuditLogInterface, type DiscordLogInterface, StrikeActionType } from '@/application/contracts'
import { channelsId } from '@/infrastructure/config'
import { colors } from '@/presentation/constants'

@injectable()
export class StrikeAuditLogProvider implements StrikeAuditLogInterface {

  public constructor(
    @inject(APPLICATION_TOKENS.DiscordLogInterface)
    private readonly discordLogProvider: DiscordLogInterface
  ) { }

  public async log({ target, executor, reason, action }: StrikeAuditLogDto): Promise<void> {
    let title = 'Strike adicionado'
    let color = colors.danger

    if (action.action === StrikeActionType.REMOVED) {
      title = 'Strike removido'
      color = colors.success
    } else if (action.action === StrikeActionType.BANNED) {
      title = 'Strike resultou em ban'
      color = colors.danger
    }

    await this.discordLogProvider.sendLog({
      guildId: target.guildId,
      channelId: channelsId.logs,
      title,
      color,
      fields: [
        { name: 'Membro', value: userMention(target.id), inline: true },
        { name: 'Dado por', value: userMention(executor.id), inline: true },
        { name: 'Motivo', value: reason }
      ],
    })
  }

}
