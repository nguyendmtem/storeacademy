// StoreAcademy: cổng API duy nhất. Mỗi lệnh tự kiểm tra phiên, vai trò và phạm vi quán.
// verify_jwt tắt vì hàm này dùng phiên đăng nhập riêng (bảng sessions).
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const GRACE = 60_000, HOURS = 12, DEFAULT_PW = '12345';

class AppError extends Error { code: string; constructor(m: string, code = 'VALID') { super(m); this.code = code; } }
const fail = (m: string, code?: string): never => { throw new AppError(m, code); };
const run = async (q: any) => { const { data, error } = await q; if (error) throw error; return data; };
const all = async (make: () => any, max = 5000) => { const out: any[] = []; for (let i = 0; i < max; i += 1000) { const p = await run(make().range(i, i + 999)); out.push(...p); if (p.length < 1000) break; } return out; };
const str = (v: any, n = 200) => String(v ?? '').trim().slice(0, n);
const up = (v: any) => str(v, 40).toUpperCase();
const int = (v: any, lo: number, hi: number, d: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
const date = (v: any) => /^\d{4}-\d{2}-\d{2}$/.test(String(v ?? '')) ? String(v) : '';
const uid = (p: string) => p + crypto.randomUUID().replace(/-/g, '').slice(0, 16);
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const ms = (t: string) => new Date(t).getTime();
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const shuffle = (a: any[]) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const list = (v: any, n = 2000) => Array.isArray(v) ? [...new Set(v.slice(0, n).map(x => str(x, 60)).filter(Boolean))] : [];

const toExam = (r: any) => ({ ...r.doc, id: r.id, status: r.status, by: r.owner, created: ms(r.created_at) });
const getExam = async (id: any) => { const r = await run(db.from('exams').select('*').eq('id', str(id, 40)).maybeSingle()); return r && toExam(r); };
const allExams = async () => (await all(() => db.from('exams').select('*').order('created_at', { ascending: false }))).map(toExam);
const toStaff = (r: any) => ({ id: r.id, name: r.name, store: r.store, pos: r.pos, join: r.joined, active: r.active });
const HEAD = 'id,exam,title,staff,name,store,pos,score,right_n,total,need,passed,secs,auto,at';
const toHead = (r: any) => ({ id: r.id, ex: r.exam, title: r.title, staff: r.staff, name: r.name, store: r.store, pos: r.pos, score: Number(r.score), right: r.right_n, total: r.total, need: r.need, passed: r.passed, secs: r.secs, auto: r.auto, at: ms(r.at) });
const toFull = (r: any) => ({ ...toHead(r), items: r.items });

function isFor(x: any, s: any) {
  const a = x.assign, inStore = !a.stores.length || a.stores.includes(s.store);
  return a.type === 'ALL' || (a.type === 'STORES' && a.stores.includes(s.store)) || (a.type === 'POS' && inStore && a.pos.includes(s.pos)) || (a.type === 'STAFF' && a.staff.includes(s.id));
}
const canEdit = (s: any, x: any) => s.role === 'store' ? x.by === 'store:' + s.store : s.admin || x.by === s.user;
const myStores = async (s: any) => {
  let q = db.from('stores').select('code,name,email,dm,active,must').order('code');
  if (s.role === 'store') q = q.eq('code', s.store); else if (!s.admin) q = q.eq('dm', s.user);
  return await run(q);
};
const scope = async (s: any): Promise<string[]> => (await myStores(s)).map((x: any) => x.code);
const inScope = async (s: any, store: string, m = 'Dữ liệu không thuộc quán của bạn.') => { if (!(await scope(s)).includes(store)) fail(m, 'FORBIDDEN'); };
const visible = (s: any, x: any, codes: string[], staff: any[]) => canEdit(s, x) || (s.role === 'dm' ? (x.by.startsWith('store:') ? codes.includes(x.by.slice(6)) : x.status !== 'draft') : x.status !== 'draft' && staff.some(p => isFor(x, p)));

function cleanAns(v: any) {
  const o: Record<string, number[]> = {};
  if (v && typeof v === 'object') for (const k of Object.keys(v).slice(0, 300)) { const a = Array.isArray(v[k]) ? [...new Set(v[k].filter((n: any) => Number.isInteger(n) && n >= 0 && n < 6))] as number[] : []; if (a.length) o[k.slice(0, 40)] = a; }
  return o;
}
async function grade(a: any, x: any, ans: any, auto: boolean, at = Date.now()) {
  const p = await run(db.from('staff').select('*').eq('id', a.staff).single());
  let got = 0, sum = 0, right = 0;
  const items = a.ord.map((o: any) => x.qs.find((q: any) => q.id === o.q)).filter(Boolean).map((q: any) => {
    const sel = (ans[q.id] || []).slice().sort(), cor = q.opts.map((o: any, i: number) => o.c ? i : -1).filter((i: number) => i >= 0);
    const ok = sel.length === cor.length && sel.every((v: number, i: number) => v === cor[i]); sum += q.pts; if (ok) { got += q.pts; right++; }
    return { q: q.id, text: q.text, opts: q.opts.map((o: any) => o.t), sel, cor, ok, expl: q.expl };
  });
  const score = sum ? Math.round(got / sum * 1000) / 10 : 0;
  const row = { id: uid('r'), attempt: a.id, exam: x.id, title: x.title, staff: a.staff, name: p.name, store: a.store, pos: p.pos, score, right_n: right, total: items.length, need: x.pass, passed: sum > 0 && got / sum * 100 >= x.pass - 1e-9, secs: Math.max(1, Math.round((Math.min(at, ms(a.end_at)) - ms(a.start_at)) / 1000)), auto, at: new Date(at).toISOString(), items };
  const { error } = await db.from('results').insert(row);
  if (error && error.code !== '23505') throw error; // 23505: đã có kết quả (bấm nộp hai lần)
  await run(db.from('attempts').update({ done: true, ans }).eq('id', a.id));
  return error ? await run(db.from('results').select('*').eq('attempt', a.id).single()) : row;
}
/* Bài bỏ dở quá giờ: chấm theo bản lưu gần nhất. */
async function sweep(staff?: string) {
  let q = db.from('attempts').select('*').eq('done', false).lt('end_at', new Date(Date.now() - GRACE).toISOString()).limit(50);
  if (staff) q = q.eq('staff', staff);
  for (const a of await run(q)) { const x = await getExam(a.exam); if (x) await grade(a, x, a.ans, true, ms(a.end_at)); else await run(db.from('attempts').update({ done: true }).eq('id', a.id)); }
}
const busy = async (id: string) => (await run(db.from('attempts').select('id').eq('exam', id).eq('done', false).gt('end_at', new Date(Date.now() - GRACE).toISOString()))).length;
const payload = (a: any, x: any) => ({ id: a.id, ex: x.id, title: x.title, mode: x.mode, left: ms(a.end_at) - Date.now(), ans: a.ans || {}, qs: a.ord.map((o: any) => { const q = x.qs.find((y: any) => y.id === o.q); return q && { id: q.id, text: q.text, multi: q.opts.filter((p: any) => p.c).length > 1, opts: o.o.filter((i: number) => q.opts[i]).map((i: number) => ({ i, t: q.opts[i].t })) }; }).filter(Boolean) });

/* ---------- Phiên ---------- */
async function profile(role: string, id: string) {
  if (role === 'staff') { const p = await run(db.from('staff').select('*,stores(name,active)').eq('id', id).maybeSingle()); return p?.active && p.stores?.active ? { role, id: p.id, name: p.name, store: p.store, storeName: p.stores.name, pos: p.pos } : null; }
  if (role === 'store') { const s = await run(db.from('stores').select('code,name,active,must').eq('code', id).maybeSingle()); return s?.active ? { role, store: s.code, name: s.name, must: s.must } : null; }
  const u = await run(db.from('dms').select('username,name,admin,active,must').eq('username', id).maybeSingle()); return u?.active ? { role, user: u.username, name: u.name, admin: u.admin, must: u.must } : null;
}
const dropSessions = (role: string, subject: string, keep = '') => run(db.from('sessions').delete().eq('role', role).eq('subject', subject).neq('token_hash', keep));

async function login(d: any) {
  const role = ['staff', 'store', 'dm'].includes(d.role) ? d.role : fail('Vai trò không hợp lệ.');
  const id = role === 'staff' ? up(d.id) : role === 'store' ? up(d.store) : str(d.user, 40).toLowerCase(), key = role + ':' + id;
  if (!id) fail('Nhập đủ thông tin đăng nhập.');
  const f = await run(db.from('login_fails').select('*').eq('key', key).maybeSingle());
  if (f && f.n >= 8 && ms(f.until) > Date.now()) fail('Đăng nhập sai quá nhiều lần. Thử lại sau 10 phút.');
  let ok = false;
  if (role === 'staff') { const p = await run(db.from('staff').select('store').eq('id', id).maybeSingle()); ok = !!p && p.store === up(d.store); }
  else ok = await run(db.rpc('check_pw', { p_role: role, p_id: id, p_pw: str(d.pw, 100) }));
  if (!ok) { await run(db.rpc('add_fail', { p_key: key })); fail(role === 'staff' ? 'MSNV hoặc mã quán chưa đúng.' : 'Tài khoản hoặc mật khẩu chưa đúng.'); }
  const me = await profile(role, id); if (!me) fail('Tài khoản đang bị khóa.');
  await run(db.from('login_fails').delete().eq('key', key));
  const token = crypto.randomUUID() + crypto.randomUUID();
  await run(db.from('sessions').delete().lt('expires_at', new Date().toISOString()));
  await run(db.from('sessions').insert({ token_hash: await sha(token), role, subject: id, expires_at: new Date(Date.now() + HOURS * 36e5).toISOString() }));
  return { token, me };
}

const API: Record<string, (s: any, d: any, h: string) => Promise<any>> = {
  'auth.me': async s => ({ me: s }),
  'auth.logout': async (_s, _d, h) => { await run(db.from('sessions').delete().eq('token_hash', h)); return {}; },
  'auth.password': async (s, d, h) => {
    if (s.role === 'staff') fail('Không có quyền.', 'FORBIDDEN');
    const id = s.role === 'store' ? s.store : s.user, pw = str(d.pw, 100);
    if (!await run(db.rpc('check_pw', { p_role: s.role, p_id: id, p_pw: str(d.old, 100) }))) fail('Mật khẩu hiện tại chưa đúng.');
    if (pw.length < 6 || /^(123456|1234567|12345678|111111|000000)$/.test(pw)) fail('Mật khẩu mới cần ít nhất 6 ký tự và khó đoán hơn.');
    await run(db.rpc('set_pw', { p_role: s.role, p_id: id, p_pw: pw, p_must: false })); await dropSessions(s.role, id, h); return {};
  },

  'staff.home': async s => {
    await sweep(s.id);
    const [ex, at, rs] = await Promise.all([allExams(), run(db.from('attempts').select('id,exam,end_at,done').eq('staff', s.id)), all(() => db.from('results').select(HEAD).eq('staff', s.id).order('at', { ascending: false }))]);
    const t = today(), hist = rs.map(toHead);
    const exams = ex.filter(x => x.status !== 'draft' && isFor(x, s)).map(x => {
      const a = at.filter((y: any) => y.exam === x.id), r = hist.filter(y => y.ex === x.id), open = a.find((y: any) => !y.done);
      const state = open ? 'doing' : x.status === 'closed' ? 'closed' : t < x.start ? 'soon' : x.end && t > x.end ? 'late' : a.length >= x.max ? 'used' : 'open';
      return { id: x.id, title: x.title, desc: x.desc, dur: x.dur, pass: x.pass, max: x.max, start: x.start, end: x.end, n: x.qs.length, used: a.length, best: r.length ? Math.max(...r.map(y => y.score)) : null, passed: r.some(y => y.passed), state, left: open ? ms(open.end_at) - Date.now() : 0 };
    }).filter(x => x.state !== 'closed' || x.used);
    return { exams, history: hist.map(r => ({ ...r, review: !!ex.find(x => x.id === r.ex)?.review })) };
  },
  'staff.start': async (s, d) => {
    await sweep(s.id);
    const x = await getExam(d.id); if (!x || !isFor(x, s)) fail('Không tìm thấy bài kiểm tra.');
    const at = await run(db.from('attempts').select('*').eq('exam', x.id).eq('staff', s.id)), open = at.find((a: any) => !a.done); if (open) return payload(open, x);
    const t = today(); if (x.status !== 'open' || t < x.start || (x.end && t > x.end)) fail('Bài kiểm tra hiện không mở.');
    if (at.length >= x.max) fail('Bạn đã dùng hết ' + x.max + ' lượt.');
    const ord = (x.shufQ ? shuffle(x.qs) : x.qs).map((q: any) => { const o = q.opts.map((_: any, i: number) => i); return { q: q.id, o: x.shufO ? shuffle(o) : o }; });
    const now = Date.now(), a = { id: uid('a'), exam: x.id, staff: s.id, store: s.store, start_at: new Date(now).toISOString(), end_at: new Date(now + x.dur * 6e4).toISOString(), ord, ans: {} };
    const { error } = await db.from('attempts').insert(a);
    if (error?.code === '23505') return payload(await run(db.from('attempts').select('*').eq('exam', x.id).eq('staff', s.id).eq('done', false).single()), x);
    if (error) throw error; return payload(a, x);
  },
  'staff.save': async (s, d) => {
    const r = await run(db.from('attempts').update({ ans: cleanAns(d.ans) }).eq('id', str(d.id, 40)).eq('staff', s.id).eq('done', false).gt('end_at', new Date(Date.now() - GRACE).toISOString()).select('id'));
    if (!r.length) fail('Bài đã nộp hoặc hết giờ.', 'DONE'); return {};
  },
  'staff.submit': async (s, d) => {
    const a = await run(db.from('attempts').select('*').eq('id', str(d.id, 40)).eq('staff', s.id).maybeSingle()); if (!a) fail('Không tìm thấy bài làm.', 'DONE');
    const x = await getExam(a.exam); if (!x) fail('Đề này đã bị xóa.', 'DONE');
    const late = Date.now() > ms(a.end_at) + GRACE, r = a.done ? await run(db.from('results').select('*').eq('attempt', a.id).single()) : await grade(a, x, late ? a.ans : cleanAns(d.ans), late || !!d.auto);
    return x.review ? toFull(r) : { ...toHead(r), items: null };
  },
  'staff.review': async (s, d) => { const r = await run(db.from('results').select('*').eq('id', str(d.id, 40)).eq('staff', s.id).maybeSingle()); if (!r || !(await getExam(r.exam))?.review) fail('Bài này không mở xem đáp án.'); return toFull(r); },

  'mgr.load': async s => {
    await sweep();
    const stores = await myStores(s), codes = stores.map((x: any) => x.code);
    const [st, rs, ex, wr, dms, op] = await Promise.all([all(() => db.from('staff').select('*').in('store', codes).order('id')), all(() => db.from('results').select(HEAD).in('store', codes).order('at', { ascending: false })), allExams(), run(db.rpc('wrong_top', { p_stores: codes })), s.admin ? run(db.from('dms').select('username,name,admin,active').order('username')) : null, all(() => db.from('attempts').select('exam,staff').eq('done', false).in('store', codes).order('id'))]);
    const staff = st.map(toStaff), results = rs.map(toHead), doing = new Set(op.map((a: any) => a.exam + '|' + a.staff)), by: Record<string, any[]> = {};
    results.forEach(r => (by[r.ex + '|' + r.staff] ||= []).push(r));
    const exams = ex.filter(x => visible(s, x, codes, staff)).map(x => {
      const rows = staff.filter(p => p.active && isFor(x, p)).map(p => { const k = x.id + '|' + p.id, r = by[k] || []; return { id: p.id, name: p.name, store: p.store, pos: p.pos, tries: r.length, best: r.length ? Math.max(...r.map(y => y.score)) : null, st: r.some(y => y.passed) ? 'pass' : r.length ? 'fail' : doing.has(k) ? 'doing' : 'none' }; });
      const { qs, ...h } = x; return { ...h, n: qs.length, can: canEdit(s, x), rows };
    });
    return { stores, staff, exams, results, dms: dms && dms.map((u: any) => ({ user: u.username, name: u.name, admin: u.admin, active: u.active })), wrong: wr.map((w: any) => ({ ...w, rate: Math.round(w.bad / w.n * 100) })) };
  },
  'mgr.exam': async (s, d) => { const x = await getExam(d.id); if (!x || !canEdit(s, x)) fail('Không tìm thấy đề hoặc đề do người khác tạo.'); return x; },
  'mgr.review': async (s, d) => { const r = await run(db.from('results').select('*').eq('id', str(d.id, 40)).maybeSingle()); if (!r) fail('Không tìm thấy bài làm.'); await inScope(s, r.store); return toFull(r); },
  'mgr.examSave': async (s, d) => {
    const i = d.exam || {}, old = i.id ? await getExam(i.id) : null; if (i.id && !old) fail('Không tìm thấy đề.'); if (old && !canEdit(s, old)) fail('Đề do người khác tạo, chỉ xem được.', 'FORBIDDEN');
    const keep = new Set((old?.qs || []).map((q: any) => q.id)), used = new Set();
    if (!Array.isArray(i.qs) || !i.qs.length || i.qs.length > 200) fail('Đề cần từ 1 đến 200 câu hỏi.');
    const qs = i.qs.map((q: any, n: number) => {
      const opts = (Array.isArray(q.opts) ? q.opts : []).map((o: any) => ({ t: str(o?.t, 1000), c: !!o?.c })).filter((o: any) => o.t).slice(0, 6), text = str(q.text, 3000);
      if (!text || opts.length < 2 || !opts.some((o: any) => o.c)) fail('Câu ' + (n + 1) + ' cần nội dung, ít nhất 2 đáp án và 1 đáp án đúng.');
      const id = keep.has(q.id) && !used.has(q.id) ? q.id : uid('q'); used.add(id); return { id, text, pts: int(q.pts, 1, 100, 1), expl: str(q.expl, 1500), opts };
    });
    const title = str(i.title); if (!title) fail('Nhập tên bài kiểm tra.');
    const start = date(i.start) || today(), end = date(i.end); if (end && end < start) fail('Hạn cuối phải sau ngày mở.');
    const doc = { title, desc: str(i.desc, 500), dur: int(i.dur, 1, 300, 15), pass: int(i.pass, 1, 100, 80), max: int(i.max, 1, 50, 1), start, end, mode: i.mode === 'all' ? 'all' : 'single', shufQ: !!i.shufQ, shufO: !!i.shufO, review: !!i.review, assign: await assign(s, i.assign || {}), qs };
    const status = ['draft', 'open', 'closed'].includes(i.status) ? i.status : 'draft';
    if (old) {
      const sig = (l: any[]) => JSON.stringify(l.map(q => [q.id, q.text, q.pts, q.opts.map((o: any) => [o.t, o.c])])), n = await busy(old.id);
      if (n && sig(old.qs) !== sig(qs)) fail('Đang có ' + n + ' nhân viên làm đề này nên chưa sửa được câu hỏi. Hãy thử lại sau khi họ nộp bài.');
      await run(db.from('exams').update({ doc, status }).eq('id', old.id));
    } else await run(db.from('exams').insert({ id: uid('e'), owner: s.role === 'store' ? 'store:' + s.store : s.user, status, doc }));
    return {};
  },
  'mgr.examStatus': async (s, d) => { const x = await getExam(d.id); if (!x || !canEdit(s, x)) fail('Không sửa được đề này.', 'FORBIDDEN'); if (!['draft', 'open', 'closed'].includes(d.status)) fail('Trạng thái không hợp lệ.'); await run(db.from('exams').update({ status: d.status }).eq('id', x.id)); return {}; },
  'mgr.examCopy': async (s, d) => {
    const x = await getExam(d.id), codes = await scope(s), staff = (await all(() => db.from('staff').select('*').in('store', codes).order('id'))).map(toStaff); if (!x || !visible(s, x, codes, staff)) fail('Không tìm thấy đề.');
    const { id: _i, status: _s, by, created: _c, ...doc } = x; doc.title += ' (bản sao)'; doc.qs = doc.qs.map((q: any) => ({ ...q, id: uid('q') }));
    if (s.role === 'store' || (!s.admin && by !== s.user)) doc.assign = { type: 'STORES', stores: codes, pos: [], staff: [] };
    await run(db.from('exams').insert({ id: uid('e'), owner: s.role === 'store' ? 'store:' + s.store : s.user, status: 'draft', doc })); return {};
  },
  'mgr.examDelete': async (s, d) => { const x = await getExam(d.id); if (!x || !canEdit(s, x)) fail('Không xóa được đề này.', 'FORBIDDEN'); const n = await busy(x.id); if (n) fail('Đang có ' + n + ' nhân viên làm đề này, chưa xóa được.'); await sweep(); await run(db.from('exams').delete().eq('id', x.id)); return {}; },

  'mgr.staffSave': async (s, d) => {
    const p = d.staff || {}, id = up(p.id), store = s.role === 'store' ? s.store : up(p.store), codes = d._codes || await scope(s);
    if (!/^[A-Z0-9_-]{2,20}$/.test(id)) fail('MSNV gồm 2–20 chữ hoặc số.'); if (str(p.name).length < 2) fail('Nhập họ tên.'); if (!codes.includes(store)) fail('Chọn quán trong khu vực của bạn.');
    const row = { name: str(p.name, 80), store, pos: str(p.pos, 40) || 'Barista', joined: date(p.join) };
    if (d.isNew) { const { error } = await db.from('staff').insert({ id, ...row }); if (error?.code === '23505') fail('Mã này đã có trong hệ thống.'); if (error) throw error; }
    else { const old = await run(db.from('staff').select('store').eq('id', id).maybeSingle()); if (!old || !codes.includes(old.store)) fail('Không tìm thấy nhân viên.'); await run(db.from('staff').update(row).eq('id', id)); }
    return {};
  },
  'mgr.staffBulk': async (s, d, h) => { const _codes = await scope(s), skip: string[] = []; let added = 0; for (const p of (Array.isArray(d.rows) ? d.rows : []).slice(0, 300)) try { await API['mgr.staffSave'](s, { staff: { ...p, store: d.store }, isNew: true, _codes }, h); added++; } catch (e) { if (!(e instanceof AppError)) throw e; skip.push((up(p?.id) || '(trống mã)') + ': ' + e.message); } return { added, skip }; },
  'mgr.staffToggle': async (s, d) => { const p = await person(s, d.id); await run(db.from('staff').update({ active: !p.active }).eq('id', p.id)); return {}; },
  'mgr.staffDelete': async (s, d) => { const p = await person(s, d.id), { error } = await db.from('staff').delete().eq('id', p.id); if (error?.code === '23503') fail('Nhân viên đã có bài làm. Hãy khóa tài khoản để giữ lịch sử.'); if (error) throw error; await dropSessions('staff', p.id); return {}; },

  'dm.storeSave': async (s, d) => {
    const x = d.store || {}, code = up(x.code), name = str(x.name, 100), email = str(x.email, 300); if (!/^[A-Z0-9_-]{2,20}$/.test(code) || !name) fail('Nhập mã quán và tên quán.');
    const row: any = { name, email, active: x.active !== false }; if (s.admin) { row.dm = str(x.dm, 40).toLowerCase() || s.user; if (!await run(db.from('dms').select('username').eq('username', row.dm).maybeSingle())) fail('Không tìm thấy tài khoản DM phụ trách.'); }
    if (d.isNew) { const { error } = await db.from('stores').insert({ code, dm: s.user, ...row, pw: '!' }); if (error?.code === '23505') fail('Mã quán đã có.'); if (error) throw error; await run(db.rpc('set_pw', { p_role: 'store', p_id: code, p_pw: DEFAULT_PW, p_must: true })); }
    else { await inScope(s, code); await run(db.from('stores').update(row).eq('code', code)); }
    return {};
  },
  'dm.storeReset': async (s, d) => { const code = up(d.code); await inScope(s, code); await run(db.rpc('set_pw', { p_role: 'store', p_id: code, p_pw: DEFAULT_PW, p_must: true })); await dropSessions('store', code); await run(db.from('login_fails').delete().eq('key', 'store:' + code)); return {}; },
  'dm.userSave': async (s, d) => {
    if (!s.admin) fail('Chỉ admin được quản lý tài khoản DM.', 'FORBIDDEN');
    const u = d.user || {}, id = str(u.user, 40).toLowerCase(), row = { name: str(u.name, 80) || id, admin: !!u.admin, active: u.active !== false };
    if (!/^[a-z0-9._-]{2,30}$/.test(id)) fail('Tài khoản gồm chữ không dấu, số, dấu chấm hoặc gạch.'); if (id === s.user && (!row.admin || !row.active)) fail('Không thể tự khóa hoặc tự hạ quyền chính mình.');
    if (!d.isNew) { await run(db.from('dms').update(row).eq('username', id)); return {}; }
    const pw = crypto.randomUUID().replace(/-/g, '').slice(0, 10), { error } = await db.from('dms').insert({ username: id, ...row, pw: '!' }); if (error?.code === '23505') fail('Tài khoản đã có.'); if (error) throw error;
    await run(db.rpc('set_pw', { p_role: 'dm', p_id: id, p_pw: pw, p_must: true })); return { pw };
  },
  'dm.userReset': async (s, d) => { if (!s.admin) fail('Chỉ admin được quản lý tài khoản DM.', 'FORBIDDEN'); const id = str(d.user, 40).toLowerCase(), pw = crypto.randomUUID().replace(/-/g, '').slice(0, 10); if (id === s.user) fail('Dùng nút Mật khẩu để đổi mật khẩu của chính mình.'); await run(db.rpc('set_pw', { p_role: 'dm', p_id: id, p_pw: pw, p_must: true })); await dropSessions('dm', id); return { pw }; }
};
async function person(s: any, id: any) { const p = await run(db.from('staff').select('*').eq('id', up(id)).maybeSingle()); if (!p) fail('Không tìm thấy nhân viên.'); await inScope(s, p.store); return p; }
async function assign(s: any, a: any) {
  const codes = await scope(s), none = { stores: [] as string[], pos: [] as string[], staff: [] as string[] }, stores = list(a.stores).filter(c => codes.includes(c));
  if (a.type === 'STAFF') { const want = new Set(list(a.staff)), ok = (await all(() => db.from('staff').select('id').in('store', codes).order('id'))).map(p => p.id).filter(i => want.has(i)); if (!ok.length) fail('Chọn ít nhất một nhân viên.'); return { type: 'STAFF', ...none, staff: ok }; }
  if (s.role === 'store') return { type: 'STORES', ...none, stores: [s.store] };
  if (a.type === 'STORES') { if (!stores.length) fail('Chọn ít nhất một quán.'); return { type: 'STORES', ...none, stores }; }
  if (a.type === 'POS') { const pos = list(a.pos); if (!pos.length) fail('Chọn ít nhất một vị trí.'); return { type: 'POS', ...none, pos, stores: stores.length || s.admin ? stores : codes }; }
  return s.admin ? { type: 'ALL', ...none } : { type: 'STORES', ...none, stores: codes };
}

Deno.serve(async req => {
  const send = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  if (req.method !== 'POST') return send({ ok: false, error: 'StoreAcademy API' });
  try {
    const { action, data, token } = await req.json(), d = data || {};
    if (action === 'auth.login') return send({ ok: true, data: await login(d) });
    if (!Object.hasOwn(API, action)) fail('Lệnh không hợp lệ.');
    const h = await sha(String(token || '')), ss = token ? await run(db.from('sessions').select('*').eq('token_hash', h).gt('expires_at', new Date().toISOString()).maybeSingle()) : null;
    const me: any = ss && await profile(ss.role, ss.subject); if (!me) fail('Phiên đăng nhập đã hết. Hãy đăng nhập lại.', 'SESSION');
    const area = action.split('.')[0]; if (area !== 'auth' && !({ staff: ['staff'], mgr: ['store', 'dm'], dm: ['dm'] } as any)[area].includes(me.role)) fail('Không có quyền.', 'FORBIDDEN');
    if (me.must && area !== 'auth') fail('Hãy đổi mật khẩu trước khi tiếp tục.', 'MUST');
    delete d._codes;
    return send({ ok: true, data: await API[action](me, d, h) });
  } catch (e) {
    if (e instanceof AppError) return send({ ok: false, error: e.message, code: e.code });
    console.error(e); return send({ ok: false, error: 'Hệ thống gặp lỗi. Thử lại sau ít phút.', code: 'SERVER' });
  }
});
