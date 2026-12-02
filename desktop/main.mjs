// Desktop shell: runs NOT TODAY as its own window instead of a browser tab (desktop-shell spec).
//   npm run desktop        -> production build served from dist/ through the app:// scheme
//   npm run desktop:dev    -> loads the Vite dev server (NT_DEV_URL) for hot reload and ?day=N jumps
// The save is a JSON file in the user-data folder (the handlers below); Steam Auto-Cloud can sync that
// folder with no code. No Steamworks yet. The web build is untouched: it never loads this file.
import { app, BrowserWindow, ipcMain, Menu, net, protocol } from "electron";
import fs from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chooseSaveText } from "./save-file.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDir = join(root, "dist");
const devUrl = process.env.NT_DEV_URL;
// A dev jump (`?day=12&view=door`), dev builds only; the shell passes it straight through.
const rawQuery = process.env.NT_QUERY ?? "";
const startQuery = rawQuery ? (rawQuery.startsWith("?") ? rawQuery : `?${rawQuery}`) : "";
// Self-check: `NT_SHOT=<file>` saves one frame once the page is ready, then quits (acceptance.md).
const shotPath = process.env.NT_SHOT;
// With NT_SHOT: `NT_EVAL` is JavaScript awaited in the page before the frame; the run uses a throwaway
// user-data folder so an automated check never touches a real save (NT_USERDATA pins it for a restart test).
const shotEval = process.env.NT_EVAL;
if (process.env.NT_USERDATA) app.setPath("userData", process.env.NT_USERDATA);
else if (shotPath) app.setPath("userData", join(app.getPath("temp"), `nt-check-${process.pid}`));

