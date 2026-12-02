export const NOTE_FONTS = [
  ['default', 'System default', ''],
  ['arial', 'Arial', 'Arial, sans-serif'],
  ['georgia', 'Georgia', 'Georgia, serif'],
  ['times', 'Times New Roman', '"Times New Roman", serif'],
  ['verdana', 'Verdana', 'Verdana, sans-serif'],
  ['courier', 'Courier New', '"Courier New", monospace'],
] as const;

export type NoteFont = typeof NOTE_FONTS[number][0];
export const noteFont = (value: unknown): NoteFont => NOTE_FONTS.find(([key]) => key === value)?.[0] ?? 'default';
export const noteFontFamily = (value: unknown) => NOTE_FONTS.find(([key]) => key === value)?.[2] || undefined;
