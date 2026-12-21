import { ChatInputCommandInteraction } from 'discord.js'

import type { GuardFunction } from 'discordx'

import { ForbiddenException, LogicException } from '@/domain/errors'
import { isRecruiterOrStaff } from '@/infrastructure/helpers'

export const RecruiterOrStaffMiddleware: GuardFunction<ChatInputCommandInteraction> = async (interaction, _, next) => {
  const { guild } = interaction

  if (!(interaction instanceof ChatInputCommandInteraction)) {
    throw new LogicException()
  }

  if (!interaction.inGuild() || !guild) {
    throw new ForbiddenException()
  }

  const member = await guild.members.fetch(interaction.user.id)

  if (!isRecruiterOrStaff(member)) {
    throw new ForbiddenException()
  }

  await next()
}
