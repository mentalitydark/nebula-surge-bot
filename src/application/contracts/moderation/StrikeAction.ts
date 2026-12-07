
import type { StrikeActionType } from './StrikeActionType'
import type { StrikeLevelDto } from './StrikeConfigInterface'

export type StrikeAction =
  | { readonly action: StrikeActionType.ADDED; readonly currentLevel: StrikeLevelDto | null; readonly newLevel: StrikeLevelDto }
  | { readonly action: StrikeActionType.REMOVED; readonly currentLevel: StrikeLevelDto; readonly newLevel: StrikeLevelDto | null }
  | { readonly action: StrikeActionType.BANNED }
  | { readonly action: StrikeActionType.NOTHING }
