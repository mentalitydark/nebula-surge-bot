import { AutoBanConfigDto, AutoBanConfigInterface } from "@/application/contracts";
import { channelsId, rolesId } from "@/infrastructure/config";

export class AutoBanConfigProvider implements AutoBanConfigInterface {

  public async getConfig(_guildId: string): Promise<AutoBanConfigDto> {
    return {
      monitoredChannels: channelsId.autoBan,
      voteChannelId: channelsId.autoBanVote,
      restrictedRoleId: rolesId.autoBan,
      minimumVotes: 1
    }
  }

}