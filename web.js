// ทำให้ newagent ทำงานนอก claude.ai: ข้อมูลอยู่ใน IndexedDB ของเบราว์เซอร์นี้ และเรียก Claude API ตรงด้วยคีย์ของผู้ใช้เอง
"use strict";
(() => {
const MODEL = "claude-opus-5-6", API = "https://api.anthropic.com/v1/", KEY = "newagent.key", COLS = ["brands", "cases", "reports", "memory", "chats"];
const getKey = () => { try { return localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || ""; } catch { return ""; } };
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
  if (!D.size && !localStorage.getItem("newagent.seeded")) {
    const s = await fetch("seed.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    await write(Object.entries(s)); try { localStorage.setItem("newagent.seeded", "1"); } catch {}
  }
  // ตัวอย่างรุ่นแรกที่ยังไม่ถูกแก้ ให้ขยับเป็นแบบลำดับขั้น
  const k = "cases/sales-trend-2027", was = 1798711179827, own = [...D].filter(([p]) => p.startsWith("reports/sales-trend-2027~"));
  if (D.get(k)?.upd === was && own.every(([, v]) => v.upd === was && !v.qa?.length)) {
    const s = await fetch("seed.json", { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (s?.[k]) await write(Object.entries(s));
  }
  return { doc, collection: col };
}

// ---------- เรียก Claude ----------
const headers = (k) => ({ "content-type": "application/json", "x-api-key": k, "anthropic-version": "2026-10-21", "anthropic-beta": "server-side-fallback-2026-07-01", "anthropic-dangerous-direct-browser-access": "true" });
const codeOf = (st) => (st === 401 || st === 403 ? "bad_key" : st === 402 ? "no_credit" : st === 429 ? "rate_limited" : st === 413 ? "prompt_too_large" : st === 529 || st >= 500 ? "overloaded" : "bad_request");
async function httpFail(r) {
  const m = (await r.json().catch(() => null))?.error?.message || "";
  return fail(/credit balance/i.test(m) ? "no_credit" : /prompt is too long/i.test(m) ? "prompt_too_large" : codeOf(r.status), { detail: m });
}
const b64 = (b) => new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok({ type: "image", source: { type: "base64", media_type: b.type, data: f.result.split(",")[1] } }); f.onerror = no; f.readAsDataURL(b); });
// อ่านสตรีมหนึ่งรอบ คืนบล็อกครบพร้อมเหตุที่หยุด
async function turn(body, signal, onDelta) {
  const k = getKey(); if (!k) throw fail("no_key");
  const r = await fetch(API + "messages", { method: "POST", headers: headers(k), body: JSON.stringify(body), signal });
  if (!r.ok) throw await httpFail(r);
  const rd = r.body.getReader(), td = new TextDecoder(), blocks = [], raw = {};
  let buf = "", stop = "", end = false;
  for (;;) {
    const { done, value } = await rd.read(); if (done) break;
    buf += td.decode(value, { stream: true });
    let i; while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const e = JSON.parse(line.slice(5));
      if (e.type === "error") throw fail(e.error?.type === "rate_limit_error" ? "rate_limited" : "overloaded", { detail: e.error?.message });
      if (e.type === "content_block_start") { blocks[e.index] = { ...e.content_block }; if (e.content_block.type === "text" && e.content_block.text) onDelta(e.content_block.text); }
      else if (e.type === "content_block_delta") {
        const b = blocks[e.index], d = e.delta;
        if (d.type === "text_delta") { b.text += d.text; onDelta(d.text); }
        else if (d.type === "thinking_delta") b.thinking += d.thinking;
        else if (d.type === "signature_delta") b.signature = (b.signature || "") + d.signature;
        else if (d.type === "input_json_delta") raw[e.index] = (raw[e.index] || "") + d.partial_json;
      } else if (e.type === "message_delta") stop = e.delta.stop_reason || stop;
      else if (e.type === "message_stop") end = true;
    }
  }
  if (!end) throw fail("network");
  for (const i in raw) try { blocks[i].input = JSON.parse(raw[i]); } catch { blocks[i].input = {}; blocks[i].bad = true; }
  return { blocks: blocks.filter(Boolean), stop };
}
async function sample(input, o = {}) {
  let text = "";
  try {
    const messages = typeof input === "string" ? [{ role: "user", content: input }] : input.map((m) => ({ ...m }));
    if (o.images?.length) { const m = messages.at(-1); m.content = [...(await Promise.all(o.images.map(b64))), { type: "text", text: m.content }]; }
    const body = { model: MODEL, max_tokens: 64000, stream: true, thinking: { type: "adaptive" }, output_config: { effort: "medium" }, fallbacks: "default", messages };
    if (o.tools) body.tools = o.tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema }));
    for (let n = 0; n < 6; n++) {
      const { blocks, stop } = await turn(body, o.signal, (d) => { text += d; o.onText?.({ text }); });
      if (stop === "refusal") throw fail("refused");
      if (stop === "model_context_window_exceeded") throw fail("prompt_too_large");
      if (stop !== "tool_use") return { text };
      // ถ้ามีการสลับโมเดลกลางทาง ตัดบล็อกคิดและเครื่องมือที่อยู่ก่อนจุดสลับ
      const cut = blocks.map((b) => b.type).lastIndexOf("fallback");
      const keep = blocks.filter((b, i) => i >= cut || b.type === "text" || b.type === "fallback");
      const results = [];
      for (const b of keep) if (b.type === "tool_use") {
        let content, is_error = false; const t = o.tools?.find((x) => x.name === b.name);
        try { if (!t || b.bad) throw new Error("เรียกเครื่องมือไม่ถูกต้อง"); content = String(await t.execute(b.input)); } catch (e) { content = String(e.message); is_error = true; }
        results.push({ type: "tool_result", tool_use_id: b.id, content, is_error });
      }
      messages.push({ role: "assistant", content: keep.map(({ bad, ...b }) => b) }, { role: "user", content: results });
      if (text) text += "\n\n";
    }
    return { text };
  } catch (e) {
    if (e.name === "AbortError") throw fail("cancelled", { text });
    if (!e.code || typeof e.code !== "string") throw fail("network", { text, detail: e.message });
    if (e.code === "bad_key" || e.code === "no_key") setTimeout(() => panel(), 50);
    if (e.detail) console.warn("Claude API:", e.code, e.detail);
    e.text = e.code === "refused" ? "" : text; throw e;
  }
}
sample.json = async (input, o) => {
  const { text } = await sample(input, o), a = text.indexOf("{"), b = text.lastIndexOf("}");
  try { return JSON.parse(text.slice(a, b + 1)); } catch { throw fail("invalid_json"); }
};
sample.limits = async () => ({ tools: { maxCount: 9 }, images: { maxCount: 4 } });

