import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RecruitmentWriterInterface } from '@/application/contracts'

import { RecruitmentRecord } from '@/domain/entities'
import { InvalidArgumentException, InvalidDateException, NotFoundException } from '@/domain/errors'
import { Image, Platform, UserId } from '@/domain/value-objects'

import { RegisterRecruitmentUseCase, type RegisterRecruitmentUseCaseInput } from './RegisterRecruitmentUseCase'

describe('RegisterRecruitmentUseCase', () => {
  let recruitmentWriterProvider: RecruitmentWriterInterface
  let sut: RegisterRecruitmentUseCase

  const createValidScreenshot = (): Image => new Image(
    'https://cdn.discordapp.com/attachments/1/2/proof.png',
    'image/png',
    2048,
    'proof.png'
  )

  const createValidInput = (
    overrides?: Partial<RegisterRecruitmentUseCaseInput>
  ): RegisterRecruitmentUseCaseInput => ({
    guildId: '111222333444555666',
    recruiterId: UserId.create('100000000000000001'),
    invitedUserId: UserId.create('200000000000000002'),
    inGameNick: 'TennoPrime',
    platforms: [Platform.PC, Platform.PLAY_STATION],
    screenshot: createValidScreenshot(),
    createdAt: new Date('2025-03-15T12:00:00.000Z'),
    ...overrides
  })

  beforeEach(() => {
    recruitmentWriterProvider = {
      write: vi.fn().mockResolvedValue(undefined)
    }
    sut = new RegisterRecruitmentUseCase(recruitmentWriterProvider)
  })

  it('deve registrar um recrutamento completo e chamar o writer uma única vez com o RecruitmentRecord montado', async () => {
    const input = createValidInput()

    await sut.execute(input)

    expect(recruitmentWriterProvider.write).toHaveBeenCalledTimes(1)

    const [guildIdArg, recordArg] = vi.mocked(recruitmentWriterProvider.write).mock.calls[0]

    expect(guildIdArg).toBe(input.guildId)
    expect(recordArg).toBeInstanceOf(RecruitmentRecord)
    expect(recordArg.recruiterId.getValue()).toBe('100000000000000001')
    expect(recordArg.invitedUserId?.getValue()).toBe('200000000000000002')
    expect(recordArg.inGameNick).toBe('TennoPrime')
    expect(recordArg.platforms).toEqual([Platform.PC, Platform.PLAY_STATION])
    expect(recordArg.screenshot).toBe(input.screenshot)
    expect(recordArg.createdAt).toEqual(input.createdAt)
  })

  it('deve aceitar registro sem invitedUserId e repassar record.invitedUserId como undefined', async () => {
    const input = createValidInput({ invitedUserId: undefined })

    await sut.execute(input)

    expect(recruitmentWriterProvider.write).toHaveBeenCalledTimes(1)

    const [guildIdArg, recordArg] = vi.mocked(recruitmentWriterProvider.write).mock.calls[0]

    expect(guildIdArg).toBe(input.guildId)
    expect(recordArg).toBeInstanceOf(RecruitmentRecord)
    expect(recordArg.invitedUserId).toBeUndefined()
    expect(recordArg.inGameNick).toBe('TennoPrime')
  })

  it('deve usar a data atual quando createdAt não for informado', async () => {
    const beforeExecution = Date.now()
    const input = createValidInput({ createdAt: undefined })

    await sut.execute(input)

    const afterExecution = Date.now()
    const [, recordArg] = vi.mocked(recruitmentWriterProvider.write).mock.calls[0]

    expect(recordArg.createdAt).toBeInstanceOf(Date)
    expect(recordArg.createdAt.getTime()).toBeGreaterThanOrEqual(beforeExecution)
    expect(recordArg.createdAt.getTime()).toBeLessThanOrEqual(afterExecution)
  })

  it('deve rejeitar com InvalidArgumentException quando inGameNick estiver vazio e não chamar o writer', async () => {
    const input = createValidInput({ inGameNick: '' })

    await expect(sut.execute(input)).rejects.toThrow(InvalidArgumentException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve rejeitar com InvalidArgumentException quando inGameNick contiver apenas espaços e não chamar o writer', async () => {
    const input = createValidInput({ inGameNick: '    ' })

    await expect(sut.execute(input)).rejects.toThrow(InvalidArgumentException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve rejeitar com InvalidArgumentException quando platforms estiver vazio e não chamar o writer', async () => {
    const input = createValidInput({ platforms: [] })

    await expect(sut.execute(input)).rejects.toThrow(InvalidArgumentException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve rejeitar com InvalidDateException quando createdAt estiver no futuro e não chamar o writer', async () => {
    const futureDate = new Date(Date.now() + 60_000)
    const input = createValidInput({ createdAt: futureDate })

    await expect(sut.execute(input)).rejects.toThrow(InvalidDateException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve rejeitar com InvalidDateException quando createdAt for inválido e não chamar o writer', async () => {
    const input = createValidInput({ createdAt: new Date('invalid-date') })

    await expect(sut.execute(input)).rejects.toThrow(InvalidDateException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve rejeitar com InvalidArgumentException quando o recrutador informar a si mesmo como convidado e não chamar o writer', async () => {
    const input = createValidInput({
      recruiterId: UserId.create('100000000000000001'),
      invitedUserId: UserId.create('100000000000000001')
    })

    await expect(sut.execute(input)).rejects.toThrow(InvalidArgumentException)
    expect(recruitmentWriterProvider.write).not.toHaveBeenCalled()
  })

  it('deve propagar erro lançado pelo recruitmentWriterProvider.write', async () => {
    const expectedError = new NotFoundException('Canal de recrutamento não encontrado')
    vi.mocked(recruitmentWriterProvider.write).mockRejectedValueOnce(expectedError)

    await expect(sut.execute(createValidInput())).rejects.toThrow(expectedError)
    expect(recruitmentWriterProvider.write).toHaveBeenCalledTimes(1)
  })
})
