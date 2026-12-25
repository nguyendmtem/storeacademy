/* Máy chủ giả lập cho bản xem thử: cùng tên hành động với API thật, dữ liệu mẫu nằm trong trình duyệt.
   Khi lên bản chính, app.js gọi /api thay cho window.DemoApi; tệp này không được nạp. */
(() => {
  const KEY = 'store-academy-demo-1', GRACE = 60000, DAY = 864e5;
  const pad = n => String(n).padStart(2, '0');
  const ymd = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const up = v => String(v ?? '').trim().toUpperCase();
  const fail = (m, code) => { const e = new Error(m); e.code = code || 'VALID'; throw e; };
  const copy = o => JSON.parse(JSON.stringify(o));
  let seedN = 7; const rnd = () => (seedN = seedN * 16807 % 2147483647) / 2147483647;
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const q = (text, opts, right, expl) => ({ id: uid('q'), text, pts: 1, expl: expl || '', opts: opts.map((t, i) => ({ t, c: right.includes(i) })) });

  function seed() {
    const now = Date.now();
    const stores = [['Q01', 'Quán Bến Thành'], ['Q02', 'Quán Phú Nhuận'], ['Q03', 'Quán Gò Vấp'], ['Q04', 'Quán Tân Bình'], ['Q05', 'Quán Thủ Đức']]
      .map(([code, name]) => ({ code, name, email: code.toLowerCase() + '@example.com', dm: 'dm', active: true, pw: '12345' }));
    const names = ['Lê Minh Anh', 'Trần Quốc Bảo', 'Phạm Thu Hà', 'Võ Hoàng Nam', 'Đặng Mỹ Linh', 'Bùi Gia Huy', 'Ngô Thanh Trúc', 'Hồ Đức Tài', 'Dương Khánh Vy', 'Lý Nhật Quang', 'Phan Bảo Châu', 'Đỗ Tuấn Kiệt', 'Huỳnh Ngọc Mai', 'Trương Công Vinh', 'Mai Phương Thảo', 'Cao Văn Lộc', 'Tạ Yến Nhi', 'Đinh Hải Đăng', 'Lâm Tú Uyên', 'Châu Thiên Phúc', 'Vũ Diễm Quỳnh', 'Tô Anh Khoa', 'Nguyễn Hồng Nhung', 'Quách Trọng Nghĩa', 'Lương Bích Ngọc'];
    const staff = names.map((name, i) => ({ id: 'NV' + String(i + 1).padStart(3, '0'), name, store: stores[i % 5].code, pos: ['Barista', 'Thu ngân', 'Barista', 'Phục vụ', 'Trưởng ca'][Math.floor(i / 5)], join: ymd(now - (40 + i * 23) * DAY), active: i !== 23 }));
    const mk = (title, desc, by, status, startD, endD, assign, qs, o) => Object.assign({ id: uid('ex'), title, desc, dur: 15, pass: 80, max: 2, start: ymd(now + startD * DAY), end: endD === null ? '' : ymd(now + endD * DAY), mode: 'single', shufQ: true, shufO: true, review: true, assign: Object.assign({ type: 'ALL', stores: [], pos: [], staff: [] }, assign), by, status, created: now + startD * DAY, qs }, o);
    const exams = [
      mk('Vệ sinh và an toàn thực phẩm', 'Bắt buộc với toàn bộ nhân viên.', 'dm', 'open', -12, 6, {}, [
        q('Khi rửa tay, cần chà xà phòng trong tối thiểu bao lâu?', ['5 giây', '10 giây', '20 giây', 'Không quy định'], [2], 'Chà đủ mọi mặt của bàn tay trong ít nhất 20 giây.'),
        q('Nguyên tắc FIFO trong bảo quản nguyên liệu nghĩa là gì?', ['Nhập trước, dùng trước', 'Nhập sau, dùng trước', 'Dùng loại rẻ trước', 'Dùng theo sở thích'], [0], 'First In, First Out: hàng nhập trước xếp ra ngoài để dùng trước.'),
        q('Những lúc nào phải rửa tay lại? (chọn nhiều đáp án)', ['Sau khi đi vệ sinh', 'Sau khi chạm vào rác', 'Sau khi cầm tiền', 'Chỉ khi thấy tay bẩn'], [0, 1, 2], 'Rửa tay theo thời điểm, không đợi đến khi thấy bẩn.'),
        q('Phát hiện một hộp sữa đã quá hạn sử dụng, em làm gì?', ['Dùng nốt trong ngày', 'Tách riêng, báo trưởng ca và ghi nhận hủy', 'Để lại tủ chờ kiểm tra', 'Đổi nhãn mới'], [1], 'Hàng quá hạn không được quay lại khu vực sử dụng.'),
        q('Khăn lau quầy nên được dùng thế nào?', ['Một khăn cho mọi khu vực', 'Tách khăn theo khu vực và thay định kỳ', 'Chỉ giặt vào cuối tuần', 'Dùng chung với khăn lau sàn'], [1], 'Tách khăn để tránh nhiễm chéo.')
      ]),
      mk('Quy trình phục vụ khách tại quầy', 'Từ lời chào đến khi giao món.', 'dm', 'open', -8, 3, { type: 'POS', pos: ['Thu ngân', 'Phục vụ', 'Trưởng ca'] }, [
        q('Khách đang vội, em nên ưu tiên điều gì?', ['Giới thiệu thật nhiều sản phẩm', 'Xác nhận đúng món và phục vụ nhanh', 'Đề nghị khách quay lại sau', 'Bỏ qua bước xác nhận món'], [1], 'Nhanh nhưng vẫn phải đúng món.'),
        q('Trước khi nhận thanh toán, em cần làm gì?', ['Đọc lại món đã gọi để khách xác nhận', 'Đi pha món trước', 'Không cần làm gì', 'Mời khách ra bàn'], [0], 'Đọc lại món giúp giảm sai sót.'),
        q('Khách báo món bị sai. Cách xử lý phù hợp? (chọn nhiều đáp án)', ['Lắng nghe và xin lỗi', 'Đổi lại đúng món', 'Tranh luận với khách', 'Báo trưởng ca nếu vượt quyền xử lý'], [0, 1, 3], ''),
        q('Khi giao món tại quầy, câu nào phù hợp nhất?', ['“Của ai đây?”', 'Đọc tên món hoặc số đơn, mời khách nhận', 'Để món lên quầy, không nói gì', '“Lấy đi ạ”'], [1], '')
      ], { dur: 10, max: 3 }),
      mk('Kiến thức pha chế cơ bản', 'Dành cho Barista.', 'dm', 'closed', -30, -9, { type: 'POS', pos: ['Barista'] }, [
        q('Hạt cà phê nên được bảo quản thế nào?', ['Nơi có nắng', 'Hộp kín, khô ráo, tránh ánh sáng', 'Mở nắp để thoáng', 'Cạnh máy pha nóng'], [1], ''),
        q('Bột cà phê xay quá mịn thường khiến espresso chảy ra sao?', ['Nhanh hơn', 'Chậm hơn', 'Không đổi', 'Không ra màu'], [1], 'Bột mịn làm nước đi qua chậm, dễ bị chiết xuất quá mức.'),
        q('Sau mỗi lần đánh sữa cần làm gì với vòi hơi?', ['Để nguội tự nhiên', 'Lau sạch và xả hơi ngay', 'Cuối ca mới lau', 'Rửa mỗi tuần'], [1], '')
      ]),
      mk('Ôn tập khai trương quán mới', '', 'dm', 'draft', 2, 14, { type: 'STORES', stores: ['Q05'] }, [
        q('Trước giờ mở cửa, việc nào cần hoàn thành?', ['Kiểm tra vệ sinh khu vực khách', 'Đợi khách vào rồi dọn', 'Tắt đèn bảng hiệu', 'Không có việc nào'], [0], '')
      ])
    ];
    const db = { stores, staff, exams, attempts: [], results: [], dms: [{ user: 'dm', name: 'DM khu vực mẫu', admin: true, active: true, pw: '12345' }] };
    exams.slice(0, 3).forEach((ex, xi) => staff.filter(s => s.active && isFor(ex, s)).forEach(s => {
      if (s.id === 'NV001' && xi !== 2) return;
      if (xi < 2 && rnd() < .3) return;
      const skill = .62 + rnd() * .36 - (s.store === 'Q03' ? .18 : 0), tries = rnd() < .2 ? 2 : 1;
      for (let k = 0; k < tries; k++) {
        const ans = {}; ex.qs.forEach((x, i) => { const ok = rnd() < skill - (i === 2 ? .22 : 0) + k * .2; ans[x.id] = ok ? x.opts.map((o, n) => o.c ? n : -1).filter(n => n >= 0) : [x.opts.findIndex(o => !o.c)]; });
        const at = Math.min(now - 36e5, (xi === 2 ? now - 20 * DAY : now - 11 * DAY) + rnd() * 10 * DAY + k * 36e5);
        const a = { id: uid('at'), ex: ex.id, staff: s.id, store: s.store, start: at - (180 + rnd() * 300) * 1000, end: at + 1, done: true };
        db.attempts.push(a); grade(db, a, ans, false, at);
      }
    }));
    return db;
  }

  function isFor(ex, s) {
    const a = ex.assign, inStore = !a.stores.length || a.stores.includes(s.store);
    return a.type === 'ALL' || (a.type === 'STORES' && a.stores.includes(s.store)) || (a.type === 'POS' && inStore && a.pos.includes(s.pos)) || (a.type === 'STAFF' && a.staff.includes(s.id));
  }
  function grade(db, a, ans, auto, when) {
    const ex = db.exams.find(x => x.id === a.ex), s = db.staff.find(x => x.id === a.staff) || {};
    let got = 0, all = 0, right = 0;
    const items = ex.qs.map(x => {
      const sel = (ans[x.id] || []).slice().sort(), cor = x.opts.map((o, i) => o.c ? i : -1).filter(i => i >= 0);
      const ok = sel.length === cor.length && sel.every((v, i) => v === cor[i]); all += x.pts; if (ok) { got += x.pts; right++; }
      return { q: x.id, text: x.text, opts: x.opts.map(o => o.t), sel, cor, ok, expl: x.expl };
    });
    const score = Math.round(got / all * 1000) / 10, at = when || Date.now();
    const r = { id: uid('r'), att: a.id, ex: ex.id, title: ex.title, staff: a.staff, name: s.name, store: a.store, pos: s.pos, score, right, total: items.length, need: ex.pass, passed: score >= ex.pass, secs: Math.round(Math.min(at, a.end) / 1000 - a.start / 1000), at, auto: !!auto, items };
    a.done = true; db.results.push(r); return r;
  }

  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!db || !db.stores) db = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const sessions = {}; try { Object.assign(sessions, JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch (e) {}
  const keep = () => { try { sessionStorage.setItem(KEY, JSON.stringify(sessions)); } catch (e) {} };

  /* Bài bỏ dở quá giờ: tự chấm theo bản lưu gần nhất, không cần nhân viên quay lại. */
  const sweep = () => db.attempts.filter(a => !a.done && Date.now() > a.end + GRACE).forEach(a => { if (db.exams.some(x => x.id === a.ex)) grade(db, a, a.ans || {}, true, a.end); else a.done = true; });
  const busy = id => db.attempts.filter(a => a.ex === id && !a.done && Date.now() < a.end + GRACE).length;
  const scope = s => s.role === 'store' ? [s.store] : db.stores.filter(x => s.admin || x.dm === s.user).map(x => x.code);
  const canEdit = (s, ex) => s.role === 'store' ? ex.by === 'store:' + s.store : s.admin || ex.by === s.user;
  const reviewOf = r => { const { items, ...head } = r; return { ...head, items: copy(items) }; };
  const head = r => { const { items, ...h } = r; return h; };
  const payload = (a, ex) => ({ id: a.id, ex: ex.id, title: ex.title, mode: ex.mode, left: a.end - Date.now(), ans: a.ans || {}, qs: a.order.map(o => { const x = ex.qs.find(y => y.id === o.q); return x && { id: x.id, text: x.text, multi: x.opts.filter(p => p.c).length > 1, opts: o.o.map(i => ({ i, t: x.opts[i].t })) }; }).filter(Boolean) });

  const API = {
    'auth.login'(_, d) {
      let s;
      if (d.role === 'staff') {
        const p = db.staff.find(x => x.id === up(d.id) && x.store === up(d.store)); if (!p) fail('MSNV hoặc mã quán chưa đúng.');
        const st = db.stores.find(x => x.code === p.store); if (!p.active || !st.active) fail('Tài khoản đang bị khóa. Liên hệ quản lý quán.');
        s = { role: 'staff', id: p.id, name: p.name, store: p.store, storeName: st.name, pos: p.pos };
      } else if (d.role === 'store') {
        const st = db.stores.find(x => x.code === up(d.store)); if (!st || st.pw !== d.pw) fail('Mã quán hoặc mật khẩu chưa đúng.'); if (!st.active) fail('Quán đang bị khóa.');
        s = { role: 'store', store: st.code, name: st.name };
      } else {
        const u = db.dms.find(x => x.user === String(d.user || '').trim().toLowerCase()); if (!u || u.pw !== d.pw) fail('Tài khoản hoặc mật khẩu chưa đúng.'); if (!u.active) fail('Tài khoản đang bị khóa.');
        s = { role: 'dm', user: u.user, name: u.name, admin: u.admin };
      }
      const token = uid('t'); sessions[token] = s; keep(); return { token, me: s };
    },
    'auth.me': s => ({ me: s }),
    'auth.logout': (s, d, t) => { delete sessions[t]; keep(); return {}; },
    'auth.password'(s, d) {
      const row = s.role === 'store' ? db.stores.find(x => x.code === s.store) : db.dms.find(x => x.user === s.user);
      if (row.pw !== d.old) fail('Mật khẩu hiện tại chưa đúng.'); if (String(d.pw).length < 6) fail('Mật khẩu mới cần ít nhất 6 ký tự.'); row.pw = d.pw; return {};
    },

    'staff.home'(s) {
      const p = db.staff.find(x => x.id === s.id), today = ymd(Date.now());
      const exams = db.exams.filter(x => x.status !== 'draft' && isFor(x, p)).map(x => {
        const at = db.attempts.filter(a => a.ex === x.id && a.staff === s.id), rs = db.results.filter(r => r.ex === x.id && r.staff === s.id), open = at.find(a => !a.done);
        const state = open ? 'doing' : x.status === 'closed' ? 'closed' : today < x.start ? 'soon' : x.end && today > x.end ? 'late' : at.length >= x.max ? 'used' : 'open';
        return { id: x.id, title: x.title, desc: x.desc, dur: x.dur, pass: x.pass, max: x.max, start: x.start, end: x.end, n: x.qs.length, used: at.length, best: rs.length ? Math.max(...rs.map(r => r.score)) : null, passed: rs.some(r => r.passed), state, left: open ? open.end - Date.now() : 0 };
      }).filter(x => x.state !== 'closed' || x.used);
      return { exams, history: db.results.filter(r => r.staff === s.id).sort((a, b) => b.at - a.at).map(r => ({ ...head(r), review: !!db.exams.find(x => x.id === r.ex)?.review })) };
    },
    'staff.start'(s, d) {
      const x = db.exams.find(e => e.id === d.id), p = db.staff.find(e => e.id === s.id), today = ymd(Date.now());
      if (!x || !isFor(x, p)) fail('Không tìm thấy bài kiểm tra.');
      const at = db.attempts.filter(a => a.ex === x.id && a.staff === s.id), open = at.find(a => !a.done); if (open) return payload(open, x);
      if (x.status !== 'open' || today < x.start || (x.end && today > x.end)) fail('Bài kiểm tra hiện không mở.');
      if (at.length >= x.max) fail('Bạn đã dùng hết ' + x.max + ' lượt.');
      const order = (x.shufQ ? shuffle(x.qs) : x.qs).map(y => { const o = y.opts.map((_, i) => i); return { q: y.id, o: x.shufO ? shuffle(o) : o }; });
      const a = { id: uid('at'), ex: x.id, staff: s.id, store: p.store, start: Date.now(), end: Date.now() + x.dur * 60000, done: false, order, ans: {} };
      db.attempts.push(a); return payload(a, x);
    },
    'staff.save'(s, d) { const a = db.attempts.find(x => x.id === d.id && x.staff === s.id); if (!a || a.done) fail('Bài đã được nộp.', 'DONE'); if (Date.now() <= a.end + GRACE) a.ans = d.ans; return {}; },
    'staff.submit'(s, d) {
      const a = db.attempts.find(x => x.id === d.id && x.staff === s.id); if (!a) fail('Không tìm thấy bài làm.', 'DONE');
      const late = Date.now() > a.end + GRACE, r = a.done ? db.results.find(x => x.att === a.id) : grade(db, a, late ? a.ans || {} : d.ans, late || d.auto);
      return db.exams.find(x => x.id === a.ex).review ? reviewOf(r) : { ...head(r), items: null };
    },
    'staff.review'(s, d) { const r = db.results.find(x => x.id === d.id && x.staff === s.id); if (!r || !db.exams.find(x => x.id === r.ex)?.review) fail('Bài này không mở xem đáp án.'); return reviewOf(r); },

    'mgr.load'(s) {
      const codes = scope(s), staff = db.staff.filter(x => codes.includes(x.store)), res = db.results.filter(r => codes.includes(r.store)).sort((a, b) => b.at - a.at);
      const exams = db.exams.filter(x => s.role === 'dm' ? (x.by.startsWith('store:') ? codes.includes(x.by.slice(6)) : x.status !== 'draft' || canEdit(s, x)) : canEdit(s, x) || (x.status !== 'draft' && staff.some(p => isFor(x, p)))).map(x => {
        const rows = staff.filter(p => p.active && isFor(x, p)).map(p => { const rs = res.filter(r => r.ex === x.id && r.staff === p.id); return { id: p.id, name: p.name, store: p.store, pos: p.pos, tries: rs.length, best: rs.length ? Math.max(...rs.map(r => r.score)) : null, st: rs.some(r => r.passed) ? 'pass' : rs.length ? 'fail' : db.attempts.some(a => a.ex === x.id && a.staff === p.id && !a.done) ? 'doing' : 'none' }; });
        const { qs, ...h } = x; return { ...h, n: qs.length, can: canEdit(s, x), rows };
      }).sort((a, b) => b.created - a.created);
      const w = {}; res.forEach(r => r.items.forEach(i => { const o = w[i.q] ||= { text: i.text, title: r.title, n: 0, bad: 0 }; o.n++; if (!i.ok) o.bad++; }));
      return { stores: db.stores.filter(x => codes.includes(x.code)).map(({ pw, ...x }) => x), staff, exams, results: res.map(head), dms: s.admin ? db.dms.map(({ pw, ...x }) => x) : null,
        wrong: Object.values(w).filter(o => o.n > 2 && o.bad).map(o => ({ ...o, rate: Math.round(o.bad / o.n * 100) })).sort((a, b) => b.rate - a.rate).slice(0, 5) };
    },
    'mgr.exam'(s, d) { const x = db.exams.find(e => e.id === d.id); if (!x) fail('Không tìm thấy đề.'); return x; },
    'mgr.review'(s, d) { const r = db.results.find(x => x.id === d.id); if (!r || !scope(s).includes(r.store)) fail('Không tìm thấy bài làm.'); return reviewOf(r); },
    'mgr.examSave'(s, d) {
      const x = d.exam, codes = scope(s), old = x.id && db.exams.find(e => e.id === x.id);
      if (!String(x.title).trim()) fail('Nhập tên bài kiểm tra.'); if (x.end && x.end < x.start) fail('Hạn cuối phải sau ngày mở.');
      if (!x.qs.length) fail('Đề cần ít nhất 1 câu hỏi.');
      x.qs.forEach((y, i) => { y.opts = y.opts.filter(o => o.t.trim()); y.id ||= uid('q'); if (!y.text.trim() || y.opts.length < 2 || !y.opts.some(o => o.c)) fail('Câu ' + (i + 1) + ' chưa đủ nội dung hoặc đáp án đúng.'); });
      if (s.role === 'store') x.assign = x.assign.type === 'STAFF' ? { type: 'STAFF', stores: [], pos: [], staff: x.assign.staff } : { type: 'STORES', stores: [s.store], pos: [], staff: [] };
      else if (x.assign.type === 'ALL' && !s.admin) x.assign = { type: 'STORES', stores: codes, pos: [], staff: [] };
      const k = { STORES: 'stores', POS: 'pos', STAFF: 'staff' }[x.assign.type]; if (k && !x.assign[k].length) fail('Chọn đối tượng được giao đề.');
      if (old) {
        if (!canEdit(s, old)) fail('Đề do người khác tạo, chỉ xem được.');
        const sig = e => JSON.stringify(e.qs.map(y => [y.id, y.text, y.opts, y.pts])); const n = busy(old.id);
        if (n && sig(old) !== sig(x)) fail('Đang có ' + n + ' nhân viên làm đề này nên chưa sửa được câu hỏi. Hãy thử lại sau khi họ nộp bài.');
        Object.assign(old, x, { by: old.by, created: old.created });
      } else db.exams.push({ ...x, id: uid('ex'), by: s.role === 'store' ? 'store:' + s.store : s.user, created: Date.now() });
      return {};
    },
    'mgr.examStatus'(s, d) { const x = db.exams.find(e => e.id === d.id); if (!canEdit(s, x)) fail('Đề do người khác tạo.'); x.status = d.status; return {}; },
    'mgr.examCopy'(s, d) { const x = copy(db.exams.find(e => e.id === d.id)); x.qs.forEach(y => y.id = uid('q')); if (s.role === 'store') x.assign = { type: 'STORES', stores: [s.store], pos: [], staff: [] }; Object.assign(x, { id: uid('ex'), title: x.title + ' (bản sao)', status: 'draft', by: s.role === 'store' ? 'store:' + s.store : s.user, created: Date.now() }); db.exams.push(x); return {}; },
    'mgr.examDelete'(s, d) { const x = db.exams.find(e => e.id === d.id); if (!canEdit(s, x)) fail('Đề do người khác tạo.'); const n = busy(x.id); if (n) fail('Đang có ' + n + ' nhân viên làm đề này, chưa xóa được.'); db.exams = db.exams.filter(e => e !== x); return {}; },
    'mgr.staffSave'(s, d) {
      const p = d.staff, id = up(p.id), store = s.role === 'store' ? s.store : p.store, old = db.staff.find(x => x.id === id);
      if (!/^[A-Z0-9_-]{2,20}$/.test(id)) fail('MSNV gồm 2–20 chữ hoặc số.'); if (String(p.name).trim().length < 2) fail('Nhập họ tên.'); if (!scope(s).includes(store)) fail('Chọn quán trong khu vực của bạn.');
      if (d.isNew && old) fail('MSNV ' + id + ' đã có trong hệ thống.');
      const row = { id, name: p.name.trim(), store, pos: p.pos.trim() || 'Barista', join: p.join, active: old ? old.active : true }; if (old) Object.assign(old, row); else db.staff.push(row); return {};
    },
    'mgr.staffBulk'(s, d) { let added = 0; const skip = []; d.rows.forEach(p => { try { API['mgr.staffSave'](s, { staff: { ...p, store: d.store }, isNew: true }); added++; } catch (e) { skip.push((p.id || '(dòng trống mã)') + ': ' + e.message.replace('MSNV ' + up(p.id) + ' ', '')); } }); return { added, skip }; },
    'mgr.staffToggle'(s, d) { const p = db.staff.find(x => x.id === d.id); if (!scope(s).includes(p.store)) fail('Nhân viên không thuộc quán của bạn.'); p.active = !p.active; return {}; },
    'mgr.staffDelete'(s, d) { if (db.attempts.some(a => a.staff === d.id)) fail('Nhân viên đã có bài làm. Hãy khóa tài khoản để giữ lịch sử.'); const p = db.staff.find(x => x.id === d.id); if (!scope(s).includes(p.store)) fail('Nhân viên không thuộc quán của bạn.'); db.staff = db.staff.filter(x => x !== p); return {}; },
    'dm.storeSave'(s, d) { const x = d.store, code = up(x.code), old = db.stores.find(y => y.code === code); if (s.role !== 'dm') fail('Không có quyền.'); if (!/^[A-Z0-9_-]{2,20}$/.test(code) || !x.name.trim()) fail('Nhập mã quán và tên quán.'); if (d.isNew && old) fail('Mã quán đã có.'); const row = { name: x.name.trim(), email: x.email.trim(), dm: x.dm || s.user, active: x.active }; if (old) Object.assign(old, row); else db.stores.push({ code, pw: '12345', ...row }); return {}; },
    'dm.storeReset'(s, d) { if (s.role !== 'dm') fail('Không có quyền.'); db.stores.find(x => x.code === d.code).pw = '12345'; Object.keys(sessions).forEach(t => { if (sessions[t].role === 'store' && sessions[t].store === d.code) delete sessions[t]; }); keep(); return {}; },
    'dm.userSave'(s, d) { if (!s.admin) fail('Chỉ admin được quản lý tài khoản DM.'); const u = d.user, id = String(u.user).trim().toLowerCase(), old = db.dms.find(x => x.user === id); if (!/^[a-z0-9._-]{2,30}$/.test(id)) fail('Tài khoản gồm chữ không dấu, số, dấu chấm hoặc gạch.'); if (d.isNew && old) fail('Tài khoản đã có.'); if (id === s.user && (!u.active || !u.admin)) fail('Không thể tự khóa hoặc tự hạ quyền chính mình.'); const row = { name: u.name || id, admin: u.admin, active: u.active }; if (old) Object.assign(old, row); else db.dms.push({ user: id, pw: '12345', ...row }); return {}; }
  };

  window.DemoApi = async (action, data, token) => {
    await new Promise(r => setTimeout(r, 90));
    const s = sessions[token]; if (action !== 'auth.login' && !s) fail('Phiên đăng nhập đã hết. Hãy đăng nhập lại.', 'SESSION');
    if (s && s.role === 'staff' && !/^(auth|staff)\./.test(action)) fail('Không có quyền.');
    if (s && s.role !== 'staff' && action.startsWith('staff.')) fail('Không có quyền.');
    if (s && ((s.role === 'store' && !db.stores.find(x => x.code === s.store)?.active) || (s.role === 'staff' && !db.staff.find(x => x.id === s.id)?.active))) { delete sessions[token]; keep(); fail('Tài khoản đã bị khóa.', 'SESSION'); }
    sweep(); const out = API[action](s, copy(data || {}), token); save(); return copy(out);
  };
  window.DemoReset = () => { try { localStorage.removeItem(KEY); } catch (e) {} seedN = 7; db = seed(); save(); };
})();
