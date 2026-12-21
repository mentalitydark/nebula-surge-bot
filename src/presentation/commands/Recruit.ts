import { createEmbed } from '@magicyan/discord'
import {
  Attachment,
  CheckboxGroupBuilder,
  CheckboxGroupOptionBuilder,
  FileUploadBuilder,
  LabelBuilder,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  User,
  userMention,
  UserSelectMenuBuilder,
  type CommandInteraction,
  type ModalSubmitInteraction
} from 'discord.js'
import { Discord, Guard, ModalComponent, Slash } from 'discordx'
import { inject, injectable } from 'tsyringe'
import { z } from 'zod'

import type { RegisterRecruitmentUseCase } from '@/application/use-cases'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import { ForbiddenException, InvalidArgumentException } from '@/domain/errors'
import { Image, Platform, UserId } from '@/domain/value-objects'
import { isRecruiterOrStaff } from '@/infrastructure/helpers'
import { colors } from '@/presentation/constants'
import { LoggerMiddleware, RecruiterOrStaffMiddleware } from '@/presentation/middlewares'

@Discord()
@injectable()
export class Recruit {

  private readonly modalSchema = z.object({
    inGameNick: z.string().trim().min(1, 'Nick em jogo não fornecido').max(100, 'Nick em jogo muito longo'),
    platforms: z.array(z.string()).min(1, 'Selecione ao menos uma plataforma'),
    invitedUser: z.custom<User>((val) => val instanceof User, 'Usuário selecionado inválido').optional(),
    screenshot: z.custom<Attachment>((val) => val instanceof Attachment, 'Print da tela é obrigatório')
  })

  public constructor(
    @inject(APPLICATION_TOKENS.RegisterRecruitmentUseCase)
    private readonly registerRecruitmentUseCase: RegisterRecruitmentUseCase
  ) { }

  @Slash({ name: 'recrutar', description: 'Registra um novo recrutamento para o clã' })
  @Guard(LoggerMiddleware, RecruiterOrStaffMiddleware)
  public async execute(interaction: CommandInteraction): Promise<void> {
    const modal = new ModalBuilder()
      .setTitle('Registrar Recrutamento')
      .setCustomId('RecruitModal')

    const invitedUser = new LabelBuilder()
      .setLabel('Usuário do Discord (opcional)')
      .setUserSelectMenuComponent(
        new UserSelectMenuBuilder()
          .setCustomId('invitedUser')
          .setPlaceholder('Selecione o usuário convidado')
          .setMaxValues(1)
          .setRequired(false)
      )

    const inGameNick = new LabelBuilder()
      .setLabel('Nick em jogo')
      .setTextInputComponent(
        new TextInputBuilder()
          .setCustomId('inGameNick')
          .setStyle(TextInputStyle.Short)
          .setPlaceholder('Digite o nick do jogador')
          .setRequired(true)
          .setMaxLength(100)
      )

    const platforms = new LabelBuilder()
      .setLabel('Plataforma')
      .setCheckboxGroupComponent(
        new CheckboxGroupBuilder()
          .setCustomId('platforms')
          .setMinValues(1)
          .setMaxValues(Platform.all().length)
          .setRequired(true)
          .addOptions(
            ...Platform.all().map(platform =>
              new CheckboxGroupOptionBuilder()
                .setLabel(platform.name)
                .setValue(platform.value)
            )
          )
      )

    const screenshot = new LabelBuilder()
      .setLabel('Print da tela')
      .setFileUploadComponent(
        new FileUploadBuilder()
          .setCustomId('screenshot')
          .setMinValues(1)
          .setMaxValues(1)
          .setRequired(true)
      )

    modal.addLabelComponents(invitedUser, inGameNick, platforms, screenshot)

    await interaction.showModal(modal)
  }

  @ModalComponent({ id: 'RecruitModal' })
  public async handleModalSubmit(interaction: ModalSubmitInteraction): Promise<void> {
    const { guild } = interaction

    if (!guild) {
      throw new ForbiddenException()
    }

    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] })

    const memberInvoker = await guild.members.fetch(interaction.user.id)

    if (!isRecruiterOrStaff(memberInvoker)) {
      throw new ForbiddenException()
    }

    const invitedUserInput = interaction.fields.getSelectedUsers('invitedUser', false)
    const inGameNickInput = interaction.fields.getTextInputValue('inGameNick')
    const platformsInput = interaction.fields.getCheckboxGroup('platforms')
    const screenshotInput = interaction.fields.getUploadedFiles('screenshot', false)

    const validationResult = this.modalSchema.safeParse({
      inGameNick: inGameNickInput,
      platforms: Array.from(platformsInput),
      invitedUser: invitedUserInput?.first(),
      screenshot: screenshotInput?.first()
    })

    if (!validationResult.success) {
      const errorMessage = validationResult.error.issues.map(e => e.message).join('\n')
      throw new InvalidArgumentException(errorMessage)
    }

    const { inGameNick, platforms, invitedUser, screenshot } = validationResult.data

    const screenshotImage = new Image(screenshot.url, screenshot.contentType ?? '', screenshot.size)
    const parsedPlatforms = Platform.fromValues(platforms)
    const recruiterId = UserId.create(memberInvoker.id)
    const invitedUserId = invitedUser ? UserId.create(invitedUser.id) : undefined

    await this.registerRecruitmentUseCase.execute({
      guildId: guild.id,
      recruiterId,
      invitedUserId,
      inGameNick,
      platforms: parsedPlatforms,
      screenshot: screenshotImage
    })

    const invitedTarget = invitedUserId
      ? `**${inGameNick}** (${userMention(invitedUserId.getValue())})`
      : `**${inGameNick}**`

    await interaction.editReply({
      embeds: [createEmbed({
        title: 'Recrutamento Registrado',
        description: `O recrutamento de ${invitedTarget} foi registrado com sucesso.`,
        color: colors.success
      })]
    })
  }

}
