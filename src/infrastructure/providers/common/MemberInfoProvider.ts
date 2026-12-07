import { DiscordAPIError, RESTJSONErrorCodes } from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type { MemberInfoDto, MemberInfoInterface } from '@/application/contracts'
import type { Member } from '@/domain/value-objects'
import type { Client } from 'discordx'

import { TOKENS } from '@/infrastructure/container/tokens'
import { isBot, isStaff } from '@/infrastructure/helpers'


@injectable()
export class MemberInfoProvider implements MemberInfoInterface {

  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async getMemberInfo(member: Member): Promise<MemberInfoDto | null> {
    const guild = await this.client.guilds.fetch(member.guildId)

    try {
      const guildMember = await guild.members.fetch(member.id)
      return {
        id: guildMember.id,
        username: guildMember.user.username,
        isStaff: isStaff(guildMember),
        isBot: isBot(guildMember)
      }
    } catch (error: unknown) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMember) {
        return null
      }

      throw error
    }
  }

}
