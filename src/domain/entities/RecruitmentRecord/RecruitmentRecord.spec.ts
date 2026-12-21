import { describe, beforeEach, it, expect } from "vitest";
import { Image, Platform, UserId } from "@/domain/value-objects";
import { RecruitmentRecord, RecruitmentRecordProps } from "./RecruitmentRecord";
import { InvalidArgumentException, InvalidDateException } from "@/domain/errors";

describe("RecruitmentRecord", () => {
  let recruitmentDto: RecruitmentRecordProps;

  beforeEach(() => {
    recruitmentDto = {
      recruiterId: UserId.create("123"),
      invitedUserId: UserId.create("456"),
      inGameNick: "TestNick",
      platforms: [Platform.PC],
      screenshot: new Image('https://cdn.pixabay.com/photo/2026/12/01/11/47/11-47-34-584_1280.jpg', 'image/png', 1),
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

  it("deve criar um registro de recrutamento sem invitedUserId", () => {
    recruitmentDto.invitedUserId = undefined;

    const recruitmentRecord = RecruitmentRecord.create(recruitmentDto);

    expect(recruitmentRecord).toBeInstanceOf(RecruitmentRecord);
    expect(recruitmentRecord.invitedUserId).toBeUndefined();
  });

  it("deve lançar um erro se as plataformas estiverem vazias", () => {
    recruitmentDto.platforms = [];

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);
  });

  it("deve lançar um erro se o nickname do jogo estiver vazio", () => {
    recruitmentDto.inGameNick = "";
    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);

    recruitmentDto.inGameNick = "   ";
    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);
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
    recruitmentDto.recruiterId = undefined as unknown as UserId;

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);
  });

  it("deve lançar um erro se o screenshot não for fornecido", () => {
    recruitmentDto.screenshot = undefined as unknown as Image;

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);
  });

  it("deve lançar um erro se o recrutador informar a si mesmo como convidado", () => {
    recruitmentDto.invitedUserId = UserId.create("123");

    expect(() => RecruitmentRecord.create(recruitmentDto)).toThrow(InvalidArgumentException);
  });

  it("deve criar um registro de recrutamento válido com a data atual", () => {
    recruitmentDto.createdAt = undefined;

    const recruitmentRecord = RecruitmentRecord.create(recruitmentDto);

    expect(recruitmentRecord).toBeInstanceOf(RecruitmentRecord);
    expect(recruitmentRecord.createdAt).toBeInstanceOf(Date);
  })

});