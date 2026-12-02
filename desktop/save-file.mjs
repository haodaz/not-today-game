// Pure save-file logic, shared by the Electron main process (desktop/main.mjs) and its tests
// (tests/desktop-save.test.ts). No Electron, no fs here — just the rules for choosing a good save.
// The save on disk is one JSON object of { "nt_*": "<string>" } (the game's localStorage, mirrored).

/** `text` if it parses to a plain JSON object, else null (missing / damaged / not an object). */
export function validText(text) {
  if (typeof text !== "string") return null;
  try {
    const v = JSON.parse(text);
    if (v && typeof v === "object" && !Array.isArray(v)) return text;
  } catch {
    // not JSON
  }
  return null;
}

/**
 * The save text to use: the main file if it is a good object, else the backup, else null.
 * A damaged main file falls back to the backup; both damaged → null (a fresh start, never a crash).
 */
export function chooseSaveText(mainText, backupText) {
  return validText(mainText) ?? validText(backupText) ?? null;
}
