import { describe, beforeEach, it, expect } from "vitest";
import { Image, Platform, UserId } from "@/domain/value-objects";
import { RecruitmentRecord, RecruitmentRecordProps } from "./RecruitmentRecord";
import { InvalidDateException } from "@/domain/errors";

describe("RecruitmentRecord", () => {
  let recruitmentDto: RecruitmentRecordProps;

  beforeEach(() => {
    recruitmentDto = {
      recruiterId: UserId.create("123"),
      invitedUserId: UserId.create("456"),
      inGameNick: "TestNick",
      platforms: [Platform.PC],
      screenshot: {} as Image,
      createdAt: new Date(),
    };
  });

  it("deve criar um registro de recrutamento", () => {
    const recruitmentRecord = RecruitmentRecord.create(recruitmentDto);

    expect(recruitmentRecord).toBeInstanceOf(RecruitmentRecord);

    expect(recruitmentRecord.recruiterId).toEqual(recruitmentDto.recruiterId);
    expect(recruitmentRecord.invitedUserId).toEqual(recruitmentDto.invitedUserId);
    expect(recruitmentRecord.inGameNick).toEqual(recruitmentDto.inGameNick);
    expect(recruitmentRecord.platforms).toEqual(recruitmentDto.platforms);
    expect(recruitmentRecord.screenshot).toEqual(recruitmentDto.screenshot);
    expect(recruitmentRecord.createdAt).toEqual(recruitmentDto.createdAt);
  });

  it("deve lançar um erro se as plataformas estiverem vazias", () => {
    recruitmentDto.platforms = [];

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow("Plataformas não podem estar vazias");
  });

  it("deve lançar um erro se o nickname do jogo estiver vazio", () => {
    recruitmentDto.inGameNick = "";

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow("Nickname do jogo não pode estar vazio");
  });

  it("deve lançar um erro se a data de criação for inválida", () => {
    recruitmentDto.createdAt = new Date("invalid-date");
    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidDateException);

    recruitmentDto.createdAt = new Date(0);
    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidDateException);

    recruitmentDto.createdAt = new Date(Date.now() + 1000 * 60 * 60);
    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidDateException);
  });

  it("deve lançar um erro se o recrutador não for fornecido", () => {
    //@ts-ignore
    delete recruitmentDto.recruiterId;

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow("Recrutador não pode estar vazio");
  });

});