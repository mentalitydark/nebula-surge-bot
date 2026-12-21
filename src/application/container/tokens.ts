export const APPLICATION_TOKENS = {
  // Use Cases
  ApplyStrikeUseCase: Symbol.for('ApplyStrikeUseCase'),
  SendAuditLogUseCase: Symbol.for('SendAuditLogUseCase'),
  SendEmbedMessageUseCase: Symbol.for('SendEmbedMessageUseCase'),
  BanUserUseCase: Symbol.for('BanUserUseCase'),
  TriggerAutoBanVoteUseCase: Symbol.for('TriggerAutoBanVoteUseCase'),
  ProcessAutoBanVoteUseCase: Symbol.for('ProcessAutoBanVoteUseCase'),
  RemoveMessageAuditUseCase: Symbol.for('RemoveMessageAuditUseCase'),
  GetTopRecruitersUseCase: Symbol.for('GetTopRecruitersUseCase'),
  RegisterRecruitmentUseCase: Symbol.for('RegisterRecruitmentUseCase'),
  // Common
  MemberInfoInterface: Symbol.for('MemberInfoInterface'),
  MemberRoleInterface: Symbol.for('MemberRoleInterface'),
  // Logging
  LoggerInterface: Symbol.for('LoggerInterface'),
  DiscordLogInterface: Symbol.for('DiscordLogInterface'),
  // Messaging
  SendEmbedMessageInterface: Symbol.for('SendEmbedMessageInterface'),
  // Moderation
  BanUserInterface: Symbol.for('BanUserInterface'),
  BanAuditLogInterface: Symbol.for('BanAuditLogInterface'),
  StrikeConfigInterface: Symbol.for('StrikeConfigInterface'),
  StrikeAuditLogInterface: Symbol.for('StrikeAuditLogInterface'),
  AutoBanConfigInterface: Symbol.for('AutoBanConfigInterface'),
  AutoBanVoteInterface: Symbol.for('AutoBanVoteInterface'),
  MemberMessageCleanerInterface: Symbol.for('MemberMessageCleanerInterface'),
  MessageModerationInterface: Symbol.for('MessageModerationInterface'),
  RemovedMessageAuditLogInterface: Symbol.for('RemovedMessageAuditLogInterface'),
  // Recruitment
  RecruitmentConfigInterface: Symbol.for('RecruitmentConfigInterface'),
  RecruitmentReaderInterface: Symbol.for('RecruitmentReaderInterface'),
  RecruitmentWriterInterface: Symbol.for('RecruitmentWriterInterface'),
} as const
