import { inject, injectable } from 'tsyringe'

import type { MemberRoleInterface } from '@/application/contracts/common/MemberRoleInterface'
import type { Member } from '@/domain/value-objects'
import type { Guild, GuildMember } from 'discord.js'
import type { Client } from 'discordx'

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
    const guildMember = await this.getMember(member)
    await guildMember.roles.add(roleId, reason)
  }

  public async removeRoles(member: Member, roleId: ReadonlyArray<string>, reason?: string): Promise<void> {
    const guildMember = await this.getMember(member)
    await guildMember.roles.remove(roleId, reason)
  }

  private async getGuild(member: Member): Promise<Guild> {
    return await this.client.guilds.fetch(member.getGuildId())
  }

  private async getMember(member: Member): Promise<GuildMember> {
    const guild = await this.getGuild(member)
    return guild.members.fetch({ user: member.getId().getValue() })
  }
}
