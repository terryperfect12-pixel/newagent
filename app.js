{
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
const team = (id) => TEAMS.find((t) => t.id === id);
const now = () => Date.now();
const when = (t) => new Date(t).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const cut = (s, n) => (s.length > n ? s.slice(0, n) + "…" : s);
// ผลเช็ค: ชื่อ, สัญลักษณ์
const VER = { ok: ["ปกติ", "✓"], watch: ["ต้องจับตา", "!"], bad: ["มีปัญหา", "✕"], unk: ["ข้อมูลไม่พอ", "?"] };
const STALE = 8 * 60e3, MAX_FILE = 30000;
const COLORS = ["#c4472a", "#b8336a", "#6b52c8", "#a5491d", "#c03a4c", "#93409f", "#2566b4", "#1a7463", "#2f6f9f", "#4b5bc4", "#8a5a14", "#4d7327", "#7a5420", "#a63d7c", "#3f5f8a"];
const color = (t) => COLORS[TEAMS.indexOf(t) % COLORS.length];

let db = null, sample = null, canTools = false, imgLim = null, loaded = false, failed = false;
const S = { brand: "", brands: [], edit: "", cases: [], reports: [], memory: [], chats: {}, live: {}, ctl: {}, run: {}, draft: {}, att: { home: [], case: [] }, imgs: {}, who: "ceo", sel: {}, filter: "open", anim: false };

// แบรนด์ที่เลือกอยู่ ว่าง = เรื่องรวมของเอเจนซี่
try { S.brand = localStorage.getItem("na-brand") || ""; } catch {}
const brandOf = (id) => S.brands.find((b) => b.id === id);
const bname = (id) => (id ? brandOf(id)?.name || "แบรนด์ที่ลบแล้ว" : "เรื่องรวมเอเจนซี่");
const ck = (t) => (S.brand ? S.brand + "~" : "") + t.id;
const inBrand = (x) => !S.brand || x.brand === S.brand;
const rep = (cid, tid) => S.reports.find((r) => r.id === cid + "~" + tid);
// คนที่ทำโจทย์นี้ เรียงตามสาย หัวหน้าสายเข้ามากรองเสมอเมื่อมีลูกทีมในสายต้องเช็ค
function reps(c) {
  const on = (m) => m.level === "owner" || m.level === "part", mk = (m) => ({ m, t: team(m.team), r: rep(c.id, m.team) });
  if (!c.tier) return c.map.filter(on).map(mk).filter((x) => x.t);
  const out = [];
  for (const l of LINES) {
    const g = (id) => c.map.find((m) => m.team === id) || { team: id, level: "none", part: "", why: "" }, k = l.team.map(g).filter(on), h = g(l.head);
    if (on(h)) out.push(h); else if (k.length) out.push({ ...h, level: "lead", part: "กรองงานของ" + k.map((m) => team(m.team).name.replace(/ \(.*/, "")).join(" และ ") + " ก่อนส่งให้ CEO", why: "เป็นหัวหน้า" + l.name });
    out.push(...k);
  }
  return out.map(mk);
}
function setBrand(id) { S.brand = id; try { localStorage.setItem("na-brand", id); } catch {} drawBrand(); draw(true); }
function drawBrand() {
  if (loaded && S.brand && !brandOf(S.brand)) S.brand = "";
  $("brand").innerHTML = '<option value="">ทุกแบรนด์</option>' + S.brands.map((b) => `<option value="${esc(b.id)}" ${b.id === S.brand ? "selected" : ""}>${esc(b.name)}</option>`).join("");
}

const PROPS = {
  chart: '<path d="M118 62V22h34v40z" fill="#fff"/><path d="m122 50 9-10 7 6 11-16" fill="none" stroke="#ff5533" stroke-width="3"/>',
  mega: '<path d="M120 40l24-14v32l-24-10z" fill="#ff5533"/><path d="M112 38h9v12h-9zM122 50l3 14h7l-3-12z" fill="#14162b"/>',
  target: '<circle cx="136" cy="40" r="19" fill="#ff5533"/><circle cx="136" cy="40" r="12" fill="#fff"/><circle cx="136" cy="40" r="5" fill="#ff5533"/>',
  palette: '<path d="M136 22c-28 0-26 36-4 36 8 0 2-9 9-9 24 0 17-27-5-27z" fill="#fff"/><g><circle cx="126" cy="34" r="4" fill="#2438d6"/><circle cx="137" cy="29" r="4" fill="#ff5533"/><circle cx="147" cy="36" r="4" fill="#ffd23f"/></g>',
  camera: '<path d="M116 30h26v20h-26zM142 37l13-7v20l-13-7z" fill="#14162b"/><circle cx="129" cy="40" r="6" fill="#a9d8ff"/><path d="m129 50-9 26m9-26 9 26" stroke="#14162b" stroke-width="3"/>',
  mic: '<circle cx="136" cy="42" r="22" fill="none" stroke="#fff" stroke-width="6"/><rect x="131" y="28" width="10" height="20" rx="5" fill="#14162b"/><path d="M136 48v28" stroke="#14162b" stroke-width="3"/>',
  cart: '<path d="M114 28h7l5 22h22l5-16h-29" fill="none" stroke="#14162b" stroke-width="4"/><circle cx="129" cy="58" r="4" fill="#ff5533"/><circle cx="146" cy="58" r="4" fill="#ff5533"/>',
  chat: '<path d="M116 22h36v22h-22l-8 9v-9h-6z" fill="#fff"/><path d="M123 30h22M123 36h14" stroke="#2438d6" stroke-width="3"/>',
  brief: '<rect x="120" y="22" width="32" height="40" rx="3" fill="#fff"/><path d="M129 18h14v8h-14z" fill="#ff5533"/><path d="M126 34h20M126 42h20M126 50h12" stroke="#2438d6" stroke-width="3"/>',
  bars: '<path d="M116 62V46h9v16zM129 62V34h9v28zM142 62V22h9v40z" fill="#2438d6"/>',
  bulb: '<circle cx="136" cy="36" r="15" fill="#ffd23f"/><path d="M130 50h12v9h-12z" fill="#14162b"/>',
  ship: '<path d="M112 48h46l-8 15h-30z" fill="#2438d6"/><path d="M120 34h12v13h-12z" fill="#ff5533"/><path d="M134 34h12v13h-12zM127 20h12v13h-12z" fill="#ffd23f"/>',
  box: '<path d="M116 54h22v22h-22zM139 54h22v22h-22zM127 31h22v22h-22z" fill="#c98b4e"/><path d="M125 54h4v8h-4zM148 54h4v8h-4zM136 31h4v8h-4z" fill="#fff"/>',
  coin: '<path d="M122 56h28v7h-28zM122 48h28v7h-28zM122 40h28v7h-28z" fill="#ffd23f" stroke="#14162b" stroke-width="1.5"/>',
  badge: '<path d="m128 14 8 12 8-12" fill="none" stroke="#2438d6" stroke-width="4"/><rect x="122" y="26" width="28" height="36" rx="3" fill="#fff"/><circle cx="136" cy="38" r="6" fill="#ff5533"/><path d="M127 54c2-10 16-10 18 0z" fill="#ff5533"/>',
  shield: '<path d="m136 20 18 6c0 20-6 30-18 37-12-7-18-17-18-37z" fill="#2438d6"/><path d="m128 40 6 7 11-14" fill="none" stroke="#fff" stroke-width="4"/>',
};
const HAIR = ['<path d="M56 38c-2-26 34-26 32 0-6-10-24-12-32 0z"/>', '<path d="M54 58c-4-48 40-48 36 0-6-4-4-20-8-22-8-2-16-2-20 0-4 4-2 18-8 22z"/>', '<path d="M57 36c-1-18 30-22 31-2-8-4-22-6-31 2z"/><circle cx="72" cy="15" r="7"/>'];
const SKIN = ["#f2bd94", "#d99a6c", "#fbd3b0"], SHIRT = ["#2438d6", "#ff5533", "#14162b", "#fff"];
function parts(t) {
  const i = TEAMS.indexOf(t), sk = SKIN[i % 3];
  return `<path d="M44 84c0-34 56-34 56 0z" fill="${SHIRT[(i * 3 + 1) % 4]}"/><g class="hd"><path d="M66 48h12v13H66z" fill="${sk}"/><circle cx="72" cy="38" r="15" fill="${sk}"/><g fill="#2a1a1c">${HAIR[i % 3]}</g><path d="M66 39v2M78 39v2M68 46q4 3 8 0" stroke="#2a1a1c" stroke-width="2" fill="none" stroke-linecap="round"/></g>`;
}
const face = (t) => `<svg class="av" style="background:${color(t)}" viewBox="44 8 56 56" aria-hidden="true">${parts(t)}</svg>`;
const hero = (t) => `<svg class="hero" viewBox="40 6 124 78" aria-hidden="true"><ellipse cx="96" cy="83" rx="54" ry="5" fill="#0003"/>${PROPS[t.prop]}${parts(t)}</svg>`;

// ---------- คำสั่งถึง AI ----------
const brandText = (br) => brandOf(br) ? `แบรนด์ของโจทย์นี้: ${brandOf(br).name}\n<brand>\n${brandOf(br).info || "(ยังไม่มีรายละเอียด)"}\n</brand>` : `โจทย์นี้ยังไม่ได้ผูกกับแบรนด์ใดแบรนด์หนึ่ง\nแบรนด์ที่ดูแลอยู่: ${S.brands.map((b) => b.name).join(", ") || "(ยังไม่ได้เพิ่ม)"}`;
function memText(id, br) {
  const m = S.memory.filter((x) => x.scope === "all" || x.scope === id || (br && x.scope === "brand:" + br)).slice(0, 100);
  return m.length ? m.map((x) => "- " + x.text).join("\n") : "(ยังไม่มี)";
}
const brain = (t, br) => `${COMPANY}

ตำแหน่งของคุณ: ${t.name}
เรื่องที่คุณรับผิดชอบ: ${t.own}
สิ่งที่คุณต้องเช็ค: ${t.look}
สัญญาณที่ต้องแจ้งทันที: ${t.flag}

ลำดับขั้น: หัวหน้า > CEO > หัวหน้าสาย > ลูกทีม ห้ามรายงานข้ามขั้น
${LINES.map((l) => `${team(l.head).name} เป็นหัวหน้า${l.name} ลูกทีมคือ ${l.team.map((x) => team(x).name).join(", ")}`).join("\n")}
${t.id === "ceo" ? "คุณรายงานตรงต่อหัวหน้า" : `คุณรายงานต่อ ${team(headOf(t.id) || "ceo").name}`}

${RULES}

วันนี้: ${new Date().toLocaleDateString("th-TH", { dateStyle: "full" })}
ตำแหน่งทั้งหมดและเรื่องที่รับผิดชอบ:
${TEAMS.map((x) => `${x.id} = ${x.name}: ${x.own}`).join("\n")}

${brandText(br)}

สิ่งที่หัวหน้า ให้จำ (ข้อบนใหม่กว่า):
${memText(t.id, br)}`;
const caseText = (c) => `<case>
${c.text}
</case>${(c.files || []).map((f) => `\n<file name="${f.name}">\n${f.text || "(ภาพ)"}\n</file>`).join("")}${c.imgs ? `\nสิ่งที่อ่านได้จากภาพแนบ:\n${c.imgs}` : ""}${(c.extra || []).map((e) => `\nข้อมูลเพิ่มจากหัวหน้า (${when(e.at)}):\n<more>\n${e.t}\n</more>`).join("")}`;

const ERR = { not_granted: "ยังไม่ได้อนุญาตให้หน้านี้ใช้ Claude รีเฟรชแล้วกดอนุญาตก่อนครับ", rate_limited: "ใช้งานถี่หรือโควตา Claude เต็ม พักสักครู่แล้วกดเช็คต่อครับ", session_expired: "หมดเวลาเข้าสู่ระบบ กรุณาเข้า Claude ใหม่ครับ", refused: "Claude ไม่รับโจทย์นี้ ลองปรับข้อความครับ", invalid_json: "แยกโจทย์ไม่สำเร็จ กดเช็คต่ออีกครั้งครับ", prompt_too_large: "ข้อมูลยาวเกินไป ลองตัดให้สั้นลงครับ", sampling_disabled: "บัญชีนี้ใช้ Claude ในหน้านี้ไม่ได้ครับ", image_rejected: "เปิดภาพนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG ครับ" };
const errText = (e) => ERR[e?.code] || "เชื่อมต่อ AI สะดุด กดเช็คต่ออีกครั้งครับ";
let noteT;
function note(msg, keep) {
  clearTimeout(noteT);
  $("note").hidden = !msg; $("note").firstElementChild.textContent = msg || "";
  if (msg && !keep) noteT = setTimeout(() => note(""), 8000);
}
function ready() {
  if (VIEW) { note("เว็บนี้ไว้ดูผลอย่างเดียว โยนโจทย์ได้ในลิงก์ Claude ครับ"); return false; }
  if (sample && db && loaded) return true;
  note(db && !loaded && !failed ? "กำลังโหลดข้อมูล รอสักครู่ครับ" : "ต้องเปิดหน้านี้ใน claude.ai และเข้าสู่ระบบ AI ถึงจะทำงานได้ครับ");
  return false;
}
async function save(path, data, how = "set") {
  try { await db.doc(path)[how](data); return true; }
  catch (e) { note(e.code === "quota_exceeded" ? "พื้นที่เก็บข้อมูลเต็ม ลบโจทย์เก่าก่อนครับ" : "บันทึกไม่สำเร็จ ลองใหม่อีกครั้งครับ"); return false; }
}
const newId = (c) => db.collection(c).doc().id;
const remember = (text, scope, by) => save("memory/" + newId("memory"), { text: cut(text, 1500), scope, by, at: now() });
// เรียก AI แบบสตรีม ผูกข้อความสดกับ key
async function ask(key, prompt, opt = {}) {
  const ctl = (S.ctl[key] = new AbortController()); S.live[key] = "";
  try { return await sample(prompt, { cache: false, signal: ctl.signal, ...opt, onText: ({ text }) => { S.live[key] = text; liveText(key, text); } }); }
  finally { delete S.ctl[key]; delete S.live[key]; }
}
const pics = (id) => (S.imgs[id]?.length ? { images: S.imgs[id] } : {});

// ---------- โยนโจทย์ ----------
async function throwCase(text) {
  if (!ready()) return;
  const id = newId("cases"), a = S.att.home, t = now();
  const c = { brand: S.brand, text, files: a.map((f) => ({ name: f.name, text: f.text || "" })), extra: [], imgs: "", title: cut(text.replace(/\s+/g, " "), 70), understand: "", map: [], missing: [], summary: "", status: "triage", round: 1, at: t, upd: t };
  if (!(await save("cases/" + id, c))) return;
  S.imgs[id] = a.filter((f) => f.blob).map((f) => f.blob);
  S.feat = id; S.att.home = []; S.draft.order = ""; $("order").value = ""; drawAtt("home");
  location.hash = "case-" + id;
  await triage({ id, ...c });
}
const put = (c, d) => { Object.assign(c, d, { upd: now() }); return save("cases/" + c.id, { ...d, upd: c.upd }, "update"); };
async function triage(c) {
  if (S.run[c.id]) return;
  S.run[c.id] = 1; draw();
  try {
    await put(c, { status: "triage" });
    const p = await sample.json(`${brain(team("ceo"), c.brand)}

โจทย์จากหัวหน้า:
${caseText(c)}

วิเคราะห์ว่าโจทย์นี้คืออะไร และเป็นหน้าที่ใครบ้าง ยังไม่ต้องตอบโจทย์
- ต้องมีเจ้าของเรื่อง (owner) 1 ตำแหน่ง คือคนที่รับผิดชอบหลักจริง ๆ ห้ามเป็น CEO ซึ่งมีหน้าที่แยกและสรุป เรื่องระดับบริหารให้เลือกหัวหน้าสายที่ใกล้ที่สุด
- part = มีส่วนที่ต้องเช็คจริง ไม่เกิน 5 ตำแหน่ง เลือกเท่าที่จำเป็น เรื่องเล็กมี 1-2 คนก็พอ
- หัวหน้าสายจะกรองงานของลูกทีมอยู่แล้ว ใส่ part ให้หัวหน้าสายเฉพาะเมื่อมีส่วนที่ต้องเช็คเองจริง ๆ
- minor = เกี่ยวเล็กน้อย ยังไม่ต้องเช็ค, none = ไม่เกี่ยว
- ใส่ครบทั้ง ${TEAMS.length} ตำแหน่ง ถ้า owner หรือ part ให้ part บอกชัดว่ารับผิดชอบเช็คส่วนไหนของโจทย์นี้ และ part ของแต่ละคนต้องไม่ซ้ำกัน
ตอบ JSON อย่างเดียว: {"title":"ชื่อโจทย์ไม่เกิน 10 คำ","understand":"โจทย์จริงคืออะไร 1-3 ประโยค ถ้าเป็นอาการของปัญหาอื่นให้บอก",${S.imgs[c.id]?.length ? '"images":"ถอดข้อความและตัวเลขทั้งหมดที่เห็นในภาพ และบรรยายภาพให้ละเอียดพอที่คนไม่เห็นภาพจะเช็คต่อได้",' : ""}${c.brand ? "" : `"brand":"รหัสแบรนด์ถ้าโจทย์ระบุแบรนด์เดียวชัดเจน ไม่งั้นใส่ค่าว่าง (${S.brands.map((b) => b.id + " = " + b.name.replace(/"/g, "")).join(", ")})",`}"map":[{"team":"รหัส","level":"owner|part|minor|none","part":"ส่วนที่ต้องเช็ค","why":"เหตุผลสั้น ๆ"}],"missing":["ข้อมูลที่ยังขาดและมีผลต่อคำตอบ ไม่เกิน 4 ข้อ"]}`, { cache: false, ...pics(c.id) });
    let own = 0, n = 0;
    const first = (Array.isArray(p?.map) ? p.map : []).find((x) => x?.level === "owner" && team(x.team))?.team;
    const got = Array.isArray(p?.map) ? p.map : [];
    const map0 = TEAMS.map((t) => {
      const m = got.find((x) => x?.team === t.id) || {};
      let level = ["owner", "part", "minor"].includes(m.level) ? m.level : "none";
      if (level === "owner" && (t.id !== first || own++)) level = "part";
      if (level === "part" && n++ >= 5) level = "minor";
      return { team: t.id, level, part: String(m.part || ""), why: String(m.why || "") };
    });
    if (!map0.some((m) => m.level !== "none")) throw { code: "invalid_json" };
    const map = tidy(map0);
    map.sort((a, b) => (b.level === "owner") - (a.level === "owner"));
    await put(c, { title: cut(String(p.title || c.title), 90), tier: 1, understand: String(p.understand || ""), imgs: String(p.images || c.imgs || ""), map, missing: (Array.isArray(p.missing) ? p.missing : []).slice(0, 4).map(String), brand: c.brand || (brandOf(p.brand) ? p.brand : "") });
    delete S.run[c.id];
    return checkAll(c, map.filter((m) => m.level === "owner" || m.level === "part").map((m) => m.team));
  } catch (e) { delete S.run[c.id]; note(errText(e)); await put(c, { status: "failed" }); draw(); }
}
// ---------- ลำดับขั้น: CEO > หัวหน้าสาย > ลูกทีม แล้วกรองกลับขึ้นมาทีละชั้น ----------
function sem(n) { let a = 0; const q = []; return async (f) => { if (a >= n) await new Promise((r) => q.push(r)); else a++; try { return await f(); } finally { const x = q.shift(); x ? x() : a--; } }; }
const stale = (c, x) => x.r?.status !== "done" || (x.r.round || 0) < c.round;
// CEO เป็นคนแยกและสรุป ไม่ลงไปเช็คเอง
function tidy(map) {
  const l = map.map((m) => (m.team === "ceo" && ["owner", "part"].includes(m.level) ? { ...m, level: "minor" } : m));
  if (!l.some((m) => m.level === "owner")) { const f = l.find((m) => m.level === "part") || l.find((m) => m.level === "minor" && m.team !== "ceo") || l.find((m) => m.team === "cmo"); f.level = "owner"; }
  return l;
}
async function checkAll(c, ids) {
  if (S.run[c.id]) return;
  S.run[c.id] = 1; await put(c, { status: "checking", ...(c.tier ? {} : { tier: 1, map: tidy(c.map) }) }); draw();
  const need = new Set([...ids, ...reps(c).filter((x) => stale(c, x)).map((x) => x.t.id)]), gate = sem(3);
  await Promise.all(LINES.map((l) => runLine(c, l, need, gate)));
  const heads = reps(c).filter((x) => isHead(x.t.id) && x.r?.status === "done");
  if (S.run[c.id] !== "stop" && heads.length) { await sumUp(c, heads); if (reps(c).some((x) => stale(c, x))) await put(c, { status: "failed" }); }
  else await put(c, { status: "failed" });
  delete S.run[c.id]; draw();
}
async function runLine(c, l, need, gate) {
  const kids = () => reps(c).filter((x) => l.team.includes(x.t.id)), all = kids(), go = all.filter((x) => need.has(x.t.id)), halt = () => S.run[c.id] === "stop";
  if (halt() || (!go.length && !need.has(l.head))) return;
  if (!all.length) return gate(() => halt() || check(c, l.head));
  const b = go.length ? await gate(() => (halt() ? {} : brief(c, l, go))) : {};
  await Promise.all(go.map((x) => gate(() => halt() || check(c, x.t.id, { brief: b[x.t.id] || "" }))));
  if (halt()) return headSave(c, l.head, { status: "failed", step: "" });
  let got = kids().filter((x) => x.r?.status === "done");
  if (!got.length) return headSave(c, l.head, { status: "failed", step: "" });
  const back = await gate(() => (halt() ? [] : review(c, l, got, true)));
  if (!back.length || halt()) return;
  await Promise.all(back.map((v) => gate(() => halt() || check(c, v.team, { fix: v.note }))));
  if (halt()) return headSave(c, l.head, { status: "failed", step: "" });
  got = kids().filter((x) => x.r?.status === "done");
  await gate(() => halt() || review(c, l, got, false, back));
}
const headSave = (c, h, d) => { const o = rep(c.id, h); return save("reports/" + c.id + "~" + h, { case: c.id, team: h, brand: c.brand, verdict: o?.verdict || "", head: o?.head || "", body: o?.body || "", qa: o?.qa || [], round: o?.round || 0, at: o?.at || now(), brief: "", fix: "", rv: o?.rv || [], ...d, upd: now() }); };
const topic = (c) => `โจทย์จากหัวหน้า:\n${caseText(c)}\n\nCEO แยกโจทย์ไว้ว่า: ${c.understand}`;
// ขาลง: หัวหน้าสายแตกงานให้ลูกทีม
async function brief(c, l, go) {
  const t = team(l.head), id = c.id + "~" + l.head, out = {};
  await headSave(c, l.head, { status: "checking", step: "brief", rv: [] }); draw();
  try {
    const s = (await ask(id, `${brain(t, c.brand)}

${topic(c)}

คุณเป็นหัวหน้า${l.name} CEO ส่งงานมาให้สายของคุณ คนในสายที่ต้องเช็ค:
${go.map((x) => `${x.t.id} = ${x.t.name}: ${x.m.part || x.t.own}`).join("\n")}

แตกงานให้แต่ละคนว่าโจทย์นี้ต้องเช็คอะไรให้ชัด และต้องระวังพลาดตรงไหน ยังไม่ต้องตอบโจทย์
ตอบบรรทัดละคน คนละ 1-2 ประโยค ไม่ต้องมีอย่างอื่น รูปแบบ
รหัส: สิ่งที่ต้องเช็ค`)).text;
    for (const m of s.matchAll(/^[*\s-]*([a-z]+)[*\s]*[:：][*\s]*(.+)$/gm)) if (go.some((x) => x.t.id === m[1])) out[m[1]] = cut(m[2].trim(), 600);
  } catch (e) { if (e?.code !== "cancelled") note(`${t.name}: ${errText(e)}`); }
  await headSave(c, l.head, { status: "checking", step: "watch", rv: [] }); draw();
  return out;
}
// ขาขึ้น: หัวหน้าสายตรวจงานลูกทีม คืนรายการที่ต้องส่งกลับ
async function review(c, l, got, can, past = []) {
  const t = team(l.head), id = c.id + "~" + l.head, m = reps(c).find((x) => x.t.id === l.head)?.m, own = m && m.level !== "lead", h0 = past.map((v) => ({ ...v, n: 1 }));
  const old = rep(c.id, l.head), prev = old?.body && (old.round || 0) < c.round ? old : null;
  await headSave(c, l.head, { status: "checking", step: "review", rv: h0 }); draw();
  try {
    const s = (await ask(id, `${brain(t, c.brand)}

${topic(c)}

คุณเป็นหัวหน้า${l.name} ต้องกรองงานของลูกทีมก่อนส่งให้ CEO
${own ? `ส่วนที่คุณต้องเช็คเองด้วย: ${m.part || t.own}` : "โจทย์นี้คุณไม่มีส่วนที่ต้องเช็คเอง หน้าที่คือกรองและรวมผลของลูกทีม"}
${prev ? `\nผลรอบก่อนของสายคุณ:\n<old>\n${prev.head}\n${cut(prev.body, 5000)}\n</old>\nตอนนี้มีข้อมูลเพิ่ม ให้บอกด้วยว่าอะไรเปลี่ยนไป\n` : ""}
ผลเช็คของลูกทีม:
${got.map(({ t: k, m: km, r }) => `<report id="${k.id}" team="${k.name}" assigned="${esc(r.brief || km.part || "")}" status="${VER[r.verdict]?.[0]}">\n${r.fix ? `(แก้แล้วตามที่คุณส่งกลับ: ${r.fix})\n` : ""}${r.head}\n${cut(r.body, 7000)}\n</report>`).join("\n")}

ตรวจงานทีละคน: ตอบตรงส่วนที่ได้รับมอบหมายไหม คำนวณถูกไหม ขัดกับโจทย์หรือขัดกันเองไหม แต่งข้อเท็จจริงไหม
${can ? "ส่งกลับเฉพาะเมื่อมีข้อผิดจริงที่แก้ได้จากข้อมูลที่มี ถ้าข้อมูลในโจทย์ไม่พอ ไม่ใช่เหตุให้ส่งกลับ\nถ้ามีคนที่ต้องส่งกลับ ให้ตอบแค่บรรทัดตรวจงานของทุกคนแล้วจบ ไม่ต้องเขียนส่วนอื่น" : "รอบนี้เป็นรอบสุดท้าย ส่งกลับไม่ได้แล้ว ถ้ายังมีจุดผิด ให้ใส่ผ่านพร้อมข้อสังเกต และบอก CEO ให้ชัดในเนื้อหา"}
ใช้รูปแบบนี้ ความยาวรวมไม่เกิน 350 คำ
ตรวจงาน รหัส: ${can ? "ผ่าน หรือ ส่งกลับ" : "ผ่าน"} | (เหตุผลหรือสิ่งที่ต้องแก้ หนึ่งประโยค)
สถานะ: (เลือกหนึ่งคำ: ปกติ / ต้องจับตา / มีปัญหา / ข้อมูลไม่พอ)
สรุป: (หนึ่งประโยคว่าสายของคุณเห็นว่าเรื่องนี้เป็นยังไง)
### สิ่งที่เช็คเจอ
(เฉพาะที่ตรวจแล้วว่าเชื่อได้ บอกว่ามาจากใคร)
### แปลว่าอะไร
(ความเห็นของคุณในฐานะหัวหน้าสาย)
### ยังไม่รู้หรือต้องเช็คเพิ่ม
(ขาดอะไร ใครต้องเป็นคนหา ถ้าไม่มีให้เขียนว่าไม่มี)`, pics(c.id))).text;
    const rv = [], re = /^[*\s-]*ตรวจงาน[*\s]*([a-z]+)[*\s]*[:：][*\s]*(ผ่าน|ส่งกลับ)[*\s]*[|:\-–]*\s*(.*)$/gm;
    for (const x of s.matchAll(re)) if (got.some((g) => g.t.id === x[1]) && !rv.some((v) => v.team === x[1])) rv.push({ team: x[1], ok: x[2] === "ผ่าน" || !can, note: cut(x[3].replace(/\*+/g, "").trim(), 400), n: can ? 1 : 2 });
    const back = can ? rv.filter((v) => !v.ok) : [];
    if (back.length) { await headSave(c, l.head, { status: "checking", step: "watch", rv }); draw(); return back; }
    await headSave(c, l.head, { ...parse(s.replace(re, "").trim()), status: "done", step: "", round: c.round, rv: [...h0, ...rv] });
  } catch (e) {
    if (e?.code !== "cancelled") note(`${t.name}: ${errText(e)}`);
    await headSave(c, l.head, { status: "failed", step: "", rv: h0 });
  }
  await put(c, {}); draw(); return [];
}
function parse(text) {
  const v = text.match(/^[*#\s-]*สถานะ[*\s]*[:：][*\s]*(ปกติ|ต้องจับตา|มีปัญหา|ข้อมูลไม่พอ)/m), h = text.match(/^[*#\s-]*สรุป[*\s]*[:：][*\s]*(.+)$/m);
  let b = text; for (const m of [v, h]) if (m) b = b.replace(text.slice(m.index).split("\n")[0], "");
  return { verdict: v ? Object.keys(VER).find((k) => VER[k][0] === v[1]) : "unk", head: h ? h[1].replace(/\*+/g, "").trim() : cut(text.replace(/[#*|]/g, "").trim(), 140), body: b.trim() };
}
async function check(c, tid, opt = {}) {
  const t = team(tid), id = c.id + "~" + tid, old = rep(c.id, tid), m = c.map.find((x) => x.team === tid);
  if (S.live[id] !== undefined) return;
  const base = { case: c.id, team: tid, brand: c.brand, verdict: old?.verdict || "", head: old?.head || "", body: old?.body || "", qa: old?.qa || [], round: old?.round || 0, at: old?.at || now(), brief: opt.brief ?? old?.brief ?? "", fix: opt.fix || "", rv: [], step: "" }, lead = headOf(tid) && team(headOf(tid));
  S.live[id] = "";
  await save("reports/" + id, { ...base, status: "checking", upd: now() }); draw();
  let r;
  try {
    r = (await ask(id, `${brain(t, c.brand)}

โจทย์จากหัวหน้า:
${caseText(c)}

CEO แยกโจทย์ไว้ว่า: ${c.understand}
ส่วนที่คุณต้องเช็ค: ${m?.part || t.own}
คนอื่นเช็คส่วนอื่นอยู่: ${reps(c).filter((x) => x.t.id !== tid).map((x) => `${x.t.name} (${x.m.part})`).join(", ") || "ไม่มี"}
${base.brief ? `${lead.name} หัวหน้าสายของคุณสั่งว่า: ${base.brief}\n` : ""}${old?.body ? `\nผลเช็ครอบก่อนของคุณ:\n<old>\nสถานะ: ${VER[old.verdict]?.[0] || ""}\nสรุป: ${old.head}\n${cut(old.body, 8000)}\n</old>\n${opt.fix ? `หัวหน้าสายตรวจแล้วส่งกลับมาให้แก้: ${opt.fix}\nแก้ให้ครบ และขึ้นต้นเนื้อหาด้วยบรรทัดเดียวว่าแก้อะไร` : "ตอนนี้มีข้อมูลเพิ่ม ให้รีเช็คใหม่ทั้งหมด และขึ้นต้นเนื้อหาด้วยบรรทัดเดียวว่าอะไรเปลี่ยนไปจากรอบก่อน"}\n` : ""}
เช็คแล้วส่งผลให้ ${lead ? lead.name + " ตรวจก่อน" : "CEO"} เขียนให้หัวหน้า อ่านเข้าใจด้วย ใช้รูปแบบนี้ ความยาวรวมไม่เกิน 350 คำ
สถานะ: (เลือกหนึ่งคำ: ปกติ / ต้องจับตา / มีปัญหา / ข้อมูลไม่พอ)
สรุป: (หนึ่งประโยคว่ามันเป็นยังไง)
### สิ่งที่เช็คเจอ
(จากข้อมูลจริงในโจทย์ มีตัวเลขให้คำนวณทวน)
### แปลว่าอะไร
(อธิบายให้เข้าใจ กระทบอะไร หนักแค่ไหน อันไหนเป็นการคาดให้บอก)
### ยังไม่รู้หรือต้องเช็คเพิ่ม
(ขาดอะไร ดูจากไหน ใครต้องเป็นคนหา ถ้าไม่มีให้เขียนว่าไม่มี)`, pics(c.id))).text;
    await save("reports/" + id, { ...base, ...parse(r), status: "done", round: c.round, upd: now() });
  } catch (e) {
    if (e?.code !== "cancelled") note(`${t.name}: ${errText(e)}`);
    await save("reports/" + id, { ...base, status: old?.body ? "done" : "failed", upd: now() });
  }
  await put(c, {});
  draw();
}
async function sumUp(c, done) {
  await put(c, { status: "summing" }); draw();
  try {
    const s = (await ask("s-" + c.id, `${brain(team("ceo"), c.brand)}

โจทย์จากหัวหน้า:
${caseText(c)}

ผลที่หัวหน้าสายกรองแล้ว:
${done.map(({ t, m, r }) => `<report team="${t.name}" role="หัวหน้าสาย${m.level === "owner" ? " เจ้าของเรื่อง" : ""}" status="${VER[r.verdict]?.[0]}">\n${r.head}\n${cut(r.body, 7000)}\nลูกทีม: ${reps(c).filter((x) => headOf(x.t.id) === t.id).map((x) => `${x.t.name}${x.m.level === "owner" ? " (เจ้าของเรื่อง)" : ""} ${VER[x.r?.verdict]?.[0] || "เช็คไม่สำเร็จ"}: ${x.r?.head || ""}`).join(" / ") || "ไม่มี"}\n</report>`).join("\n")}

รีเช็คผลของแต่ละสายอีกชั้น ดูว่าขัดกันไหม แล้วอธิบายโจทย์นี้ให้หัวหน้า ฟัง ไม่เกิน 220 คำ ห้ามเพิ่มข้อเท็จจริงที่ไม่มีในผลเช็ค
### เรื่องนี้เป็นยังไง
(คำตอบตรง ๆ 2-4 ประโยค)
### จุดที่ผลเช็คขัดกันหรือยังไม่แน่ใจ
(ไม่มีให้เขียนว่าไม่มี)
### เรื่องที่หัวหน้า ควรรู้หรือตัดสินใจ
(ไม่เกิน 3 ข้อ บอกว่าใครเป็นคนรับผิดชอบเรื่องนั้น)`)).text;
    await put(c, { summary: s, status: "done" });
  } catch (e) { if (e?.code !== "cancelled") note(errText(e)); await put(c, { status: "failed" }); }
}
async function resume(c) {
  if (!ready()) return;
  c = { ...c }; toWin("");
  if (!c.map.length) return triage(c);
  checkAll(c, reps(c).filter((x) => stale(c, x)).map((x) => x.t.id));
}
async function recheck(c, text) {
  if (!ready() || S.run[c.id]) return;
  c = { ...c }; const a = S.att.case, blobs = a.filter((f) => f.blob).map((f) => f.blob);
  S.att.case = []; S.draft["more-" + c.id] = ""; toWin(""); const mb = $("more"); if (mb) mb.value = "";
  let t = text + a.filter((f) => f.text).map((f) => `\n[ไฟล์ ${f.name}]\n${f.text}`).join("");
  if (blobs.length) {
    S.imgs[c.id] = [...(S.imgs[c.id] || []), ...blobs].slice(-(imgLim?.maxCount || 4));
    S.run[c.id] = 1; draw(true);
    try { t += "\n[อ่านจากภาพแนบ]\n" + (await sample("ถอดข้อความและตัวเลขทั้งหมดในภาพ และบรรยายภาพให้ละเอียดพอที่คนไม่เห็นภาพจะตรวจงานต่อได้ ตอบภาษาไทย", { cache: false, images: blobs })).text; } catch (e) { note(errText(e)); }
    delete S.run[c.id];
  }
  await put(c, { extra: [...(c.extra || []), { t: cut(t.trim(), MAX_FILE), at: now() }], round: (c.round || 1) + 1 });
  draw(true); checkAll(c, reps(c).map((x) => x.t.id));
}
async function addRole(c, tid) {
  if (!ready() || S.run[c.id]) return;
  c = { ...c }; const t = team(tid); toWin("");
  await put(c, { map: c.map.map((m) => (m.team === tid ? { ...m, level: "part", part: m.part || t.own } : m)) });
  S.sel[c.id] = tid; checkAll(c, [tid]);
}
async function askReport(c, r, q) {
  const t = team(r.team), key = "q-" + r.id;
  if (!ready() || S.live[key] !== undefined) return;
  S.draft[key] = ""; S.live[key] = ""; S.asking = { ...S.asking, [key]: q }; draw(true);
  try {
    const a = (await ask(key, `${brain(t, c.brand)}\n\nโจทย์จากหัวหน้า:\n${caseText(c)}\n\nผลเช็คของคุณ:\nสถานะ: ${VER[r.verdict]?.[0]}\nสรุป: ${r.head}\n${r.body}\n${(r.qa || []).slice(-6).map((x) => `\nหัวหน้า ถาม: ${x.q}\nคุณตอบ: ${cut(x.a, 3000)}`).join("")}\n\nหัวหน้า ถามต่อ: ${q}\nตอบให้ตรงคำถาม สั้นและเข้าใจง่าย ถ้าคำถามให้ข้อมูลใหม่ที่ทำให้ผลเช็คเปลี่ยน ให้บอกและแนะนำให้กดรีเช็ค`, pics(c.id))).text;
    await save("reports/" + r.id, { qa: [...(rep(c.id, r.team)?.qa || []), { q, a, at: now() }].slice(-20) }, "update");
  } catch (e) { S.draft[key] = q; if (e?.code !== "cancelled") note(errText(e)); }
  delete S.asking[key]; draw(true);
}

// ---------- คุยกับแต่ละตำแหน่ง ----------
async function talk(t, text) {
  const br = S.brand, cid = ck(t), key = "c-" + cid;
  if (!ready() || S.live[key] !== undefined) return;
  const old = (S.chats[cid] || []).slice(), did = [];
  let msgs = [...old, { r: "me", t: text, at: now() }];
  S.chats[cid] = msgs; S.live[key] = ""; draw(true);
  const tools = canTools ? [{ name: "remember", description: "จำข้อเท็จจริงถาวรที่หัวหน้า เพิ่งบอก เช่น ข้อมูลแบรนด์ ราคา นโยบาย ใช้เฉพาะเรื่องที่ต้องใช้ซ้ำ ไม่ใช่สิ่งที่คุณเดาเอง คืนค่าว่าจำแล้ว",
    inputSchema: { type: "object", properties: { fact: { type: "string" }, scope: { type: "string", enum: br ? ["brand", "team", "all"] : ["team", "all"], description: "brand = เฉพาะแบรนด์นี้ (ข้อมูลลูกค้าใช้ค่านี้เสมอ), team = เฉพาะตำแหน่งคุณ, all = ทั้งเอเจนซี่" } }, required: ["fact"] },
    execute: async (i) => { const f = String(i.fact || "").trim(); if (!f) throw new Error("fact ว่าง"); if (!(await remember(f, i.scope === "team" ? t.id : i.scope === "all" || !br ? "all" : "brand:" + br, t.name))) throw new Error("บันทึกไม่สำเร็จ"); did.push("จำไว้แล้ว: " + f); return "จำแล้ว"; } }] : undefined;
  const mine = S.reports.filter((r) => r.status === "done" && (t.id === "ceo" || r.team === t.id) && (br ? r.brand === br : t.id === "ceo" || !r.brand)).slice(0, 25);
  try {
    const hist = msgs.slice(-16).map((m) => ({ role: m.r === "me" ? "user" : "assistant", content: cut(m.t, 12000) }));
    while (hist[0].role !== "user") hist.shift();
    const r = await ask(key, [{ role: "user", content: `${brain(t, br)}\n\nเรื่องที่ทีมเช็คไปแล้ว:\n${mine.map((x) => `- ${S.cases.find((c) => c.id === x.case)?.title || ""} / ${team(x.team)?.name}: ${VER[x.verdict]?.[0]} ${x.head}`).join("\n") || "(ยังไม่มี)"}\n\nต่อไปนี้คือแชตกับหัวหน้า ถามสั้นตอบสั้น${canTools ? " เมื่อหัวหน้า บอกข้อมูลที่ควรจำ ให้ใช้ remember" : ""}` }, ...hist], tools ? { tools } : {});
    msgs.push({ r: "ai", t: r.text, at: now(), did });
  } catch (e) {
    if (e?.text) msgs.push({ r: "ai", t: e.text + "\n\n*(หยุดกลางทาง)*", at: now(), did });
    else { msgs = old; S.draft[key] = text; }
    if (e?.code !== "cancelled") note(errText(e));
  }
  msgs = msgs.slice(-40);
  while (msgs.length > 2 && new Blob([JSON.stringify(msgs)]).size > 200e3) msgs.shift();
  S.chats[cid] = msgs;
  if (msgs !== old) await save("chats/" + cid, { msgs });
  draw(true);
}

// ---------- ไฟล์แนบ ----------
async function addFiles(where, files) {
  for (const f of files) {
    const l = S.att[where];
    if (l.length >= 6) { note("แนบได้ครั้งละ 6 ไฟล์ครับ"); break; }
    if (f.type.startsWith("image/")) {
      if (!imgLim) { note("หน้านี้ยังส่งภาพให้ AI ไม่ได้ครับ"); continue; }
      if (l.filter((x) => x.blob).length >= Math.min(4, imgLim.maxCount)) { note("แนบภาพได้ครั้งละ 4 ภาพครับ"); continue; }
      l.push({ name: f.name || "ภาพ", blob: f });
    } else if (/\.(csv|tsv|txt|md|json)$/i.test(f.name)) {
      const t = await f.text(), room = MAX_FILE - l.reduce((n, x) => n + (x.text?.length || 0), 0);
      if (room < 200) { note("ข้อความในไฟล์รวมกันยาวเกินไปครับ"); continue; }
      l.push({ name: f.name, text: t.slice(0, room), part: t.length > room });
      if (t.length > room) note(`${f.name} ยาวเกินไป ทีมจะเห็นเฉพาะส่วนต้นครับ`);
    } else note("แนบได้เฉพาะภาพ CSV และไฟล์ข้อความครับ ไฟล์ Excel ให้บันทึกเป็น CSV ก่อน");
  }
  drawAtt(where);
}
function drawAtt(w) { const e = $("al-" + w); if (e) e.innerHTML = S.att[w].map((f, i) => `<button type="button" data-rm="${w}" data-i="${i}" aria-label="เอา ${esc(f.name)} ออก">${esc(cut(f.name, 28))}${f.part ? " (บางส่วน)" : ""} ✕</button>`).join(""); }

// ---------- แสดงผล ----------
function md(s) {
  if (!window.marked || !window.DOMPurify) return `<div class="md" style="white-space:pre-wrap">${esc(s)}</div>`;
  return `<div class="md">${DOMPurify.sanitize(marked.parse(String(s || "")), { FORBID_TAGS: ["style", "form", "button", "textarea", "select", "img", "video", "audio", "svg", "math"], FORBID_ATTR: ["style", "class", "id", "color", "bgcolor"] })}</div>`;
}
let raf = {};
function liveText(key, text) {
  if (raf[key]) return; raf[key] = setTimeout(() => { delete raf[key]; const e = $("lv-" + key); if (e) e.innerHTML = md(text); }, 250);
}
const live = (key) => `<div id="lv-${esc(key)}">${S.live[key] ? md(S.live[key]) : '<p class="s">กำลังเช็ค…</p>'}</div>`;
// รุ่นเว็บสาธารณะดูผลอย่างเดียว ไม่มี AI (web.js ตั้ง window.VIEW)
const VIEW = !!window.VIEW;
const route = () => { const r = location.hash.slice(1).split("/")[0] || "home"; return VIEW && r !== "cases" && !r.startsWith("case-") ? "home" : r; };
// หน้าต่างย่อยของหน้านั้น เช่น #case-xxx/people แต่ละหัวข้อเปิดแยกกัน ไม่เรียงต่อกันในหน้าเดียว
const ICO = { room: "M10 3v4M4 13v-3h12v3M10 7v6M2 13h4v4H2zM8 13h4v4H8zM14 13h4v4h-4z", sum: "M5 2h7l4 4v12H5zM8 9h5M8 13h5", people: "M10 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 17c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5", ask: "M3 4h14v10H9l-4 3v-3H3z", add: "M8 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 17c0-3.5 2.5-5.5 6-5.5 1.5 0 2.8.4 3.8 1M15 11v6M12 14h6", map: "M3 4h14v12H3zM3 9h14M8 4v12" };
const WIN = { home: [["", "โยนโจทย์และห้องทำงาน", "room"], ["team", "รู้จักทีม", "people"], ["map", "ใครรับผิดชอบอะไร", "map"]], case: [["", "ห้องทำงานของทีม", "room"], ["sum", "สรุปจาก CEO", "sum"], ["people", "ผลของแต่ละคน", "people"], ["ask", "ถามหรือเพิ่มข้อมูล", "ask"], ["add", "เพิ่มคนช่วยเช็ค", "add"]] };
if (VIEW) { WIN.home[0][1] = "ห้องทำงานของทีม"; WIN.case = WIN.case.filter((x) => x[0] !== "ask" && x[0] !== "add"); }
const wins = () => (route() === "home" ? WIN.home : route().startsWith("case-") && curCase() ? WIN.case : []);
const win = () => { const w = location.hash.split("/")[1] || ""; return wins().some((x) => x[0] === w) ? w : ""; };
const toWin = (w) => { const x = "#" + route() + (w ? "/" + w : ""); if (location.hash === x || (!location.hash && !w && route() === "home")) draw(true); else location.hash = x; };
const isStale = (c) => ["triage", "checking", "summing"].includes(c.status) && !S.run[c.id] && now() - c.upd > STALE;
const open = (c) => c.status !== "closed";
const badge = (v) => (VER[v] ? `<span class="bd ${v}"><i>${VER[v][1]}</i>${VER[v][0]}</span>` : "");
const worst = (c) => { const l = reps(c).map((x) => x.r?.verdict); return ["bad", "watch", "unk", "ok"].find((v) => l.includes(v)) || ""; };
const stText = (c) => isStale(c) ? "ค้าง" : { triage: "กำลังแยกโจทย์", checking: "กำลังเช็ค", summing: "กำลังสรุป", failed: "เช็คไม่ครบ", closed: "ปิดเรื่องแล้ว" }[c.status] || "";
const askName = (t) => (/^[A-Z]/.test(t.name) ? "ถาม " : "ถาม") + t.name.replace(/ \(.*/, "");
const working = (tid) => Object.keys(S.live).some((k) => k.endsWith("~" + tid) || k === "c-" + tid) || (tid === "ceo" && Object.keys(S.run).some((id) => S.cases.find((c) => c.id === id && c.status !== "checking")));
// ความกว้างตัวอักษรไทย ไม่นับสระบนล่างและวรรณยุกต์
const wide = (s) => [...s.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "")].length;

// เวทีเลือกคน: list = ตำแหน่งที่เลื่อนได้, cur = คนที่เลือก, facts = รายการมุมขวา, foot = แถวล่าง
function stage(list, cur, kind, facts, foot, lead) {
  const i = list.findIndex((t) => t.id === cur.id), at = (d) => list[(i + d + list.length) % list.length].id, name = cur.name.replace(/ \(.*/, "");
  return `<section class="stage ${S.anim ? "in" : ""}" style="--k:${color(cur)}" aria-label="เลือกคนในทีม"><div class="lead">${lead}</div>
<div class="show"><p class="big" style="--n:${Math.max(5, wide(name))}">${name}</p>${hero(cur)}</div>
<div class="facts">${facts}</div>
<div class="reel">${list.length > 1 ? `<button class="ar" data-pick="${at(-1)}" data-kind="${kind}" aria-label="คนก่อนหน้า">‹</button>` : ""}<div class="th">${list.map((t) => { const v = kind === "case" ? S.cv[t.id] : ""; return `<button data-pick="${t.id}" data-kind="${kind}" aria-pressed="${t.id === cur.id}" aria-label="${t.name}${VER[v] ? " " + VER[v][0] : ""}" title="${t.name}" class="${working(t.id) ? "busy" : ""}">${face(t)}${VER[v] ? `<i class="${v}">${VER[v][1]}</i>` : ""}</button>`; }).join("")}</div>${list.length > 1 ? `<button class="ar" data-pick="${at(1)}" data-kind="${kind}" aria-label="คนถัดไป">›</button>` : ""}</div>
<div class="foot">${foot}</div></section>`;
}
function matrix(l) {
  return `<div class="card c8"><h2>ใครรับผิดชอบโจทย์ไหน</h2><div class="scroll"><table class="mx"><thead><tr><th class="name">โจทย์</th>${TEAMS.map((t) => `<th title="${t.name}">${face(t)}<span class="vh">${t.name}</span></th>`).join("")}</tr></thead><tbody>${l.slice(0, 6).map((c) => `<tr><th class="name"><a href="#case-${esc(c.id)}">${esc(cut(c.title, 46))}</a></th>${TEAMS.map((t) => { const m = reps(c).find((x) => x.t.id === t.id)?.m || c.map.find((x) => x.team === t.id), r = rep(c.id, t.id), on = m && ["owner", "part", "lead"].includes(m.level); const say = `${t.name}: ${!m ? "ยังไม่แยก" : m.level === "owner" ? "เจ้าของเรื่อง" : m.level === "part" ? "ร่วมเช็ค" : m.level === "lead" ? "หัวหน้าสาย กรองงาน" : m.level === "minor" ? "เกี่ยวเล็กน้อย" : "ไม่เกี่ยว"}${on && VER[r?.verdict] ? " " + VER[r.verdict][0] : ""}`; return `<td><span class="ce ${on ? r?.verdict || "wait" : m?.level || ""} ${m?.level === "owner" ? "own" : ""}" title="${say}">${on ? VER[r?.verdict]?.[1] || "…" : ""}<span class="vh">${say}</span></span></td>`; }).join("")}</tr>`).join("")}</tbody></table></div><p class="key">${Object.keys(VER).map(badge).join("")}<span class="bd"><i class="ce own"></i>เจ้าของเรื่อง</span></p></div>`;
}
function verdictChart(l) {
  const n = Object.keys(VER).map((v) => [v, l.filter((r) => r.verdict === v).length]), m = Math.max(1, ...n.map((x) => x[1]));
  return `<div class="card c4"><h2>ผลเช็คทั้งหมด ${l.length} ครั้ง</h2><div class="bars">${n.map(([v, k]) => `<div><b>${k}</b><span class="${v}" style="height:${Math.round((k / m) * 150)}px"></span><small>${VER[v][0]}</small></div>`).join("")}</div></div>`;
}
const row = (c) => `<a class="case" href="#case-${esc(c.id)}"><span class="fs">${(c.map.length ? reps(c).map((x) => x.t) : [team("ceo")]).slice(0, 6).map(face).join("")}</span><span><b>${esc(c.title)}</b><small>${esc(bname(c.brand))} ${when(c.at)}</small></span><span>${["done", "closed"].includes(c.status) ? badge(worst(c)) : ""}${stText(c) ? `<span class="st">${stText(c)}</span>` : ""}</span></a>`;
function home() {
  const l = S.cases.filter(inBrand), o = l.filter(open), ids = new Set(o.map((c) => c.id)), R = S.reports.filter((r) => ids.has(r.case) && r.verdict), t = team(S.who) || TEAMS[0], mine = S.reports.filter((r) => inBrand(r) && r.team === t.id && r.verdict);
  $("kpi").innerHTML = [["โจทย์ที่เปิดอยู่", o.length, ""], ["จุดที่มีปัญหา", R.filter((r) => r.verdict === "bad").length, ""], ["รอข้อมูลจากคุณ", R.filter((r) => r.verdict === "unk").length, "lime"]].map((k) => `<a href="#cases" class="card ${k[2]}"><small>${k[0]}</small><b>${k[1]}</b><i aria-hidden="true">↗</i></a>`).join("");
  const w = win();
  if (w === "team") return `<div class="top"><h1>รู้จักทีม</h1></div>${tabs()}` + stage(TEAMS, t, "home", `<h3>${VIEW ? "ตัวอย่างเรื่องที่ถามได้" : "โยนเรื่องแบบนี้ได้"}</h3>${t.asks.map((x) => `<p>${esc(x)}</p>`).join("")}`,
    `<div><b>${mine.length}</b><small>เรื่องที่เช็คแล้ว</small></div><div><b>${mine.filter((r) => r.verdict === "bad").length}</b><small>เจอปัญหา</small></div>${VIEW ? "" : `<button data-go="team-${t.id}">${askName(t)}</button>`}`, `<h3>${t.name}</h3><p>${t.own}</p>`);
  if (w === "map") return `<div class="top"><h1>ใครรับผิดชอบอะไร</h1></div>${tabs()}${l.length ? `<div class="grid">${matrix(l)}${verdictChart(S.reports.filter((r) => inBrand(r) && r.verdict))}</div>` : `<div class="empty">ยังไม่มีโจทย์ โยนโจทย์แรกได้จากหน้าภาพรวม</div>`}`;
  return tabs() + (feat() ? flowBox(feat()) : "") + `<div class="grid">${l.length ? "" : `<div class="card c12"><h2>${loaded || !db ? "โยนโจทย์แรกแล้วจะเกิดอะไรขึ้น" : "กำลังโหลดโจทย์…"}</h2><div class="steps"><div><b>ส่งงานลงทีละขั้น</b><p>CEO แยกโจทย์ส่งให้หัวหน้าสาย แล้วหัวหน้าสายแตกงานให้ลูกทีม</p></div><div><b>กรองกลับขึ้นมา</b><p>ลูกทีมเช็คแล้วส่งให้หัวหน้าสายตรวจ ถ้าไม่ผ่านต้องแก้ก่อน</p></div><div><b>กลับมาอธิบาย</b><p>CEO รีเช็คผลที่กรองแล้วอีกชั้นแล้วสรุปให้ ถามต่อหรือเพิ่มข้อมูลให้รีเช็คใหม่ได้</p></div></div></div>`}</div>`;
}
// ผลการกรองงาน: ของลูกทีมคือสิ่งที่หัวหน้าตรวจ ของหัวหน้าสายคือสิ่งที่ตรวจลูกทีม
function rvBox(c, t, r) {
  if (!c.tier) return "";
  const l = isHead(t.id) ? r?.rv || [] : (rep(c.id, headOf(t.id))?.rv || []).filter((v) => v.team === t.id), by = nm(team(headOf(t.id) || t.id));
  return l.length ? `<div class="rv"><b>${isHead(t.id) ? "ตรวจงานลูกทีมแล้ว" : by + " ตรวจงานนี้แล้ว"}</b>${l.map((v) => `<p><span class="bd ${v.ok ? "ok" : "watch"}"><i>${v.ok ? "✓" : "↩"}</i>${isHead(t.id) ? nm(team(v.team)) + " " : ""}${v.ok ? "ผ่าน" : "ส่งกลับแก้"}</span> ${esc(v.note)}</p>`).join("")}</div>` : "";
}
function caseView(id) {
  const c = S.cases.find((x) => x.id === id);
  if (!c) return `<div class="empty">${loaded ? "ไม่พบโจทย์นี้ อาจถูกลบไปแล้ว" : "กำลังโหลดโจทย์…"}</div>`;
  const L = reps(c), run = !!S.run[c.id], cur = L.find((x) => x.t.id === S.sel[id]) || L.find((x) => x.m.level === "owner") || L[0], rest = c.map.filter((m) => m.team !== "ceo" && !L.some((x) => x.t.id === m.team)), sk = "s-" + id;
  S.cv = Object.fromEntries(L.map((x) => [x.t.id, x.r?.status === "done" ? x.r.verdict : ""]));
  const w = win(), has = c.summary || S.live[sk] !== undefined;
  const box = {
    "": () => flowBox(c, 1),
    sum: () => `<div class="grid">${S.live[sk] !== undefined ? `<section class="card c8 sum"><h2>CEO กำลังสรุป</h2>${live(sk)}</section>` : c.summary ? `<section class="card c8 sum"><h2>CEO สรุปให้หัวหน้า${run ? " (รอบก่อน)" : ""}</h2>${md(c.summary)}</section>` : ""}<section class="card ${has ? "c4" : "c12"}"><h2>โจทย์นี้คืออะไร</h2><p>${esc(c.understand || (c.status === "failed" ? "แยกโจทย์ไม่สำเร็จ" : "CEO กำลังอ่านโจทย์และดูว่าเป็นหน้าที่ใคร…"))}</p>${has ? "" : '<p class="s">สรุปจะขึ้นตรงนี้เมื่อทุกสายส่งผลให้ CEO แล้ว</p>'}${c.missing?.length ? `<h3>ข้อมูลที่ยังขาด</h3><ul>${c.missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>${VIEW ? "" : '<button data-w="ask" data-m="more">เพิ่มข้อมูลที่ขาด</button>'}` : ""}<details><summary>ข้อความที่โยนมา</summary><p class="raw">${esc(c.text)}</p>${(c.files || []).map((f) => `<p class="s">แนบ ${esc(f.name)}</p>`).join("")}${(c.extra || []).map((e) => `<h3>เพิ่มเมื่อ ${when(e.at)}</h3><p class="raw">${esc(e.t)}</p>`).join("")}</details></section></div>`,
    people: () => {
      if (!cur) return '<div class="empty">CEO ยังแยกโจทย์ไม่เสร็จ เลยยังไม่รู้ว่าใครต้องเช็ค</div>';
      const { t, m, r } = cur, rid = id + "~" + t.id, on = S.live[rid] !== undefined;
      return stage(L.map((x) => x.t), t, "case", `<h3>ส่วนที่รับผิดชอบ</h3><p>${esc(m.part || t.own)}</p>${r?.brief ? `<h3>${nm(team(headOf(t.id)))} สั่งว่า</h3><p>${esc(r.brief)}</p>` : ""}${m.why && !r?.brief ? `<h3>ทำไมต้องเป็นคนนี้</h3><p>${esc(m.why)}</p>` : ""}`,
        `<p class="say">${on ? "กำลังเช็คอยู่" : esc(r?.head || (r?.status === "failed" ? "เช็คไม่สำเร็จ" : "รอคิวเช็ค"))}</p>`, `<span class="role">${m.level === "owner" ? "เจ้าของเรื่อง" : m.level === "lead" ? "กรองงานของสาย" : "ร่วมเช็ค"}</span>${c.tier ? `<p>รายงานต่อ ${boss(c, t.id)}</p>` : ""}${on ? "" : badge(r?.verdict)}`) +
        `<article class="card read"><div class="row rh"><h2>${t.name}อธิบาย</h2>${r?.body && !on && !VIEW ? `<button data-w="ask" data-m="ask">${askName(t)}</button>` : ""}</div>${on ? "" : rvBox(c, t, r)}${on ? live(rid) : r?.body ? md(r.body) : `<p class="s">${r?.status === "failed" ? "รอบนี้เช็คไม่สำเร็จ กดเช็คต่อด้านบนได้" : "ยังไม่ถึงคิว"}</p>`}</article>`;
    },
    ask: () => {
      if (!cur) return '<div class="empty">ถามหรือเพิ่มข้อมูลได้เมื่อ CEO แยกโจทย์เสร็จ</div>';
      const { t, r } = cur, rid = id + "~" + t.id, key = "q-" + rid, on = S.live[rid] !== undefined, asking = S.live[key] !== undefined, more = S.mode === "more";
      const sw = `<div class="seg" role="group" aria-label="ต้องการทำอะไร"><button data-m="ask" aria-pressed="${!more}"><b>ถามให้เข้าใจ</b><small>ถามคนเดียว ผลเช็คไม่เปลี่ยน</small></button><button data-m="more" aria-pressed="${more}"><b>เพิ่มข้อมูล</b><small>ทั้งทีมเช็คใหม่จากข้อมูลนี้</small></button></div>`;
      return `<section class="card read qa">${sw}${more ? `${c.missing?.length ? `<h3>ข้อมูลที่ยังขาด</h3><ul>${c.missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}<form id="moref"><textarea id="more" rows="5" aria-label="ข้อมูลเพิ่ม" placeholder="ตอบข้อมูลที่ขาด หรือวางตัวเลขล่าสุด">${esc(S.draft["more-" + id] || "")}</textarea><div class="al" id="al-case"></div><div class="row"><label class="btn">แนบไฟล์<input type="file" id="at-case" multiple accept="image/*,.csv,.tsv,.txt,.md,.json"></label><button class="lime" ${run ? "disabled" : ""}>รีเช็คทั้งทีม</button></div></form>`
        : `<h3>ถามใคร</h3><div class="row who2">${L.map((x) => `<button class="cp" data-pick="${x.t.id}" data-kind="case" aria-pressed="${x.t.id === t.id}">${face(x.t)}<span>${nm(x.t)}</span></button>`).join("")}</div>${(r?.qa || []).map((x) => `<p class="me">${esc(x.q)}</p>${md(x.a)}`).join("")}${asking ? `<p class="me">${esc(S.asking?.[key])}</p>${live(key)}` : ""}${r?.body && !on ? `<form id="qf" data-r="${esc(rid)}"><textarea id="q" rows="4" aria-label="คำถาม" placeholder="ตรงไหนยังไม่เข้าใจ ถามได้เลย">${esc(S.draft[key] || "")}</textarea><button class="lime" ${asking ? "disabled" : ""}>${askName(t)}</button></form>` : `<p class="s">ถาม${nm(t)}ได้เมื่อเช็คเสร็จ</p>`}`}</section>`;
    },
    add: () => rest.length ? `<section class="card read"><h2>คนที่ยังไม่ได้ช่วยเช็คโจทย์นี้</h2><p class="s">เลือกเพิ่มได้ ผลจะผ่านหัวหน้าสายก่อนถึง CEO เหมือนคนอื่น</p><div class="rest">${rest.map((m) => { const t = team(m.team); return t ? `<div>${face(t)}<span><b>${t.name}</b><small>${esc(m.why || (m.level === "minor" ? "เกี่ยวเล็กน้อย" : "ไม่เกี่ยวกับโจทย์นี้"))}</small></span><button data-add="${t.id}" ${run ? "disabled" : ""}>ให้ช่วยเช็ค</button></div>` : ""; }).join("")}</div></section>` : `<div class="empty">${c.map.length ? "ทุกตำแหน่งช่วยเช็คโจทย์นี้อยู่แล้ว" : "เพิ่มคนได้เมื่อ CEO แยกโจทย์เสร็จ"}</div>`,
  };
  return `<div class="top"><div><p class="s">${esc(bname(c.brand))} ${when(c.at)}${c.round > 1 ? ` รีเช็คแล้ว ${c.round - 1} ครั้ง` : ""}</p><h1>${esc(c.title)}</h1></div><div class="row">${stText(c) ? `<span class="st">${stText(c)}</span>` : ""}${run ? '<button data-a="stop">หยุด</button>' : ""}${VIEW ? "" : `${!run && (c.status === "failed" || isStale(c)) ? '<button class="lime" data-a="resume">เช็คต่อ</button>' : ""}${!run && c.status === "done" ? '<button data-a="close">ปิดเรื่อง</button>' : ""}${c.status === "closed" ? '<button data-a="reopen">เปิดใหม่</button>' : ""}${run ? "" : '<button data-a="del">ลบ</button>'}`}</div></div>
${tabs()}${box[w]()}`;
}
// แถบหน้าต่างบนจอเล็ก จอใหญ่ใช้แถบซ้าย
const tabs = () => `<div class="tabs scroll" role="navigation" aria-label="หน้าต่าง">${wins().map(([k, n]) => `<button class="pill" data-w="${k}" aria-pressed="${win() === k}">${n}</button>`).join("")}</div>`;
function casesView() {
  const l = S.cases.filter((c) => inBrand(c) && (!S.v || reps(c).some((x) => x.r?.verdict === S.v))), f = l.filter((c) => S.filter === "all" || (S.filter === "open") === open(c));
  return `<div class="top"><h1>${S.v ? "โจทย์ที่มีผล" + VER[S.v][0] : "โจทย์ทั้งหมด"}</h1><div class="row">${S.v ? '<button data-v="">ดูทุกผล</button>' : ""}${[["open", "เปิดอยู่"], ["closed", "ปิดแล้ว"], ["all", "ทั้งหมด"]].map(([k, v]) => `<button class="pill" data-f="${k}" aria-pressed="${S.filter === k}">${v} ${k === "all" ? l.length : l.filter((c) => (k === "open") === open(c)).length}</button>`).join("")}</div></div>${f.length ? `<div class="card">${f.map(row).join("")}</div>` : `<div class="empty">${loaded || !db ? "ยังไม่มีโจทย์ในหมวดนี้ โยนโจทย์ได้จากหน้าภาพรวม" : "กำลังโหลดโจทย์…"}</div>`}`;
}
function room(t) {
  const c = S.chats[ck(t)] || [], key = "c-" + ck(t), on = S.live[key] !== undefined, l = S.reports.filter((r) => inBrand(r) && r.team === t.id && r.verdict);
  return `<div class="team"><aside><section class="who" style="--k:${color(t)}">${hero(t)}<h1>${t.name}</h1><p>${t.own}</p><h3>แจ้งคุณทันทีเมื่อเจอ</h3><p>${t.flag}</p></section>${l.length ? `<section class="card"><h2>เรื่องที่เช็คล่าสุด</h2>${l.slice(0, 5).map((r) => `<a class="mini" href="#case-${esc(r.case)}">${badge(r.verdict)}<span>${esc(cut(r.head, 90))}</span></a>`).join("")}</section>` : ""}</aside>
<section class="card talk"><div class="log" id="log">${c.length || on ? "" : `<div class="hello"><h2>ถาม${t.name}</h2><p class="s">${S.brand ? `เรื่องของ ${esc(bname(S.brand))} แชตนี้แยกจากแบรนด์อื่น` : "ถามเรื่องทั่วไปได้ ถ้าเป็นเรื่องของแบรนด์ เลือกแบรนด์ที่มุมบนก่อน"}</p>${t.asks.map((q) => `<button data-q="${esc(q)}">${q}</button>`).join("")}</div>`}${c.map((m) => m.r === "me" ? `<p class="me">${esc(m.t)}</p>` : `<div class="ai">${md(m.t)}${(m.did || []).map((d) => `<p class="s">${esc(d)}</p>`).join("")}</div>`).join("")}${on ? `<div class="ai">${live(key)}</div>` : ""}</div>
<form class="box" id="chatf"><textarea id="msg" rows="2" aria-label="ข้อความ" placeholder="ถาม${t.name}">${esc(S.draft[key] || "")}</textarea>${on ? `<button type="button" data-k="${esc(key)}">หยุด</button>` : '<button class="lime">ส่ง</button>'}</form>${c.length && !on ? '<button data-a="clearchat">ล้างแชตนี้</button>' : ""}</section></div>`;
}
function memoryView() {
  const L = S.memory.filter((m) => !S.brand || !m.scope.startsWith("brand:") || m.scope === "brand:" + S.brand);
  return `<div class="top"><div><h1>ความจำ</h1><p class="s">ทีมอ่านก่อนเช็คทุกครั้ง ความจำของแบรนด์ไหนใช้เฉพาะแบรนด์นั้น</p></div></div><form class="card add" id="memf"><textarea id="mt" rows="2" aria-label="สิ่งที่ให้จำ" placeholder="เช่น กำไรขั้นต่ำที่รับได้คือ 15%">${esc(S.draft.mt || "")}</textarea><select id="ms" aria-label="ใครใช้"><option value="all">ทั้งเอเจนซี่</option>${S.brands.map((b) => `<option value="brand:${esc(b.id)}" ${b.id === S.brand ? "selected" : ""}>แบรนด์ ${esc(b.name)}</option>`).join("")}${TEAMS.map((t) => `<option value="${t.id}">เฉพาะ${t.name}</option>`).join("")}</select><button class="lime">จำไว้</button></form>${L.length ? `<div class="card">${L.map((m) => `<div class="item" data-id="${esc(m.id)}"><b>${esc(m.scope.startsWith("brand:") ? bname(m.scope.slice(6)) : team(m.scope)?.name || "ทั้งเอเจนซี่")}</b><p>${esc(m.text)}<br><small>${esc(m.by)} ${when(m.at)}</small></p><button data-a="delmem">ลบ</button></div>`).join("")}</div>` : `<div class="empty">${loaded || !db ? "ยังไม่มีความจำ ใส่เกณฑ์ที่คุณใช้ตัดสิน เช่น กำไรขั้นต่ำ หรือเวลาตอบลูกค้า ทีมจะใช้เป็นเส้นวัด" : "กำลังโหลดความจำ…"}</div>`}`;
}
const BRIEF = ["สินค้าและราคา: ", "ต้นทุนและกำไรที่ควรได้: ", "กลุ่มลูกค้า: ", "จุดเด่น: ", "น้ำเสียงและ CI (สี ฟอนต์): ", "ช่องทางขาย: ", "เป้าหมายและ KPI: ", "ขอบเขตงานที่ตกลงกับแบรนด์: ", "ข้อห้ามหรือคำที่ห้ามใช้: ", "คนอนุมัติฝั่งแบรนด์: "].join("\n");
function brandsView() {
  const e = brandOf(S.edit);
  return `<div class="top"><div><h1>แบรนด์ที่ดูแล</h1><p class="s">ทีมใช้ข้อมูลนี้เป็นเกณฑ์ตอนเช็ค ยิ่งครบยิ่งตรวจได้ตรง</p></div></div><form class="card brand" id="bf"><h2>${e ? "แก้ข้อมูล " + esc(e.name) : "เพิ่มแบรนด์"}</h2><label>ชื่อแบรนด์<input type="text" id="bn" maxlength="80" value="${esc(S.draft.bn ?? e?.name ?? "")}"></label><label>ข้อมูลแบรนด์<textarea id="bt" rows="10">${esc(S.draft.bt ?? (e ? e.info : BRIEF))}</textarea></label><div class="row"><button class="lime">${e ? "บันทึก" : "เพิ่มแบรนด์"}</button>${e ? '<button type="button" data-a="noedit">ยกเลิก</button>' : ""}<small>ข้อที่ยังไม่รู้เว้นว่างไว้ก่อนได้</small></div></form>${S.brands.length ? `<div class="card">${S.brands.map((b) => { const l = S.cases.filter((c) => c.brand === b.id); return `<div class="item" data-id="${esc(b.id)}"><b>${esc(b.name)}</b><p class="s">โจทย์เปิดอยู่ ${l.filter(open).length} จากทั้งหมด ${l.length}</p><div class="row"><button data-a="usebrand">ดูแบรนด์นี้</button><button data-a="editbrand">แก้</button><button data-a="delbrand">ลบ</button></div></div>`; }).join("")}</div>` : `<div class="empty">${loaded || !db ? "ยังไม่มีแบรนด์ เพิ่มแบรนด์แรกด้านบนได้เลย" : "กำลังโหลดแบรนด์…"}</div>`}`;
}
// ---------- ห้องทำงานสด ----------
const PL = { send: 2200, triage: 3600, read: 2000, write: 4200, back: 1500, sum: 5000, up: 2600 };
const plain = (s) => String(s || "").replace(/\]\([^)\s]*\)?/g, "").replace(/\[/g, "").replace(/^\s*\|?[\s|:-]+\|?\s*$/gm, "").replace(/[#*|`>]+/g, " ").replace(/\s+/g, " ").trim();
const tail = (s) => { const p = plain(s); return p.length > 110 ? "…" + p.slice(-110) : p; };
const doing = (s) => /ยังไม่รู้หรือต้อง/.test(s) ? "กำลังดูว่าขาดข้อมูลอะไร" : /แปลว่าอะไร/.test(s) ? "กำลังตีความว่าแปลว่าอะไร" : /สิ่งที่เช็คเจอ/.test(s) ? "กำลังไล่เช็คข้อมูล" : "กำลังประเมินสถานะ";
// สถานะของทุกคน ณ ตอนนี้ มาจากงานจริง หรือจากการเล่นย้อนหลังของผลที่บันทึกไว้
function flow(c) {
  const L = reps(c), P = S.play?.id === c.id ? S.play : null;
  if (!P) {
    const run = !!S.run[c.id], busy = ["triage", "checking", "summing"].includes(c.status) && !isStale(c), s = S.live["s-" + c.id];
    const N = L.map(({ t, m, r }) => {
      const x = S.live[c.id + "~" + t.id], ok = r?.status === "done" && (r.round || 0) >= (c.round || 1), step = r?.status === "checking" ? r.step || "" : "";
      const st = x !== undefined ? (step === "brief" ? "brief" : x ? "write" : "read") : ok ? (busy && now() - r.upd < 2600 ? "back" : "done") : r?.status === "checking" && busy ? (["brief", "watch"].includes(step) ? step : "read") : r?.status === "failed" ? "failed" : busy ? "queue" : "wait";
      return { t, m, r, step, txt: x || "", st, fix: !!r?.fix && r.status === "checking" };
    });
    const ceo = c.status === "triage" && busy ? (now() - c.at < 2400 ? "recv" : "triage") : c.status === "checking" && busy ? "watch" : c.status === "summing" && busy ? "sum" : ["done", "closed"].includes(c.status) ? (now() - c.upd < 4000 && c.status === "done" ? "up" : "done") : "failed";
    return { ceo, txt: s || "", N, busy: busy || run, live: true };
  }
  const e = now() - P.t0, t1 = PL.send + PL.triage, Q = {}, at = (id, s, st, d = 0, full = "", step = "", fix = false) => (Q[id] ||= []).push({ s, st, d, full, step, fix });
  const full = (x) => `สรุป: ${x.r?.head || ""}\n${x.r?.body || ""}`, work = (x, s, fix) => { at(x.t.id, s, "read", 0, "", "", fix); at(x.t.id, s + 1500, "write", 3400, full(x), "", fix); at(x.t.id, s + 4900, "back"); at(x.t.id, s + 6300, "done"); return s + 6300; };
  let end = t1, i = 0;
  const plan = c.tier ? LINES.map((l) => [L.find((x) => x.t.id === l.head), L.filter((x) => l.team.includes(x.t.id))]).filter((x) => x[0]) : L.map((x) => [x, []]);
  for (const [h, kids] of plan) {
    let s = t1 + i++ * 900;
    if (kids.length) {
      at(h.t.id, s, "brief"); s += 2400; at(h.t.id, s, "watch");
      let k = 0, d = s; for (const x of kids) d = Math.max(d, work(x, s + k++ * 700)); s = d;
      const bad = (h.r?.rv || []).filter((v) => !v.ok), say = (l) => l.map((v) => `ตรวจงาน${nm(team(v.team))}: ${v.ok ? "ผ่าน" : "ส่งกลับ"} ${v.note}`).join("\n");
      if (bad.length) { at(h.t.id, s, "read", 0, "", "review"); at(h.t.id, s + 900, "write", 2400, say(bad), "review"); s += 3700; at(h.t.id, s, "watch"); d = s; for (const x of kids) if (bad.some((v) => v.team === x.t.id)) d = Math.max(d, work(x, s, true)); s = d; }
      at(h.t.id, s, "read", 0, "", "review"); at(h.t.id, s + 1200, "write", 4200, say((h.r?.rv || []).filter((v) => v.ok)) + "\n" + full(h), "review"); s += 5400; at(h.t.id, s, "back"); s += 1600; at(h.t.id, s, "done");
    } else s = work(h, s);
    end = Math.max(end, s);
  }
  const N = L.map(({ t, m, r }) => { const q = (Q[t.id] || []).filter((x) => x.s <= e).at(-1); return { t, m, r, st: q?.st || "queue", step: q?.step || "", fix: !!q?.fix, txt: q?.d ? q.full.slice(0, Math.ceil(q.full.length * Math.min(1, (e - q.s) / q.d))) : "" }; });
  const u = end + PL.sum;
  if (e > u + PL.up) { S.play = null; setTimeout(() => draw(true)); }
  return { ceo: e < PL.send ? "recv" : e < t1 ? "triage" : e < end ? "watch" : e < u ? "sum" : "up", txt: e >= end && e < u ? c.summary.slice(0, Math.ceil(c.summary.length * (e - end) / PL.sum)) : "", N, busy: true, live: false };
}
const nm = (t) => t.name.replace(/ \(.*/, "");
function setHtml(id, h) { const x = $(id); if (x && x._h !== h) { x._h = h; x.innerHTML = h; } }
const pk = (txt, cls, x = 50) => `<span class="pk ${cls}" style="--x:${x}%">${txt}</span>`;
// โจทย์ที่โชว์ในห้องทำงาน: หน้าโจทย์ใช้โจทย์นั้น หน้าแรกใช้งานที่กำลังรันอยู่ หรือที่เลือกไว้ หรือล่าสุด
const feat = () => { const l = S.cases.filter(inBrand); return l.find((c) => S.run[c.id]) || l.find((c) => c.id === S.feat) || l[0]; };
const flowCase = () => (route().startsWith("case-") ? curCase() : feat());
const canPlay = (c) => c && !S.run[c.id] && c.summary && reps(c).length && reps(c).every((x) => x.r?.body);
const boss = (c, id) => (c.tier && headOf(id) ? nm(team(headOf(id))) : "CEO");
function label(c, x) {
  const up = boss(c, x.t.id), rv = x.step === "review";
  return { queue: `รองานจาก ${up}`, brief: "กำลังแตกงานให้ลูกทีม", watch: "รอผลจากลูกทีม", read: rv ? "กำลังอ่านผลของลูกทีม" : x.fix ? "รับงานกลับมาแก้" : "กำลังอ่านโจทย์", write: rv ? (/สถานะ\s*[:：]|สรุป\s*[:：]/.test(x.txt) ? `กำลังสรุปส่ง ${up}` : "กำลังตรวจงานลูกทีม") : x.fix ? "กำลังแก้ตามที่หัวหน้าสั่ง" : doing(x.txt), back: `กำลังส่งผลให้ ${up}`, done: `ส่งผลให้ ${up} แล้ว`, failed: "ทำไม่สำเร็จ", wait: "ยังไม่ได้เช็ค" }[x.st];
}
const LX = [100 / 6, 50, 500 / 6];
function paintFlow() {
  const c = flowCase(), box = $("flow"); if (!box || !c) return;
  const F = flow(c), n = F.N.length, by = (id) => F.N.find((x) => x.t.id === id), pre = ["recv", "triage"].includes(F.ceo) || !n, act = ["read", "write", "brief"], sent = (x) => ["back", "done"].includes(x.st);
  const wk = F.N.filter((x) => act.includes(x.st)), top = c.tier ? F.N.filter((x) => isHead(x.t.id)) : F.N, back = top.filter(sent).length, unit = c.tier ? "สาย" : "คน", vb = (x) => nm(x.t) + (x.st === "brief" ? " แตกงาน" : x.step === "review" ? " ตรวจงานลูกทีม" : x.fix ? " แก้งาน" : " เช็ค");
  box.classList.toggle("playing", !F.live);
  setHtml("f-now", esc({ recv: "โจทย์กำลังวิ่งจากคุณไปหา CEO", triage: "CEO กำลังดูว่าโจทย์นี้เป็นของสายไหน", sum: "CEO กำลังรีเช็คผลที่กรองมาแล้วสรุป", up: "CEO กำลังส่งสรุปกลับมาหาคุณ", done: c.tier ? `จบงานแล้ว ผ่านการกรองครบ ${top.length} สาย` : `จบงานแล้ว ${n} คนส่งผลครบ`, failed: "งานหยุดก่อนจบ กดเช็คต่อได้", watch: wk.length ? "กำลังทำ: " + wk.slice(0, 3).map(vb).join(", ") : back ? "กำลังรวบรวมผลที่กรองแล้ว" : "กำลังส่งงานลงไปที่หัวหน้าสาย" }[F.ceo]));
  setHtml("f-aum", `<span class="me-av" aria-hidden="true">ห</span><span><b>หัวหน้า</b><small>${F.ceo === "recv" ? "โยนโจทย์" : ["up", "done"].includes(F.ceo) ? "ได้รับสรุปแล้ว" : "รอดูผล"}</small><p>${esc(cut(c.text, 80))}</p></span>`);
  const cs = { recv: "กำลังรับโจทย์", triage: "กำลังแยกโจทย์", watch: `แจกงานแล้ว ได้ผลที่กรองแล้ว ${back} จาก ${top.length} ${unit}`, sum: "กำลังรีเช็คและเขียนสรุป", up: "ส่งสรุปให้หัวหน้า", done: "ส่งสรุปแล้ว", failed: "หยุดอยู่" }[F.ceo];
  setHtml("f-ceo", `<div class="${["triage", "sum", "recv"].includes(F.ceo) ? "busy" : ""}">${hero(team("ceo"))}</div><span><b>CEO</b><small>${cs}</small><p id="f-ct"></p></span>`);
  $("f-ct").textContent = F.ceo === "sum" ? tail(F.txt) || "กำลังอ่านผลจากหัวหน้าสาย" : F.ceo === "triage" ? "อ่านโจทย์ แล้วดูว่าต้องส่งลงสายไหน ถึงใคร" : cut(c.understand || "", 110);
  setHtml("f-l1", F.ceo === "recv" ? pk("โจทย์", "dn") : F.ceo === "up" ? pk("สรุป", "up") : "");
  const LN = LINES.map((l) => { const h = by(l.head), k = F.N.filter((x) => l.team.includes(x.t.id)), all = h ? [h, ...k] : k; return { l, h, k, on: !!all.length, st: !all.length ? "off" : h ? h.st : k.every(sent) ? "done" : k.some((x) => act.includes(x.st)) ? "write" : "queue" }; });
  setHtml("f-l2", `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${LN.map((x, i) => `<path d="M50 0V50H${LX[i]}V100" class="${pre ? "" : x.st}"/>`).sort((a) => (a.includes('"off"') ? -1 : 1)).join("")}</svg>` + (pre ? "" : LN.map((x, i) => x.st === "brief" || (x.h && !x.k.length && x.st === "read") ? pk("งาน", "ed", LX[i]) : x.st === "back" ? pk("ผลที่กรองแล้ว", "eu", LX[i]) : "").join("")));
  const sig = (pre ? "scan" : F.N.map((x) => x.t.id + x.m.level).join()) + !!c.tier;
  const card = (x) => `<button class="wk ${isHead(x.t.id) ? "hd1" : ""}" data-card="${x.t.id}" style="--k:${color(x.t)}">${face(x.t)}<span><b>${nm(x.t)}${x.m.level === "owner" ? " <em>เจ้าของเรื่อง</em>" : ""}</b><small class="pt">${x.m.level === "lead" ? "กรองงานของสาย" : "เช็ค: " + esc(cut(x.m.part || x.t.own, 90))}</small><span class="tx"></span></span><span class="ss"></span></button>`;
  if (box._s !== sig || !$("f-team").firstChild) {
    box._s = sig; let i = 0;
    const chip = (id) => `<button class="cp" data-go="team-${id}" style="--i:${i++}" title="${nm(team(id))}">${face(team(id))}<span>${nm(team(id))}</span></button>`;
    $("f-team").innerHTML = LN.map(({ l, h, k, on }) => {
      const show = !pre && on, off = pre ? l.team : l.team.filter((id) => !k.some((x) => x.t.id === id));
      return `<section class="ln ${pre ? "scan" : on ? "" : "off"}" aria-label="${l.name}"><p class="s">${l.name}</p>${show && h ? card(h) : `<div class="wk hd1 idle" style="--i:${i++}">${face(team(l.head))}<span><b>${nm(team(l.head))}</b><small>${pre ? "หัวหน้าสาย" : on ? "โจทย์รอบนี้ยังไม่ได้ผ่านการกรองของหัวหน้าสาย" : "สายนี้ไม่เกี่ยวกับโจทย์นี้"}</small></span></div>`}${show && k.length ? `<div class="kids">${k.map((x) => `<div class="kd">${card(x)}</div>`).join("")}</div>` : ""}${off.length ? `<div class="cps">${off.map(chip).join("")}</div>` : ""}</section>`;
    }).join("");
  }
  if (!pre) for (const x of F.N) {
    const w = $("f-team").querySelector(`[data-card="${x.t.id}"]`); if (!w) continue;
    const tx = w.querySelector(".tx"), ss = w.querySelector(".ss"), hd = isHead(x.t.id);
    w.className = `wk ${hd ? "hd1 " : ""}${x.st}${act.includes(x.st) ? " busy" : ""}${x.fix ? " fix" : ""}`;
    const s = x.st === "write" ? tail(x.txt) : sent(x) ? x.r?.head || "" : x.st === "read" ? (x.fix ? "หัวหน้าสั่งแก้: " + (x.r?.fix || "") : x.step === "review" ? "เทียบผลของแต่ละคนกับงานที่สั่งไป" : x.r?.brief || "อ่านโจทย์และส่วนที่ได้รับมอบหมาย") : x.st === "brief" ? "ดูว่าลูกทีมแต่ละคนต้องเช็คอะไรให้ชัด" : "";
    if (tx.textContent !== s) tx.textContent = s;
    const v = c.tier && !hd && x.st === "done" && by(headOf(x.t.id))?.r?.rv?.filter((y) => y.team === x.t.id).at(-1), ok = v?.ok && by(headOf(x.t.id)).st !== "queue" && (F.live || sent(by(headOf(x.t.id))));
    const h = `<span>${label(c, x)}</span>` + (x.st === "done" ? badge(x.r?.verdict) : "") + (ok ? '<span class="ps">ผ่านการกรอง</span>' : "") + (x.st === "done" && x.r?.fix ? '<span class="ps">แก้แล้ว 1 รอบ</span>' : "");
    if (ss._h !== h) { ss._h = h; ss.innerHTML = h; }
    const kd = w.parentElement.classList.contains("kd") && w.parentElement, p = kd && (x.st === "read" ? pk(x.fix ? "ส่งกลับแก้" : "งาน", "kn" + (x.fix ? " no" : "")) : x.st === "back" ? pk("ผลเช็ค", "ku") : "");
    if (kd && kd._p !== p) { kd._p = p; kd.querySelector(".pk")?.remove(); if (p) kd.insertAdjacentHTML("beforeend", p); }
  }
  // ลำดับการส่งงาน ใหม่สุดอยู่บน
  const lg = [["หัวหน้า", "CEO", c.text]], went = (x) => !["queue", "wait"].includes(x.st), res = (x) => `${VER[x.r?.verdict]?.[0] || ""}: ${x.r?.head || ""}`;
  if (!pre && c.tier) for (const { l, h, k } of LN) {
    if (!h || !went(h)) continue; const H = nm(team(l.head)), RV = F.live || sent(h) ? h.r?.rv || [] : [];
    lg.push(["CEO", H, h.m.level === "lead" ? "ดูแลงานของสาย: " + k.map((x) => nm(x.t)).join(", ") : h.m.part || h.t.own]);
    for (const x of k) if (went(x)) lg.push([H, nm(x.t), x.r?.brief || x.m.part || x.t.own]);
    for (const v of RV) if (!v.ok) lg.push([H, nm(team(v.team)), "ส่งกลับแก้: " + v.note]);
    for (const x of k) if (sent(x)) lg.push([nm(x.t), H, (x.r?.fix ? "แก้แล้ว " : "") + res(x)]);
    for (const v of RV) if (v.ok) lg.push([H, "ตรวจ" + nm(team(v.team)), "ผ่าน" + (v.note ? ": " + v.note : "")]);
    if (sent(h)) lg.push([H, "CEO", res(h)]);
  } else if (!pre) { for (const x of F.N) if (went(x)) lg.push(["CEO", nm(x.t), x.m.part || x.t.own]); for (const x of F.N) if (sent(x)) lg.push([nm(x.t), "CEO", res(x)]); }
  if (["up", "done"].includes(F.ceo) && c.summary) lg.push(["CEO", "หัวหน้า", `สรุปรวมจากผลของ ${top.length} ${unit}`]);
  setHtml("f-log", lg.reverse().map(([a, b, t]) => `<li><b>${a} → ${b}</b><span>${esc(cut(t, 170))}</span></li>`).join(""));
}
setInterval(() => { if ($("flow")) paintFlow(); }, 300);
const flowBox = (c, solo) => `<section class="card flow ${solo ? "solo" : ""}" id="flow">${solo ? "" : `<div class="row ft">${S.cases.filter(inBrand).slice(0, 4).map((x) => `<button class="pill" data-feat="${esc(x.id)}" aria-pressed="${x.id === c.id}">${esc(cut(x.title, 38))}</button>`).join("")}<a class="btn" href="#case-${esc(c.id)}/sum">อ่านสรุปจาก CEO</a></div>`}<div class="fh"><div><small>${S.play?.id === c.id ? "กำลังเล่นย้อนหลังจากผลที่บันทึกไว้" : "ห้องทำงานสด"}</small><h2 id="f-now" role="status"></h2></div>${S.play?.id === c.id ? '<button data-a="noplay">ข้ามไปตอนจบ</button>' : canPlay(c) ? '<button class="lime" data-a="play">ดูการทำงานย้อนหลัง</button>' : ""}</div>
<div class="py"><p class="tl">ขั้น 1 ผู้บริหารสูงสุด</p><div class="nd" id="f-aum"></div><div class="lk v" id="f-l1"></div><p class="tl">ขั้น 2 แยกงานและสรุป</p><div class="nd ceo" id="f-ceo"></div><div class="lk" id="f-l2"></div><p class="tl">ขั้น 3 หัวหน้าสาย และขั้น 4 ลูกทีม</p><div class="tm" id="f-team"></div></div>
<h3>ใครส่งอะไรให้ใคร</h3><ol class="lg" id="f-log" tabindex="0" aria-label="ลำดับการส่งงาน"></ol></section>`;

let last = "", dirty = false;
// ---------- แถบข้อมูลด้านซ้าย ----------
S.fold = {};
const done = (c) => reps(c).filter((x) => x.r?.status === "done").length;
const bar = (n, m) => `<span class="pg"><i style="width:${m ? Math.round((n / m) * 100) : 0}%"></i></span>`;
const group = (k, name, more, html) => `<details class="gp" data-g="${k}" ${S.fold[k] ? "" : "open"}><summary>${name}<small>${more}</small></summary>${html}</details>`;
function side() {
  const c = route().startsWith("case-") ? curCase() : null, l = S.cases.filter(inBrand), scope = c ? [c] : l.filter(open), X = scope.flatMap(reps), n = X.filter((x) => x.r?.status === "done").length, V = Object.keys(VER).map((v) => [v, X.filter((x) => x.r?.status === "done" && x.r.verdict === v).length]);
  const rt = route(), pct = X.length ? n / X.length : 0, T = 23, wn = wins(), cnt = c ? { sum: c.summary && !S.run[c.id] ? "พร้อมอ่าน" : "", people: `${n}/${X.length}`, ask: c.missing?.length ? "ขาด " + c.missing.length : "" } : {};
  const ticks = Array.from({ length: T }, (_, i) => { const g = Math.PI * (1 - i / (T - 1)), p = (r) => (90 + r * Math.cos(g)).toFixed(1) + " " + (88 - r * Math.sin(g)).toFixed(1); return `<path d="M${p(62)}L${p(80)}" class="${X.length && i / (T - 1) <= pct && pct > 0 ? "on" : ""}"/>`; }).join("");
  const html = (wn.length ? group("page", c ? "โจทย์นี้" : "ภาพรวม", "", wn.map(([k, name, ic]) => `<button class="wn" data-w="${k}" ${win() === k ? 'aria-current="page"' : ""}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="${ICO[ic]}"/></svg><span>${name}</span>${cnt[k] ? `<small>${cnt[k]}</small>` : ""}</button>`).join("")) : "") +
    group("res", "ผลเช็ค", c ? "โจทย์นี้" : "โจทย์ที่เปิดอยู่", `<div class="ga"><svg viewBox="0 0 180 94" aria-hidden="true">${ticks}</svg><b>${n}/${X.length}</b><small>${!X.length ? "ยังไม่มีงานเช็ค" : n === X.length && scope.every((x) => reps(x).length && !S.run[x.id]) ? "ส่งผลครบแล้ว" : "คนที่ส่งผลแล้ว"}</small></div>${n ? `<div class="sb" aria-hidden="true">${V.filter((x) => x[1]).map(([v, k]) => `<i class="${v}" style="flex:${k}"></i>`).join("")}</div>` : ""}<div class="ls">${V.map(([v, k]) => `<button data-v="${v}" ${k ? "" : "disabled"}>${badge(v)}<b>${k}</b></button>`).join("")}</div>`) +
    (l.some((x) => x !== c) ? group("cs", c ? "โจทย์อื่น" : "โจทย์ล่าสุด", l.filter(open).length + " เปิดอยู่", l.filter((x) => x !== c).slice(0, 4).map((x) => `<a class="sc" href="#case-${esc(x.id)}" ${c?.id === x.id ? 'aria-current="page"' : ""}><span>${esc(cut(x.title, 44))}</span><small>${S.run[x.id] ? "กำลังทำงาน" : stText(x) || "เสร็จแล้ว"}<em>${done(x)}/${reps(x).length}</em></small>${bar(done(x), reps(x).length)}</a>`).join("")) : "") +
    (S.brands.length ? group("br", "แบรนด์", S.brands.length + " แบรนด์", S.brands.map((b) => `<button class="sr" data-bpick="${esc(b.id)}" aria-pressed="${S.brand === b.id}"><span>${esc(b.name)}</span><b>${S.cases.filter((x) => x.brand === b.id && open(x)).length}</b></button>`).join("")) : "") +
    (c ? "" : group("tm", "ทีมงาน", TEAMS.length + " ตำแหน่ง", ["ceo", ...LINES.flatMap((l) => [l.head, ...l.team])].map(team).map((t) => { const x = c && reps(c).find((y) => y.t.id === t.id), k = S.reports.filter((r) => inBrand(r) && r.team === t.id && r.verdict).length, w = working(t.id), v = x?.r?.status === "done" && VER[x.r.verdict] ? x.r.verdict : ""; return `<button class="sr ${headOf(t.id) ? "kid" : "ld"} ${w ? "busy on" : ""} ${c && !x && t.id !== "ceo" ? "dim" : ""}" data-go="team-${t.id}" ${rt === "team-" + t.id ? 'aria-current="page"' : ""}>${face(t)}<span>${t.name.replace(/ \(.*/, "")}${w ? "<small>กำลังทำงาน</small>" : ""}</span>${v ? `<i class="vi ${v}" title="${VER[v][0]}">${VER[v][1]}<span class="vh">${VER[v][0]}</span></i>` : c ? "" : `<b title="เรื่องที่เช็คแล้ว">${k || ""}</b>`}</button>`; }).join("")));
  const e = $("side-in"); if (e.dataset.h === html) return;
  const y = $("side").scrollTop, f = document.activeElement, i = e.contains(f) ? [...e.querySelectorAll("button,a,summary")].indexOf(f) : -1;
  e.innerHTML = html; e.dataset.h = html; $("side").scrollTop = y; if (i >= 0) e.querySelectorAll("button,a,summary")[i]?.focus({ preventScroll: true });
}
const menu = (on) => { document.body.classList.toggle("menu", on); $("mn").setAttribute("aria-expanded", on); if (on) $("side").focus(); };
addEventListener("hashchange", () => menu(false));
document.getElementById("shade").onclick = () => menu(false);
addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("menu")) { menu(false); $("mn").focus(); } });
document.addEventListener("toggle", (e) => { const g = e.target.dataset?.g; if (g) S.fold[g] = !e.target.open; }, true);

function draw(end) {
  const r = route(), t = r.startsWith("team-") && team(r.slice(5)), cid = r.startsWith("case-") ? r.slice(5) : "", isHome = !t && !cid && !["cases", "brands", "memory"].includes(r);
  const n = S.cases.filter((c) => inBrand(c) && open(c)).length;
  $("cnt").hidden = !n; $("cnt").textContent = n;
  document.querySelectorAll("nav a").forEach((a) => a.hash.slice(1) === (cid ? "cases" : t || isHome ? "home" : r) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  const full = r + "/" + win(), w0 = win();
  $("cmd").hidden = !isHome || !!w0;
  $("where").textContent = S.brand ? "กำลังดู " + bname(S.brand) : "ดูทุกแบรนด์";
  const v = $("view"), a = document.activeElement, same = last === full;
  // อย่าวาดทับระหว่างที่กำลังพิมพ์
  if (same && !end && a && v.contains(a) && /TEXTAREA|SELECT|INPUT/.test(a.tagName) && a.value) { dirty = true; return side(); }
  dirty = false;
  const fc = same && v.contains(a) ? (a.id ? "#" + CSS.escape(a.id) : a.dataset.pick ? `[data-pick="${a.dataset.pick}"]${a.className === "ar" ? `[aria-label="${a.getAttribute("aria-label")}"]` : ""}` : "") : "", arrow = a?.className === "ar" ? a.getAttribute("aria-label") : "";
  const sc = same ? [...v.querySelectorAll(".scroll,.th")].map((x) => x.scrollLeft) : [], od = same && !!v.querySelector("details[open]");
  v.innerHTML = t ? room(t) : cid ? caseView(cid) : r === "cases" ? casesView() : r === "brands" ? brandsView() : r === "memory" ? memoryView() : home();
  S.anim = false;
  v.querySelectorAll(".scroll,.th").forEach((x, i) => { x.scrollLeft = sc[i] || 0; });
  const th = v.querySelector(".th"), pr = th?.querySelector("[aria-pressed=true]"); if (pr) th.scrollLeft = pr.offsetLeft - th.offsetLeft - th.clientWidth / 2 + pr.clientWidth / 2;
  if (od) v.querySelector("details")?.setAttribute("open", "");
  const tb = v.querySelector(".tabs"), tp = tb?.querySelector("[aria-pressed=true]"); if (tp) tb.scrollLeft = tp.offsetLeft - tb.offsetLeft - 20;
  if ($("al-case")) drawAtt("case");
  if ($("flow")) paintFlow();
  if (fc) (arrow ? v.querySelector(`.ar[aria-label="${arrow}"]`) : v.querySelector(fc))?.focus({ preventScroll: true });
  if (!same) cid && S.run[cid] && $("flow") ? $("flow").scrollIntoView() : scrollTo(0, 0);
  if (t && (end || !same) && (S.chats[ck(t)] || []).length) $("log").lastElementChild?.scrollIntoView({ block: "nearest" });
  last = full;
  side();
}

// ---------- ปุ่มและฟอร์ม ----------
function sure(b, fn) {
  if (b.dataset.sure) return fn();
  const o = b.textContent; b.dataset.sure = 1; b.textContent = "กดอีกครั้งเพื่อลบ"; b.classList.add("hot");
  setTimeout(() => { delete b.dataset.sure; b.textContent = o; b.classList.remove("hot"); }, 4000);
}
const curCase = () => S.cases.find((c) => c.id === route().slice(5));
function pick(kind, id) { if (kind === "home") S.who = id; else S.sel[route().slice(5)] = id; S.anim = true; draw(true); }
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("button"); if (!b) return;
  const d = b.dataset, id = b.closest("[data-id]")?.dataset.id, t = team(route().slice(5));
  if (b.id === "mn" || b.id === "side-x") return menu(b.id === "mn" && !document.body.classList.contains("menu"));
  if (d.w !== undefined || d.m) { if (d.m) S.mode = d.m; menu(false); if (d.w === undefined) return draw(true); S.play = null; return toWin(d.w); }
  if (d.v !== undefined) { S.v = d.v; if (d.v) S.filter = "all"; menu(false); if (route() === "cases") return draw(true); return void (location.hash = "cases"); }
  if (d.bpick) { const s = $("brand"); s.value = S.brand === d.bpick ? "" : d.bpick; return s.dispatchEvent(new Event("change", { bubbles: true })); }
  if (d.go && VIEW) { S.who = d.go.slice(5); S.anim = true; menu(false); if (location.hash === "#home/team") return draw(true); return void (location.hash = "home/team"); }
  if (d.go) return void (location.hash = d.go);
  if (d.pick) return pick(d.kind, d.pick);
  if (d.rm) { S.att[d.rm].splice(+d.i, 1); return drawAtt(d.rm); }
  if (d.ex) { $("order").value = S.draft.order = d.ex; return $("order").focus(); }
  if (d.q) { $("msg").value = S.draft["c-" + ck(t)] = d.q; return $("msg").focus(); }
  if (d.f) { S.filter = d.f; return draw(true); }
  if (d.k) return S.ctl[d.k]?.abort();
  if (d.add) return addRole(curCase(), d.add);
  if (d.feat) { S.feat = d.feat; const f = feat(); S.play = canPlay(f) ? { id: f.id, t0: now() } : null; return draw(true); }
  const c = flowCase();
  if (d.card) { S.sel[c.id] = d.card; S.play = null; S.anim = true; return void (location.hash = "case-" + c.id + "/people"); }
  switch (d.a) {
    case "play": S.play = { id: c.id, t0: now() }; draw(true); return curCase() && $("flow").scrollIntoView();
    case "noplay": S.play = null; return draw(true);
    case "stop": S.run[c.id] = "stop"; for (const k in S.ctl) if (k.startsWith(c.id + "~") || k === "s-" + c.id) S.ctl[k].abort(); return note("หยุดแล้ว ส่วนที่เช็คเสร็จยังอยู่ครบครับ");
    case "resume": return resume(c);
    case "close": return save("cases/" + c.id, { status: "closed", upd: now() }, "update");
    case "reopen": return save("cases/" + c.id, { status: "done", upd: now() }, "update");
    case "del": return sure(b, async () => { try { for (const r of S.reports.filter((x) => x.case === c.id)) await db.doc("reports/" + r.id).delete(); await db.doc("cases/" + c.id).delete(); location.hash = "cases"; } catch { note("ลบไม่สำเร็จครับ"); } });
    case "delmem": return sure(b, () => db.doc("memory/" + id).delete().catch(() => note("ลบไม่สำเร็จครับ")));
    case "usebrand": setBrand(id); location.hash = "home"; return;
    case "editbrand": S.edit = id; delete S.draft.bn; delete S.draft.bt; draw(true); return $("bn").focus();
    case "noedit": S.edit = ""; delete S.draft.bn; delete S.draft.bt; return draw(true);
    case "delbrand": return sure(b, () => db.doc("brands/" + id).delete().then(() => { if (S.edit === id) S.edit = ""; }, () => note("ลบไม่สำเร็จครับ")));
    case "clearchat": return sure(b, async () => { const k = ck(t); if (await save("chats/" + k, { msgs: [] })) { S.chats[k] = []; draw(true); } });
  }
});
document.addEventListener("submit", async (ev) => {
  ev.preventDefault(); const f = ev.target.id;
  if (f === "askf") { const x = $("order").value.trim(); if (!x && !S.att.home.length) return note("พิมพ์โจทย์หรือแนบไฟล์ก่อนครับ"); $("send").disabled = true; throwCase(x || "ช่วยเช็คไฟล์ที่แนบว่าเป็นยังไง").finally(() => ($("send").disabled = false)); setTimeout(() => ($("send").disabled = false), 1500); }
  if (f === "moref") { const x = $("more").value.trim(); if (!x && !S.att.case.length) return note("ใส่ข้อมูลเพิ่มก่อนครับ"); recheck(curCase(), x); }
  if (f === "qf") { const x = $("q").value.trim(), c = curCase(), r = S.reports.find((y) => y.id === ev.target.dataset.r); if (x && r && ready()) { $("q").value = ""; askReport(c, r, x); } }
  if (f === "chatf") { const m = $("msg"), x = m.value.trim(), t = team(route().slice(5)); if (!x || !ready()) return; m.value = ""; S.draft["c-" + ck(t)] = ""; talk(t, x); }
  if (f === "bf") {
    const name = $("bn").value.trim(), info = cut($("bt").value.trim(), 20000), old = brandOf(S.edit);
    if (!name) return note("ใส่ชื่อแบรนด์ก่อนครับ");
    if (!ready()) return;
    if (await save("brands/" + (old?.id || newId("brands")), { name, info, at: old?.at || now() })) { S.edit = ""; delete S.draft.bn; delete S.draft.bt; draw(true); note(`บันทึก ${name} แล้วครับ`); }
  }
  if (f === "memf") { const x = $("mt").value.trim(); if (!x || !ready()) return; if (await remember(x, $("ms").value, "หัวหน้า")) { S.draft.mt = ""; $("mt").value = ""; draw(true); } }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing && ((e.target.id === "msg" && !e.shiftKey) || (/^(order|more|q)$/.test(e.target.id) && (e.ctrlKey || e.metaKey)))) { e.preventDefault(); e.target.form.requestSubmit(); }
  const p = e.target.closest?.(".reel [data-pick]");
  if (p && (e.key === "ArrowLeft" || e.key === "ArrowRight")) { e.preventDefault(); const l = [...document.querySelectorAll(".th [data-pick]")], i = l.findIndex((x) => x.getAttribute("aria-pressed") === "true"), n = l[(i + (e.key === "ArrowRight" ? 1 : -1) + l.length) % l.length].dataset.pick; pick(p.dataset.kind, n); document.querySelector(`.th [data-pick="${n}"]`)?.focus({ preventScroll: true }); }
});
document.addEventListener("input", (e) => {
  const i = e.target.id, t = team(route().slice(5));
  if (i === "msg") S.draft["c-" + ck(t)] = e.target.value; else if (["mt", "bn", "bt", "order"].includes(i)) S.draft[i] = e.target.value;
  else if (i === "more") S.draft["more-" + route().slice(5)] = e.target.value; else if (i === "q") S.draft["q-" + e.target.form.dataset.r] = e.target.value;
});
document.addEventListener("change", (e) => {
  if (e.target.id === "brand") setBrand(e.target.value);
  if (e.target.type === "file") { const l = [...e.target.files], w = e.target.id.slice(3); e.target.value = ""; addFiles(w, l); }
});
document.addEventListener("paste", (e) => { const l = [...(e.clipboardData?.files || [])], w = { order: "home", more: "case" }[e.target.id]; if (l.length && w) { e.preventDefault(); addFiles(w, l); } });
document.addEventListener("focusout", () => setTimeout(() => dirty && draw(), 200));
addEventListener("hashchange", (e) => { S.play = null; if (new URL(e.oldURL).hash.split("/")[0] !== new URL(e.newURL).hash.split("/")[0]) S.att.case = []; draw(); });

// ---------- เริ่มระบบ ----------
$("ex").innerHTML = ["ยอดขายเดือนนี้ตก 30% ทั้งที่ค่าแอดเท่าเดิม", "แบรนด์อยากลด 50% วันเลขเบิ้ล ทำได้ไหม", "คลิปวิวหลักล้านแต่ไม่มีคนซื้อ"].map((x) => `<button type="button" data-ex="${x}">${x}</button>`).join("");
function start(d = {}) {
  if (d.draft) S.draft = d.draft;
  if (d.edit) S.edit = d.edit;
  if (d.who) S.who = d.who;
  if (S.draft.order) $("order").value = S.draft.order;
  draw();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ draft: S.draft, edit: S.edit, who: S.who }));
draw();
hot?.ready ? hot.ready(start) : start(hot?.data ?? {});
(async () => {
  const use = (n) => window.claude?.use ? window.claude.use(n).catch(() => null) : null;
  [db, sample] = await Promise.all([use("db"), use("sample")]);
  if (!db || !sample) { failed = true; db = null; draw(); return note("เบราว์เซอร์นี้เก็บข้อมูลไม่ได้ ลองปิดโหมดไม่ระบุตัวตนครับ", true); }
  const lim = await sample.limits().catch(() => null); canTools = !!lim?.tools; imgLim = lim?.images || null;
  const slow = setTimeout(() => note("โหลดข้อมูลช้ากว่าปกติ กำลังลองต่อให้ครับ", true), 10000), seen = new Set();
  const sub = (c, q, set) => q.onSnapshot((s) => {
    set(s.docs.map((x) => ({ id: x.id, ...x.data() })));
    if (!s.metadata.fromCache) { seen.add(c); if (seen.size === 5 && !loaded) { loaded = true; clearTimeout(slow); note(""); drawBrand(); if (route() === "home" && !win() && canPlay(feat()) && !matchMedia("(prefers-reduced-motion:reduce)").matches) S.play = { id: feat().id, t0: now() }; } }
    draw();
  }, () => { clearTimeout(slow); failed = true; note("เชื่อมต่อข้อมูลไม่ได้ ลองเปิดหน้านี้ใหม่ครับ", true); });
  sub("brands", db.collection("brands").orderBy("at", "asc"), (l) => { S.brands = l; drawBrand(); });
  sub("cases", db.collection("cases").orderBy("at", "desc").limit(150), (l) => { S.cases = l; });
  sub("reports", db.collection("reports").orderBy("at", "desc").limit(900), (l) => { S.reports = l; });
  sub("memory", db.collection("memory").orderBy("at", "desc").limit(300), (l) => { S.memory = l; });
  sub("chats", db.collection("chats"), (l) => { for (const c of l) if (S.live["c-" + c.id] === undefined) S.chats[c.id] = [...(c.msgs || [])]; });
})();
}
