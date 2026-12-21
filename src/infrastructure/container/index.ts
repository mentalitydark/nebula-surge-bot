import { type Client, DIService, tsyringeDependencyRegistryEngine } from 'discordx'
import { container } from 'tsyringe'

import type {
  DiscordLogInterface, LoggerInterface, SendEmbedMessageInterface,
  BanUserInterface, BanAuditLogInterface, MemberRoleInterface,
  StrikeConfigInterface, StrikeAuditLogInterface, AutoBanConfigInterface,
  AutoBanVoteInterface, MemberInfoInterface, MemberMessageCleanerInterface,
  MessageModerationInterface, RemovedMessageAuditLogInterface,
  RecruitmentConfigInterface, RecruitmentReaderInterface, RecruitmentWriterInterface
} from '@/application/contracts'

import { APPLICATION_TOKENS } from '@/application/container/tokens'
import {
  ApplyStrikeUseCase, BanUserUseCase, GetTopRecruitersUseCase,
  ProcessAutoBanVoteUseCase, RegisterRecruitmentUseCase, RemoveMessageAuditUseCase,
  SendAuditLogUseCase, SendEmbedMessageUseCase, TriggerAutoBanVoteUseCase
} from '@/application/use-cases'
import {
  BanUserProvider, ConsoleLoggerProvider, DiscordLogProvider,
  SendEmbedMessageProvider, BanAuditLogProvider, MemberRoleProvider,
  StrikeConfigProvider, StrikeAuditLogProvider, AutoBanConfigProvider,
  AutoBanVoteProvider, MemberInfoProvider, MemberMessageCleanerProvider,
  MessageModerationProvider, RemovedMessageAuditLogProvider,
  RecruitmentConfigProvider, DiscordRecruitmentReaderProvider,
  DiscordRecruitmentWriterProvider
} from '@/infrastructure/providers'

import { TOKENS } from './tokens'

export function setupContainer(client: Client): void {
  DIService.engine = tsyringeDependencyRegistryEngine.setInjector(container)

  // Common
  container.registerSingleton<MemberInfoInterface>(APPLICATION_TOKENS.MemberInfoInterface, MemberInfoProvider)
  container.registerSingleton<MemberRoleInterface>(APPLICATION_TOKENS.MemberRoleInterface, MemberRoleProvider)
  // Logging
  container.registerSingleton<LoggerInterface>(APPLICATION_TOKENS.LoggerInterface, ConsoleLoggerProvider)
  container.registerSingleton<DiscordLogInterface>(APPLICATION_TOKENS.DiscordLogInterface, DiscordLogProvider)
  // Messaging
  container.registerSingleton<SendEmbedMessageInterface>(APPLICATION_TOKENS.SendEmbedMessageInterface, SendEmbedMessageProvider)
  // Moderation
  container.registerSingleton<BanUserInterface>(APPLICATION_TOKENS.BanUserInterface, BanUserProvider)
  container.registerSingleton<BanAuditLogInterface>(APPLICATION_TOKENS.BanAuditLogInterface, BanAuditLogProvider)
  container.registerSingleton<StrikeConfigInterface>(APPLICATION_TOKENS.StrikeConfigInterface, StrikeConfigProvider)
  container.registerSingleton<StrikeAuditLogInterface>(APPLICATION_TOKENS.StrikeAuditLogInterface, StrikeAuditLogProvider)
  container.registerSingleton<AutoBanConfigInterface>(APPLICATION_TOKENS.AutoBanConfigInterface, AutoBanConfigProvider)
  container.registerSingleton<AutoBanVoteInterface>(APPLICATION_TOKENS.AutoBanVoteInterface, AutoBanVoteProvider)
  container.registerSingleton<MemberMessageCleanerInterface>(APPLICATION_TOKENS.MemberMessageCleanerInterface, MemberMessageCleanerProvider)
  container.registerSingleton<MessageModerationInterface>(APPLICATION_TOKENS.MessageModerationInterface, MessageModerationProvider)
  container.registerSingleton<RemovedMessageAuditLogInterface>(APPLICATION_TOKENS.RemovedMessageAuditLogInterface, RemovedMessageAuditLogProvider)
  // Recruitment
  container.registerSingleton<RecruitmentConfigInterface>(APPLICATION_TOKENS.RecruitmentConfigInterface, RecruitmentConfigProvider)
  container.registerSingleton<RecruitmentWriterInterface>(APPLICATION_TOKENS.RecruitmentWriterInterface, DiscordRecruitmentWriterProvider)
  container.registerSingleton<RecruitmentReaderInterface>(APPLICATION_TOKENS.RecruitmentReaderInterface, DiscordRecruitmentReaderProvider)
  // Use Cases
  container.registerSingleton<ApplyStrikeUseCase>(APPLICATION_TOKENS.ApplyStrikeUseCase, ApplyStrikeUseCase)
  container.registerSingleton<SendAuditLogUseCase>(APPLICATION_TOKENS.SendAuditLogUseCase, SendAuditLogUseCase)
  container.registerSingleton<SendEmbedMessageUseCase>(APPLICATION_TOKENS.SendEmbedMessageUseCase, SendEmbedMessageUseCase)
  container.registerSingleton<BanUserUseCase>(APPLICATION_TOKENS.BanUserUseCase, BanUserUseCase)
  container.registerSingleton<TriggerAutoBanVoteUseCase>(APPLICATION_TOKENS.TriggerAutoBanVoteUseCase, TriggerAutoBanVoteUseCase)
  container.registerSingleton<ProcessAutoBanVoteUseCase>(APPLICATION_TOKENS.ProcessAutoBanVoteUseCase, ProcessAutoBanVoteUseCase)
  container.registerSingleton<RemoveMessageAuditUseCase>(APPLICATION_TOKENS.RemoveMessageAuditUseCase, RemoveMessageAuditUseCase)
  container.registerSingleton<RegisterRecruitmentUseCase>(APPLICATION_TOKENS.RegisterRecruitmentUseCase, RegisterRecruitmentUseCase)
  container.registerSingleton<GetTopRecruitersUseCase>(APPLICATION_TOKENS.GetTopRecruitersUseCase, GetTopRecruitersUseCase)

  container.registerInstance<Client>(TOKENS.DiscordClient, client)
}
