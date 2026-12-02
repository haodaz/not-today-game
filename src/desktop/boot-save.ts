// desktop-shell R2: run this before anything reads localStorage — it seeds the disk save into
// localStorage (in the shell) so the game boots from the file, then mirrors changes back. In the web
// build there is no bridge and this does nothing. Imported first in src/main.ts (a side effect).
import { desktopBridge, installDesktopSave } from "./save-bridge";

try {
  if (typeof window !== "undefined" && typeof localStorage !== "undefined") {
    installDesktopSave(localStorage, desktopBridge());
  }
} catch {
  // never let the shell bridge keep the game from starting
}
