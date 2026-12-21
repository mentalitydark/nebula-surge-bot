import type { GuildMember } from 'discord.js'

import { isRecruiter } from './isRecruiter'
import { isStaff } from './isStaff'

export function isRecruiterOrStaff(member: GuildMember): boolean {
  return isStaff(member) || isRecruiter(member)
}
