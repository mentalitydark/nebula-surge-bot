import { createEmbed } from '@magicyan/discord'
import { ApplicationCommandOptionType, MessageFlags, type CommandInteraction, type GuildMember } from 'discord.js'
import { Discord, Guard, Slash, SlashOption } from 'discordx'
import { inject, injectable } from 'tsyringe'

import type { ApplyStrikeUseCase } from '@/application/use-cases'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { StrikeActionType } from '@/application/contracts'
import { Exception } from '@/domain/errors'
import { Member } from '@/domain/value-objects'
import { colors } from '@/presentation/constants'
import { LoggerMiddleware, StaffOnlyMiddleware } from '@/presentation/middlewares'

@Discord()
@injectable()
export class Strike {

  public constructor(
    @inject(APPLICATION_TOKENS.ApplyStrikeUseCase)
    private readonly applyStrikeUseCase: ApplyStrikeUseCase
  ) { }

  @Slash({ name: 'strike', description: 'Adiciona/Remove um strike a um usuário' })
  @Guard(LoggerMiddleware, StaffOnlyMiddleware)
  public async strike(
    @SlashOption({ name: 'member', description: 'Membro a ser adicionado o strike', type: ApplicationCommandOptionType.User, required: true })
    memberTarget: GuildMember,

    @SlashOption({ name: 'reason', description: 'Motivo do strike', type: ApplicationCommandOptionType.String, required: true })
    reason: string,

    @SlashOption({ name: 'increment', description: 'Se deve incrementar o strike ou não (padrão: true)', type: ApplicationCommandOptionType.Boolean, required: false })
    increment: boolean = true,

    interaction: CommandInteraction
  ): Promise<void> {
    const { guild } = interaction
    if (!guild) throw new Exception('Guilda não encontrada')

    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] })

    const executor = Member.create(interaction.user.id, guild.id)
    const target = Member.create(memberTarget.id, guild.id)

    const action = await this.applyStrikeUseCase.execute({
      targetUser: target,
      executorUser: executor,
      reason,
      increment
    })

    if (action.action === StrikeActionType.NOTHING) {
      await interaction.editReply({ embeds: [createEmbed({ description: 'Nada foi alterado', color: colors.warning })] })
      return
    }

    if (action.action === StrikeActionType.BANNED) {
      await interaction.editReply({ embeds: [createEmbed({ description: 'O usuário foi banido', color: colors.danger })] })
      return
    }

    const message = action.action === StrikeActionType.ADDED
      ? 'Strike aplicado com sucesso'
      : 'Strike removido com sucesso'

    await interaction.editReply({ embeds: [createEmbed({ description: message, color: colors.success })] })
  }

}
