import { createEmbed, type EmbedPlusBuilder } from '@magicyan/discord'
import { ApplicationCommandOptionType, MessageFlags, userMention, type CommandInteraction } from 'discord.js'
import { Discord, Guard, Slash, SlashOption } from 'discordx'
import { inject, injectable } from 'tsyringe'

import type { GetTopRecruitersUseCase } from '@/application/use-cases'
import type { RecruiterRankingEntry } from '@/domain/entities'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { Exception } from '@/domain/errors'
import { RecruitmentPeriod } from '@/domain/value-objects'
import { colors } from '@/presentation/constants'
import { LoggerMiddleware, RecruiterOrStaffMiddleware } from '@/presentation/middlewares'

@Discord()
@injectable()
export class TopRecruiters {

  public constructor(
    @inject(APPLICATION_TOKENS.GetTopRecruitersUseCase)
    private readonly getTopRecruitersUseCase: GetTopRecruitersUseCase
  ) { }

  @Slash({ name: 'top-recrutadores', description: 'Exibe o ranking mensal de recrutadores' })
  @Guard(LoggerMiddleware, RecruiterOrStaffMiddleware)
  public async execute(
    @SlashOption({
      name: 'mes',
      description: 'Mês do ranking (1 a 12). Padrão: mês atual',
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 1,
      maxValue: 12
    })
    month: number | undefined,

    @SlashOption({
      name: 'ano',
      description: 'Ano do ranking. Padrão: ano atual',
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 2024
    })
    year: number | undefined,

    interaction: CommandInteraction
  ): Promise<void> {
    const { guild } = interaction

    if (!guild) {
      throw new Exception('Guilda não encontrada')
    }

    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] })

    const currentPeriod = RecruitmentPeriod.current()
    const recruitmentPeriod = RecruitmentPeriod.from(month ?? currentPeriod.month, year ?? currentPeriod.year)

    const ranking = await this.getTopRecruitersUseCase.execute({
      guildId: guild.id,
      recruitmentPeriod
    })

    const formattedPeriod = `${String(recruitmentPeriod.month).padStart(2, '0')}/${recruitmentPeriod.year}`

    if (ranking.length === 0) {
      await interaction.editReply({
        embeds: [createEmbed({
          title: `Top Recrutadores — ${formattedPeriod}`,
          description: 'Nenhum registro de recrutamento encontrado neste período.',
          color: colors.warning
        })]
      })
      return
    }

    const [firstBatch, ...remainingBatches] = this.buildEmbedBatches(ranking, formattedPeriod)

    if (!firstBatch) {
      return
    }

    await interaction.editReply({ embeds: firstBatch })

    for (const batch of remainingBatches) {
      await interaction.followUp({
        flags: [MessageFlags.Ephemeral],
        embeds: batch
      })
    }
  }

  private buildEmbedBatches(ranking: readonly RecruiterRankingEntry[], formattedPeriod: string): EmbedPlusBuilder[][] {
    const maxDescriptionLength = 3800
    const maxMessageCharacters = 5500
    const maxEmbedsPerMessage = 10

    const lines = ranking.map((entry, index) => {
      const inviteLabel = entry.totalRecruits === 1 ? 'convite' : 'convites'
      return `**${index + 1}.** ${userMention(entry.recruiterId.getValue())} — **${entry.totalRecruits}** ${inviteLabel}`
    })

    const chunks: string[] = []
    let currentChunk = ''

    for (const line of lines) {
      const nextChunk = currentChunk.length === 0 ? line : `${currentChunk}\n${line}`

      if (nextChunk.length > maxDescriptionLength) {
        if (currentChunk.length > 0) {
          chunks.push(currentChunk)
        }
        currentChunk = line
        continue
      }

      currentChunk = nextChunk
    }

    if (currentChunk.length > 0) {
      chunks.push(currentChunk)
    }

    const title = `Top Recrutadores — ${formattedPeriod}`
    const embedItems = chunks.map((description, index) => {
      const embedTitle = index === 0 ? title : undefined
      const embed = createEmbed({
        ...(embedTitle ? { title: embedTitle } : {}),
        description,
        color: colors.default
      })
      const length = (embedTitle?.length ?? 0) + description.length

      return { embed, length }
    })

    const batches: EmbedPlusBuilder[][] = []
    let currentBatch: EmbedPlusBuilder[] = []
    let currentBatchLength = 0

    for (const item of embedItems) {
      const exceedsLength = currentBatchLength + item.length > maxMessageCharacters
      const exceedsEmbedCount = currentBatch.length >= maxEmbedsPerMessage

      if (currentBatch.length > 0 && (exceedsLength || exceedsEmbedCount)) {
        batches.push(currentBatch)
        currentBatch = []
        currentBatchLength = 0
      }

      currentBatch.push(item.embed)
      currentBatchLength += item.length
    }

    if (currentBatch.length > 0) {
      batches.push(currentBatch)
    }

    return batches
  }

}
