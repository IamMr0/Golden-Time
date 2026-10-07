// Shared by the server page and the client calculator; must not live in a
// 'use client' file, or the server only sees a client reference.
export const CALCULATOR_TABS = ['wake', 'bed', 'now', 'late'] as const;
export type CalculatorTab = (typeof CALCULATOR_TABS)[number];

export function parseTab(value: unknown): CalculatorTab {
  return (CALCULATOR_TABS as readonly unknown[]).includes(value) ? (value as CalculatorTab) : 'wake';
}
