import type { GuildMember } from 'discord.js'

import { rolesId } from '@/infrastructure/config'

export function isRecruiter(member: GuildMember): boolean {
  if (!member) return false

  if (member.roles.cache.some(role => role.id === rolesId.recruiter)) return true

  return false
}
