// Sandboxed preload: the only bridge between the game page and the machine. It exposes the save file,
// and nothing else, so the page never gets Node or the file system. Absent in the web build, where the
// game's save module falls back to localStorage alone (desktop-shell R2).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("ntDesktop", {
  save: {
    /** The save file's text, or null when there is none yet (synchronous: the game reads it while booting). */
    read: () => ipcRenderer.sendSync("nt-save:read"),
    write: (text) => ipcRenderer.send("nt-save:write", String(text)),
  },
});
