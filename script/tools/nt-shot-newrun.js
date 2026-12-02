// desktop-shell acceptance (R2): an NT_EVAL that starts a real run from the title as a guest —
// 新游戏 → 游客 → the dice for each name → a pronoun → 开始 — and waits until the run is on screen,
// so the shell writes a real save to disk. Used by script/tools/nt-shot.sh with a fixed NT_USERDATA.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await sleep(150); } return null; };
const click = async (sel) => { const el = await until(() => { const e = document.querySelector(sel); return e && !e.disabled ? e : null; }); if (!el) throw new Error("not found: " + sel); el.click(); await sleep(400); };
await click('[data-action="title-new"]');
if (document.querySelector('[data-action="auth-guest"]')) await click('[data-action="auth-guest"]');
for (const q of ["login", "nick", "bossCalls", "calledBy"]) await click(`[data-action="title-dice"][data-q="${q}"]`);
await click('[data-action="title-pronoun"]');
await click('[data-action="title-start"]');
const inRun = await until(() => document.querySelector(".stage.room"), 30000);
await sleep(1500);
console.log("NEWRUN " + (inRun ? "in run: " + inRun.className : "never reached the run") + " · saved keys: " + Object.keys(localStorage).filter((k) => k.startsWith("nt_")).join(","));
