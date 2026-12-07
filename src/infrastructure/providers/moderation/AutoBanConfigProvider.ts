import { injectable } from 'tsyringe'

import type { AutoBanConfigDto, AutoBanConfigInterface } from '@/application/contracts'

import { autoBanMinimumVotes, channelsId, rolesId } from '@/infrastructure/config'

@injectable()
export class AutoBanConfigProvider implements AutoBanConfigInterface {

  public async getConfig(_guildId: string): Promise<AutoBanConfigDto> {
    return {
      monitoredChannels: channelsId.autoBan,
      voteChannelId: channelsId.autoBanVote,
      restrictedRoleId: rolesId.autoBan,
      minimumVotes: autoBanMinimumVotes
    }
  }

}