// ---------- หน้าตั้งค่า ----------
const $ = (id) => document.getElementById(id);
const say = (t, bad) => { $("set-msg").textContent = t; $("set-msg").className = bad ? "err" : "s"; };
function paint() {
  const k = getKey();
  $("set-open").classList.toggle("lime", !k); $("set-open").textContent = k ? "ตั้งค่า" : "ใส่คีย์ AI";
  $("set-now").textContent = k ? "ใส่คีย์แล้ว ลงท้ายด้วย " + k.slice(-4) : "ยังไม่ได้ใส่คีย์ ดูงานเก่าได้ แต่ทีมยังทำงานใหม่ไม่ได้";
  $("set-out").hidden = !k;
}
function panel(msg) { paint(); say(msg || ""); if (!$("set").open) $("set").showModal(); }
window.needKey = () => { if (getKey()) return false; panel("ใส่คีย์ก่อน แล้วค่อยโยนโจทย์ครับ"); return true; };
async function saveKey(e) {
  e.preventDefault();
  const k = $("set-key").value.trim(); if (!k) return say("วางคีย์ในช่องก่อนครับ", true);
  if (!/^sk-ant-\S{20,}$/.test(k)) { $("set-key").value = ""; return say("นี่ไม่ใช่คีย์ Claude API คีย์จะขึ้นต้นด้วย sk-ant- ห้ามใส่รหัสผ่านในช่องนี้ครับ (ยังไม่ได้ส่งไปไหน)", true); }
  $("set-save").disabled = true; say("กำลังตรวจคีย์");
  try {
    const r = await fetch(API + "models/" + MODEL, { headers: headers(k) });
    if (!r.ok) throw await httpFail(r);
    localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
    ($("set-keep").checked ? localStorage : sessionStorage).setItem(KEY, k);
    $("set-key").value = ""; paint(); say("คีย์ใช้ได้ ปิดหน้านี้แล้วโยนโจทย์ได้เลยครับ");
  } catch (x) { say(x.code === "bad_key" ? "คีย์ไม่ถูกต้อง หรือไม่มีสิทธิ์ใช้งาน คัดลอกใหม่ทั้งบรรทัดครับ" : x.code ? "ตรวจคีย์ไม่ผ่าน: " + (x.detail || x.code) : "ต่ออินเทอร์เน็ตไม่ได้ ลองใหม่ครับ", true); }
  $("set-save").disabled = false;
}
function backup() {
  const u = URL.createObjectURL(new Blob([JSON.stringify({ app: "newagent", v: 1, docs: Object.fromEntries(D) })], { type: "application/json" })), a = document.createElement("a");
  a.href = u; a.download = "newagent-" + new Date().toISOString().slice(0, 10) + ".json"; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
  say("บันทึกไฟล์สำรองแล้ว ในไฟล์ไม่มีคีย์ AI ครับ");
}
async function restore(f) {
  try {
    const j = JSON.parse(await f.text()); if (j.app !== "newagent") throw 0;
    const l = Object.entries(j.docs).filter(([p, d]) => /^[a-z]+\/[\w~-]+$/.test(p) && COLS.includes(p.split("/")[0]) && d && typeof d === "object");
    await write(l); say(`นำเข้าแล้ว ${l.length} รายการ`);
  } catch (e) { say(e?.code === "quota_exceeded" ? "พื้นที่ในเครื่องเต็มครับ" : "ไฟล์นี้ไม่ใช่ไฟล์สำรองของ newagent ครับ", true); }
}
$("set-open").onclick = () => panel(); $("set-close").onclick = () => $("set").close(); $("set-form").onsubmit = saveKey;
$("set-out").onclick = () => { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); paint(); say("ลบคีย์ออกจากเครื่องนี้แล้ว"); };
$("set-exp").onclick = backup; $("set-imp").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) restore(f); };
paint();
window.claude = { use: async (n) => (n === "db" ? useDb() : n === "sample" ? sample : null) };
})();
