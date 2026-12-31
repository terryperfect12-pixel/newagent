// รุ่นเว็บสาธารณะ: ดูผลอย่างเดียว ไม่มีคีย์และไม่เรียก AI ผลมาจาก seed.json และข้อมูลเดิมในเบราว์เซอร์นี้
"use strict";
(() => {
// เปิดลิงก์นี้แล้วเข้าหน้าที่โยนโจทย์และถามได้เลย หน้าดูผลอย่างเดียวอยู่ที่ ?view
if (!new URLSearchParams(location.search).has("view")) { document.documentElement.style.visibility = "hidden"; location.replace("https://claude.ai/artifact/9xf1EyaB7jzWuM9TrTdp11"); }
window.VIEW = true;
// ลบคีย์ที่รุ่นก่อนเคยจำไว้
try { localStorage.removeItem("newagent.key"); sessionStorage.removeItem("newagent.key"); localStorage.removeItem("na-brand"); } catch {}
const fail = (code, extra) => Object.assign(new Error(code), { code }, extra);

// ---------- ข้อมูลในเครื่อง ----------
const D = new Map(), subs = new Set();
let idb = null;
const bc = "BroadcastChannel" in window ? new BroadcastChannel("newagent") : null;
const fire = (c) => subs.forEach((s) => s.c === c && s.go());
const apply = (p, d) => { d === null ? D.delete(p) : D.set(p, d); fire(p.split("/")[0]); };
if (bc) bc.onmessage = (e) => e.data.forEach(([p, d]) => apply(p, d));
const open = () => new Promise((ok, no) => { const r = indexedDB.open("newagent", 1); r.onupgradeneeded = () => r.result.createObjectStore("docs"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const write = (list) => new Promise((ok, no) => {
  const t = idb.transaction("docs", "readwrite"), o = t.objectStore("docs");
  for (const [p, d] of list) d === null ? o.delete(p) : o.put(d, p);
  t.oncomplete = () => { list.forEach(([p, d]) => apply(p, d)); bc?.postMessage(list); ok(); };
  t.onerror = t.onabort = () => no(fail(t.error?.name === "QuotaExceededError" ? "quota_exceeded" : "unavailable"));
});
const load = () => new Promise((ok, no) => { const r = idb.transaction("docs").objectStore("docs").openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return ok(); D.set(c.key, c.value); c.continue(); }; r.onerror = () => no(r.error); });
const doc = (p) => ({ id: p.split("/")[1], set: (d) => write([[p, structuredClone(d)]]), update: async (d) => { if (!D.has(p)) throw fail("invalid_argument"); return write([[p, { ...D.get(p), ...structuredClone(d) }]]); }, delete: () => write([[p, null]]) });
const col = (c, o = {}) => ({
  doc: (id) => doc(c + "/" + (id || crypto.randomUUID())), orderBy: (f, d) => col(c, { ...o, f, d }), limit: (l) => col(c, { ...o, l }),
  onSnapshot(cb) {
    const s = { c, go: () => {
      const r = [...D].filter(([k]) => k.startsWith(c + "/"));
      if (o.f) r.sort((a, b) => (o.d === "desc" ? 1 : -1) * ((b[1][o.f] || 0) - (a[1][o.f] || 0)));
      cb({ docs: r.slice(0, o.l || r.length).map(([k, v]) => ({ id: k.slice(c.length + 1), data: () => structuredClone(v) })), metadata: { fromCache: false } });
    } };
    subs.add(s); setTimeout(s.go); return () => subs.delete(s);
  },
});
async function useDb() {
  idb = await open(); await load();
  navigator.storage?.persist?.().catch(() => {});
  const s = await fetch("seed.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  await write(Object.entries(s).filter(([p, d]) => !D.has(p) || (D.get(p).upd || 0) < (d.upd || 0))).catch(() => {});
  return { doc, collection: col };
}

window.claude = { use: async (n) => (n === "db" ? useDb() : n === "sample" ? Object.assign(async () => { throw fail("unavailable"); }, { limits: async () => null }) : null) };
})();
