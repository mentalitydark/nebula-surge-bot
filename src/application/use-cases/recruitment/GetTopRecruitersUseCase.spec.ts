import 'reflect-metadata'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { RecruitmentReaderInterface, RecruitmentSummaryDto } from '@/application/contracts'

import { RecruiterRankingEntry } from '@/domain/entities'
import { NotFoundException } from '@/domain/errors'
import { RecruitmentPeriod, UserId } from '@/domain/value-objects'

import { GetTopRecruitersUseCase } from './GetTopRecruitersUseCase'

describe('GetTopRecruitersUseCase', () => {
  let recruitmentReaderProvider: RecruitmentReaderInterface
  let sut: GetTopRecruitersUseCase

  const guildId = '111222333444555666'
  const recruitmentPeriod = RecruitmentPeriod.from(3, 2025)

  const createSummary = (recruiterId: string, isoDate: string): RecruitmentSummaryDto => ({
    recruiterId: UserId.create(recruiterId),
    createdAt: new Date(isoDate)
  })

  beforeEach(() => {
    recruitmentReaderProvider = {
      listByPeriod: vi.fn().mockResolvedValue([])
    }
    sut = new GetTopRecruitersUseCase(recruitmentReaderProvider)
  })

  it('deve chamar listByPeriod exatamente com guildId e recruitmentPeriod', async () => {
    await sut.execute({ guildId, recruitmentPeriod })

    expect(recruitmentReaderProvider.listByPeriod).toHaveBeenCalledTimes(1)
    expect(recruitmentReaderProvider.listByPeriod).toHaveBeenCalledWith(guildId, recruitmentPeriod)
  })

  it('deve retornar array vazio quando listByPeriod retornar lista vazia', async () => {
    vi.mocked(recruitmentReaderProvider.listByPeriod).mockResolvedValueOnce([])

    const result = await sut.execute({ guildId, recruitmentPeriod })

    expect(result).toEqual([])
  })

  it('deve agregar múltiplos registros de vários recrutadores e ordenar de forma decrescente por totalRecruits', async () => {
    const records: RecruitmentSummaryDto[] = [
      createSummary('200000000000000002', '2025-03-02T10:00:00.000Z'),
      createSummary('100000000000000001', '2025-03-03T10:00:00.000Z'),
      createSummary('300000000000000003', '2025-03-04T10:00:00.000Z'),
      createSummary('200000000000000002', '2025-03-05T10:00:00.000Z'),
      createSummary('200000000000000002', '2025-03-06T10:00:00.000Z'),
      createSummary('100000000000000001', '2025-03-07T10:00:00.000Z')
    ]
    vi.mocked(recruitmentReaderProvider.listByPeriod).mockResolvedValueOnce(records)

    const result = await sut.execute({ guildId, recruitmentPeriod })

    expect(result).toHaveLength(3)
    for (const entry of result) {
      expect(entry).toBeInstanceOf(RecruiterRankingEntry)
    }

    expect(result.map(entry => ({
      recruiterId: entry.recruiterId.getValue(),
      totalRecruits: entry.totalRecruits
    }))).toEqual([
      { recruiterId: '200000000000000002', totalRecruits: 3 },
      { recruiterId: '100000000000000001', totalRecruits: 2 },
      { recruiterId: '300000000000000003', totalRecruits: 1 }
    ])
  })

  it('deve desempatar de forma determinística por recruiterId crescente via localeCompare independente da ordem de entrada', async () => {
    const recordsForwardOrder: RecruitmentSummaryDto[] = [
      createSummary('100000000000000003', '2025-03-01T10:00:00.000Z'),
      createSummary('100000000000000001', '2025-03-02T10:00:00.000Z'),
      createSummary('100000000000000002', '2025-03-03T10:00:00.000Z'),
      createSummary('100000000000000003', '2025-03-04T10:00:00.000Z'),
      createSummary('100000000000000001', '2025-03-05T10:00:00.000Z'),
      createSummary('100000000000000002', '2025-03-06T10:00:00.000Z')
    ]
    const recordsReversedOrder = [...recordsForwardOrder].reverse()

    vi.mocked(recruitmentReaderProvider.listByPeriod)
      .mockResolvedValueOnce(recordsForwardOrder)
      .mockResolvedValueOnce(recordsReversedOrder)

    const resultForward = await sut.execute({ guildId, recruitmentPeriod })
    const resultReversed = await sut.execute({ guildId, recruitmentPeriod })

    const expectedOrder = [
      { recruiterId: '100000000000000001', totalRecruits: 2 },
      { recruiterId: '100000000000000002', totalRecruits: 2 },
      { recruiterId: '100000000000000003', totalRecruits: 2 }
    ]

    expect(resultForward.map(entry => ({
      recruiterId: entry.recruiterId.getValue(),
      totalRecruits: entry.totalRecruits
    }))).toEqual(expectedOrder)

    expect(resultReversed.map(entry => ({
      recruiterId: entry.recruiterId.getValue(),
      totalRecruits: entry.totalRecruits
    }))).toEqual(expectedOrder)
  })

  it('deve propagar erro lançado pelo recruitmentReaderProvider.listByPeriod', async () => {
    const expectedError = new NotFoundException('Canal de recrutamento não encontrado')
    vi.mocked(recruitmentReaderProvider.listByPeriod).mockRejectedValueOnce(expectedError)

    await expect(sut.execute({ guildId, recruitmentPeriod })).rejects.toThrow(expectedError)
  })
})
