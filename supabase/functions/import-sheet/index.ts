// Nhập dữ liệu từ Google Sheet cũ (StoreAcademy v3). Chỉ admin. Chỉ thêm dòng chưa có, không ghi đè, nên chạy lại nhiều lần được.
// verify_jwt tắt vì dùng phiên đăng nhập riêng (bảng sessions), giống hàm api.
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const run = async (q: any) => { const { data, error } = await q; if (error) throw error; return data; };
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const str = (v: any, n = 200) => String(v ?? '').trim().slice(0, n), up = (v: any) => str(v, 40).toUpperCase();
const num = (v: any, d = 0) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : d; };
const int = (v: any, lo: number, hi: number, d: number) => Math.min(hi, Math.max(lo, Math.round(num(v, d) || d)));
const bool = (v: any) => ['TRUE', '1', 'YES'].includes(up(v));
const day = (v: any) => /^\d{4}-\d\d-\d\d$/.test(str(v)) ? str(v) : '';
const csv = (v: any) => str(v, 20000).split(',').map(s => s.trim()).filter(Boolean);
const ts = (v: any) => { const d = new Date(str(v).replace(' ', 'T') + '+07:00'); return isNaN(d.getTime()) ? null : d.toISOString(); };
const id = (v: any) => /^[A-Za-z0-9_-]{1,40}$/.test(str(v)) ? str(v) : '';
const K = ['A', 'B', 'C', 'D', 'E', 'F'];
const keysOf = (q: any) => K.filter(k => str(q['Opt' + k], 1000));

const MAP: Record<string, { table: string; key: string; row: (r: any, ctx: any) => any }> = {
  stores: { table: 'stores', key: 'code', row: (r, c) => up(r.StoreCode) && str(r.StoreName) ? { code: up(r.StoreCode), name: str(r.StoreName, 100), email: str(r.Email, 300), dm: c.user, active: str(r.Status) !== 'Locked', pw: '!', must: true } : null },
  staff: { table: 'staff', key: 'id', row: r => up(r.MSNV) && str(r.FullName) ? { id: up(r.MSNV), name: str(r.FullName, 80), store: up(r.StoreCode), pos: str(r.Position, 40) || 'Barista', joined: day(r.JoinDate), active: str(r.Status) !== 'Locked' } : null },
  exams: { table: 'exams', key: 'id', row: (r, c) => {
    const qs = (r.qs || []).map((q: any) => { const ks = keysOf(q), cor = csv(q.Correct).map(up); return { id: id(q.QuestionID), text: str(q.QuestionText, 3000), pts: int(q.Points, 1, 100, 1), expl: str(q.Explanation, 1500), opts: ks.map(k => ({ t: str(q['Opt' + k], 1000), c: cor.includes(k) })) }; });
    if (!id(r.ExamID) || !str(r.Title) || !qs.length || qs.some((q: any) => !q.id || q.opts.length < 2 || !q.opts.some((o: any) => o.c))) return null;
    const stores = csv(r.AssignStores).map(up).filter(s => s !== 'ALL'), t = str(r.AssignType), type = t === 'POSITION' ? 'POS' : ['STORES', 'STAFF'].includes(t) ? t : 'ALL', by = str(r.CreatedBy);
    return { id: id(r.ExamID), status: ({ Active: 'open', Closed: 'closed' } as any)[str(r.Status)] || 'draft', owner: by.startsWith('STORE:') ? 'store:' + up(by.slice(6)) : c.user, created_at: ts(r.CreatedAt) || new Date().toISOString(),
      doc: { title: str(r.Title), desc: str(r.Description, 500), dur: int(r.Duration, 1, 300, 15), pass: int(r.PassScore, 1, 100, 80), max: int(r.MaxAttempts, 1, 50, 1), start: day(r.StartDate) || str(r.CreatedAt).slice(0, 10), end: day(r.EndDate), mode: str(r.DisplayMode) === 'all' ? 'all' : 'single', shufQ: bool(r.ShuffleQ), shufO: bool(r.ShuffleOpt), review: bool(r.ShowReview),
        assign: { type, stores: type === 'STORES' || type === 'POS' ? stores : [], pos: type === 'POS' ? csv(r.AssignPositions) : [], staff: type === 'STAFF' ? csv(r.AssignStaff).map(up) : [] }, qs } };
  } },
  attempts: { table: 'attempts', key: 'id', row: r => {
    const end = num(r.DeadlineMs), start = ts(r.StartTime); if (!id(r.AttemptID) || !end || !start) return null;
    let ord: any[] = []; try { const m = JSON.parse(r.OptionMap || '{}'); ord = JSON.parse(r.QuestionOrder || '[]').map((q: string) => ({ q, o: Object.keys(m[q] || {}).sort().map(k => K.indexOf(m[q][k])) })); } catch (_) { /* giữ rỗng */ }
    return { id: id(r.AttemptID), exam: id(r.ExamID), staff: up(r.MSNV), store: up(r.StoreCode), start_at: start, end_at: new Date(end).toISOString(), done: true, ord, ans: {} };
  } },
  results: { table: 'results', key: 'id', row: r => {
    let raw: any[]; try { raw = JSON.parse(r.AnswersJson || '[]'); } catch (_) { return null; }
    const at = ts(r.SubmitTime); if (!id(r.ResultID) || !at) return null;
    const items = raw.map(x => { const ks = x.o ? Object.keys(x.o).sort() : [...new Set([...(x.s || []), ...(x.c || [])])].sort() as string[], ix = (l: string[]) => (l || []).map(k => ks.indexOf(k)).filter(i => i >= 0); return { q: String(x.id), text: x.t || '(nội dung không còn lưu)', opts: ks.map(k => x.o ? String(x.o[k]) : 'Đáp án ' + k), sel: ix(x.s), cor: ix(x.c), ok: !!x.ok, expl: x.e || '' }; });
    return { id: id(r.ResultID), attempt: id(r.AttemptID), exam: id(r.ExamID), title: str(r.ExamTitle), staff: up(r.MSNV), name: str(r.FullName, 80), store: up(r.StoreCode), pos: str(r.Position, 40), score: num(r.ScorePercent), right_n: num(r.CorrectCount), total: num(r.TotalQuestions), need: int(r.need, 1, 100, 80), passed: str(r.Passed) === 'PASS', secs: Math.round(num(r.DurationSec)), auto: bool(r.AutoSubmit), at, items };
  } }
};

