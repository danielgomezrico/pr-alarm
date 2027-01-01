export const group = (found: RegExpExecArray | null, at: number): string => found?.[at] ?? "";

export const rowAt = (rows: readonly string[], at: number): string => rows[at] ?? "";
