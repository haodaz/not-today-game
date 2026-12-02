// Types for desktop/save-file.mjs so a .ts test (tests/desktop-save.test.ts) can import it.
export function validText(text: unknown): string | null;
export function chooseSaveText(mainText: string | null, backupText: string | null): string | null;
