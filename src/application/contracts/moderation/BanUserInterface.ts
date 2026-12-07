export interface BanUserDto {
  readonly guildId: string
  readonly userId: string
  readonly reason: string
  readonly deleteMessageSeconds: number
}

export interface BanUserInterface {
  ban(data: BanUserDto): Promise<void>
}