// The game requests assets with absolute paths (/room/…, /npc/…, /room3d/index.html in an iframe),
// which file:// cannot resolve, so the packaged build is served from a privileged scheme rooted at dist/.
protocol.registerSchemesAsPrivileged([
  { scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// The save lives at <userData>/save/not-today-save.json. Writes go to a temp file that then replaces
// the save, and the previous save is kept as not-today-save.bak.json, so a crash mid-write never loses
// progress. Reads fall back to the backup when the main file is missing or damaged (desktop-shell R2).
const saveDir = () => join(app.getPath("userData"), "save");
const savePath = () => join(saveDir(), "not-today-save.json");
const backupPath = () => join(saveDir(), "not-today-save.bak.json");

const readFileOrNull = (p) => {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return null;
  }
};

function readSaveFile() {
  return chooseSaveText(readFileOrNull(savePath()), readFileOrNull(backupPath()));
}

function writeSaveFile(text) {
  if (chooseSaveText(text, null) === null) return; // never write a damaged save over a good one
  try {
    fs.mkdirSync(saveDir(), { recursive: true });
    const tmp = `${savePath()}.tmp`;
    fs.writeFileSync(tmp, text, "utf8");
    if (fs.existsSync(savePath())) fs.copyFileSync(savePath(), backupPath());
    fs.renameSync(tmp, savePath());
  } catch (err) {
    console.error("[nt] save failed", err);
  }
}

ipcMain.on("nt-save:read", (event) => { event.returnValue = readSaveFile(); });
ipcMain.on("nt-save:write", (_event, text) => writeSaveFile(String(text)));

// R4: a second instance focuses the first window instead of starting again (not while taking a shot).
const singleInstance = shotPath ? true : app.requestSingleInstanceLock();
if (!singleInstance) app.quit();

let mainWindow = null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 960,
    minHeight: 540,
    backgroundColor: "#0b0b0e",
    title: "NOT TODAY",
    icon: join(root, "public", "icon-512.png"),
    autoHideMenuBar: true,
    show: !shotPath,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: "no-user-gesture-required", // R1: audio plays without a click in the shell
      preload: join(root, "desktop", "preload.cjs"),
    },
  });
  mainWindow = win;

  // F11 or Alt+Enter toggles fullscreen, as players expect of a desktop game (R1).
  win.webContents.on("before-input-event", (event, input) => {
    if (input.type !== "keyDown") return;
    if (input.key === "F11" || (input.key === "Enter" && input.alt)) {
      win.setFullScreen(!win.isFullScreen());
      event.preventDefault();
    }
  });
  // The game is self-contained: never navigate away or open extra windows.
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("app://") && !(devUrl && url.startsWith(devUrl))) event.preventDefault();
  });

  // Self-check only: `NT_OFFLINE=1` cuts the window's network (navigator.onLine false, requests fail), to
  // look at the offline title (desktop-shell R3). The game's own files come through app://, not the network.
  // (session.enableNetworkEmulation cuts requests but leaves navigator.onLine true; the DevTools protocol's
  // offline condition sets both, as a machine with no connection does.)
  if (shotPath && process.env.NT_OFFLINE === "1") {
    win.webContents.session.enableNetworkEmulation({ offline: true });
    try {
      win.webContents.debugger.attach("1.3");
      void win.webContents.debugger.sendCommand("Network.enable").then(() => win.webContents.debugger.sendCommand("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: 0, uploadThroughput: 0 }));
    } catch (err) {
      console.error("[nt] offline emulation failed", err);
    }
  }

  win.loadURL(devUrl ? `${devUrl}/index.html${startQuery}` : `app://game/index.html${startQuery}`);

  if (shotPath) takeShot(win);
  return win;
}

// One frame once the page is ready — the root has content, every image has loaded, the fonts are in,
// and an entrance beat has settled — then quit. A void frame (a failed image) is what acceptance.md forbids.
function takeShot(win) {
  // the page's own console during a check (an NT_EVAL can report what it found); failed loads are named
  win.webContents.on("console-message", (e, _level, message) => console.log(`[nt:page] ${e?.message ?? message ?? ""}`));
  win.webContents.session.webRequest.onErrorOccurred((d) => console.log(`[nt] request failed ${d.url} ${d.error}`));
  win.webContents.once("did-finish-load", async () => {
    try {
      const ready = `new Promise((res) => {
        const start = Date.now();
        const t = setInterval(() => {
          const app = document.getElementById("app");
          const imgs = [...document.images];
          const imgsOk = imgs.every((i) => i.complete && i.naturalWidth > 0);
          // a shown 3D room frame must have said ready (the game then posts its view to it)
          const room = document.querySelector(".outside-host.room:not(.hidden) iframe.room3d");
          const roomOk = !room || room.classList.contains("ready");
          const ready = app && app.childElementCount > 0 && imgsOk && roomOk;
          if (ready || Date.now() - start > 20000) { clearInterval(t); res(ready ? "ready" : "timeout"); }
        }, 100);
      })`;
      const status = await win.webContents.executeJavaScript(ready);
      await win.webContents.executeJavaScript("document.fonts ? document.fonts.ready.then(() => true) : true");
      if (shotEval) await win.webContents.executeJavaScript(`(async () => { ${shotEval} })()`, true);
      await new Promise((r) => setTimeout(r, 1400)); // let any entrance beat finish
      // acceptance.md: one JPEG frame, 1600 px wide, under 200 KB (a Retina capture is 2x)
      const raw = await win.webContents.capturePage();
      const image = raw.getSize().width > 1600 ? raw.resize({ width: 1600, quality: "best" }) : raw;
      let quality = 82;
      let buf = image.toJPEG(quality);
      while (buf.length > 200 * 1024 && quality > 30) buf = image.toJPEG((quality -= 10));
      fs.writeFileSync(shotPath, buf);
      console.log(`[nt] shot ${shotPath} (${status}, ${buf.length} bytes, q${quality})`);
    } catch (err) {
      console.error("[nt] shot failed", err);
    } finally {
      app.quit();
    }
  });
}

app.on("second-instance", () => {
  if (!mainWindow) return;
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.focus();
});

app.whenReady().then(() => {
  // No menu bar on Windows/Linux; macOS keeps the standard app menu (with Quit) that Electron sets.
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  protocol.handle("app", (request) => {
    const { pathname } = new URL(request.url);
    const filePath = normalize(join(distDir, decodeURIComponent(pathname)));
    if (!filePath.startsWith(distDir)) return new Response("forbidden", { status: 403 });
    return net.fetch(pathToFileURL(filePath).toString());
  });
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => app.quit());
