import { InvalidArgumentException } from '@/domain/errors'

export class Platform {
  public static readonly PC = new Platform('PC', 'pc')
  public static readonly PLAY_STATION = new Platform('PlayStation', 'ps')
  public static readonly XBOX = new Platform('Xbox', 'xbox')
  public static readonly SWITCH = new Platform('Switch', 'switch')
  public static readonly MOBILE = new Platform('Mobile', 'mobile')

  private constructor(
    public readonly name: string,
    public readonly value: string
  ) { }

  public static all(): Platform[] {
    return [
      Platform.PC,
      Platform.PLAY_STATION,
      Platform.XBOX,
      Platform.SWITCH,
      Platform.MOBILE
    ]
  }

  public static fromValue(value: string): Platform {
    const platform = Platform.all().find(platform => platform.value === value)

    if (!platform) {
      throw new InvalidArgumentException(`Plataforma não encontrada para o código: ${value}`)
    }

    return platform
  }

  public static fromValues(values: string[]): Platform[] {
    if (values.length === 0) {
      throw new InvalidArgumentException('Array de valores não pode estar vazio')
    }

    return Array.from(new Set(values)).map(value => Platform.fromValue(value))
  }
}
