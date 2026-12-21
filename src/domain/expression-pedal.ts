export type ExpressionPedalMode = 0 | 1 | 2;

export interface ExpressionPedalCapabilities {
  assignmentLimit: 1 | 2 | 4;
  supportsAutoEngage: boolean;
  /** Every mode has banks A and B (the toe switch). */
  supportsBankSwitching: true;
}

/**
 * Lanes per bank as on the pedal: Classic 1, Auto-Engage 2 (plus off position and delay), Advanced 4.
 * Every bank (A = Pedal1, B = Pedal2) has its own lanes; the mode is shared by A and B.
 * Hidden assignments are kept when moving to a narrower mode.
 */
export function expressionPedalCapabilities(mode: ExpressionPedalMode): ExpressionPedalCapabilities {
  if (mode === 1) return { assignmentLimit: 4, supportsAutoEngage: false, supportsBankSwitching: true };
  if (mode === 2) return { assignmentLimit: 2, supportsAutoEngage: true, supportsBankSwitching: true };
  return { assignmentLimit: 1, supportsAutoEngage: false, supportsBankSwitching: true };
}