Deno.serve(async req => {
  const send = (b: unknown) => new Response(JSON.stringify(b), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  try {
    const { data, token } = await req.json(), kind = String(data?.kind);
    const s = token ? await run(db.from('sessions').select('role,subject').eq('token_hash', await sha(String(token))).gt('expires_at', new Date().toISOString()).maybeSingle()) : null;
    const u = s?.role === 'dm' ? await run(db.from('dms').select('username,admin,active,must').eq('username', s.subject).maybeSingle()) : null;
    if (!u?.active || !u.admin || u.must) return send({ ok: false, error: 'Chỉ tài khoản admin được nhập dữ liệu cũ. Hãy đăng nhập lại.', code: u ? 'FORBIDDEN' : 'SESSION' });
    const m = Object.hasOwn(MAP, kind) ? MAP[kind] : null; if (!m || !Array.isArray(data.rows) || data.rows.length > 200) return send({ ok: false, error: 'Dữ liệu gửi lên không hợp lệ.' });
    const rows = data.rows.map((r: any) => m.row(r, { user: u.username })), good = rows.filter(Boolean);
    const made = good.length ? await run(db.from(m.table).upsert(good, { onConflict: m.key, ignoreDuplicates: true }).select(m.key)) : [];
    if (kind === 'stores') for (const x of made) await run(db.rpc('set_pw', { p_role: 'store', p_id: x.code, p_pw: '12345', p_must: true }));
    return send({ ok: true, data: { added: made.length, had: good.length - made.length, bad: rows.length - good.length } });
  } catch (e) { console.error(e); return send({ ok: false, error: 'Không nhập được phần này: ' + ((e as any)?.message || 'lỗi hệ thống'), code: 'SERVER' }); }
});
