import { injectable } from 'tsyringe'

import type { RecruitmentConfigDto, RecruitmentConfigInterface } from '@/application/contracts'
import type { GuildId } from '@/domain/types'

import { channelsId, rolesId } from '@/infrastructure/config'

@injectable()
export class RecruitmentConfigProvider implements RecruitmentConfigInterface {

  public async getConfig(_guildId: GuildId): Promise<RecruitmentConfigDto> {
    return {
      recruitmentChannelId: channelsId.recruitment,
      recruiterRoleId: rolesId.recruiter
    }
  }

}
