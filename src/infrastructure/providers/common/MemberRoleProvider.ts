import { DiscordAPIError, RESTJSONErrorCodes, type Guild, type GuildMember } from 'discord.js'
import { inject, injectable } from 'tsyringe'

import type { MemberRoleInterface } from '@/application/contracts/common/MemberRoleInterface'
import type { Member } from '@/domain/value-objects'
import type { Client } from 'discordx'

import { ForbiddenException, NotFoundException } from '@/domain/errors'
import { TOKENS } from '@/infrastructure/container/tokens'

@injectable()
export class MemberRoleProvider implements MemberRoleInterface {
  public constructor(
    @inject(TOKENS.DiscordClient)
    private readonly client: Client
  ) { }

  public async hasRole(member: Member, roleId: string): Promise<boolean> {
    const guildMember = await this.getMember(member)
    return guildMember.roles.cache.has(roleId)
  }

  public async getRolesIds(member: Member): Promise<readonly string[]> {
    const guildMember = await this.getMember(member)
    return guildMember.roles.cache.map(role => role.id)
  }

  public async addRole(member: Member, roleId: string, reason: string): Promise<void> {
    try {
      const guildMember = await this.getMember(member)
      await guildMember.roles.add(roleId, reason)
    } catch (error) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.MissingPermissions) {
        throw new ForbiddenException('Permissões insuficientes para adicionar o cargo ao usuário')
      }

      throw error
    }
  }

  public async removeRoles(member: Member, rolesId: ReadonlyArray<string>, reason?: string): Promise<void> {
    try {
      const guildMember = await this.getMember(member)
      await Promise.allSettled(rolesId.map(roleId => guildMember.roles.remove(roleId, reason)))
    } catch (error) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.MissingPermissions) {
        throw new ForbiddenException('Permissões insuficientes para remover o cargo do usuário')
      }

      throw error
    }
  }

  private async getGuild(member: Member): Promise<Guild> {
    try {
      return await this.client.guilds.fetch(member.guildId)
    } catch (error) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownGuild) {
        throw new NotFoundException('Servidor não encontrado')
      }

      throw error
    }
  }

  private async getMember(member: Member): Promise<GuildMember> {
    try {
      const guild = await this.getGuild(member)
      return await guild.members.fetch({ user: member.id })
    } catch (error) {
      if (error instanceof DiscordAPIError && error.code === RESTJSONErrorCodes.UnknownMember) {
        throw new NotFoundException('Usuário não encontrado')
      }

      throw error
    }
  }
}
