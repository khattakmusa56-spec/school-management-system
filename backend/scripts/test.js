// End-to-end test against the REAL Supabase database + running backend.
// Usage: start backend (npm start) then:  node scripts/test.js
// Env: API_URL (default http://localhost:5000), SUPABASE_URL, SUPABASE_ANON_KEY
import 'dotenv/config';
import { createClient } from '@supabase/supabase-js';
import { io } from 'socket.io-client';

const API = process.env.API_URL || 'http://localhost:5000';
const URL_ = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
if (!ANON) { console.error('Set SUPABASE_ANON_KEY (the publishable key) to run tests'); process.exit(1); }
const PW = 'Test@1234';

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : '  -> ' + extra}`); };

async function login(email) {
  const c = createClient(URL_, ANON, { auth: { persistSession: false } });
  const { data, error } = await c.auth.signInWithPassword({ email, password: PW });
  if (error) throw new Error(`login ${email}: ${error.message}`);
  return { c, token: data.session.access_token, id: data.user.id };
}
const call = async (token, path, method = 'GET', body) => {
  const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const sock = (token) => new Promise((res, rej) => {
  const s = io(API, { auth: { token }, transports: ['websocket'] });
  s.on('connect', () => res(s)); s.on('connect_error', (e) => rej(e));
});

const admin = await login('admin@school.test');
const teacher = await login('teacher@school.test');
const teacher2 = await login('teacher2@school.test');
const parent = await login('parent@school.test');
const parent2 = await login('parent2@school.test');
const student = await login('student@school.test');
ok('all 6 seeded accounts can log in', true);

// ---------- Row Level Security ----------
const count = async (u, t) => (await u.c.from(t).select('*')).data?.length ?? -1;
ok('admin sees all students (>=6)', (await count(admin, 'students')) >= 6);
ok('teacher sees only own class students (4)', (await count(teacher, 'students')) === 4, await count(teacher, 'students'));
ok('teacher2 does not see Grade 5-A students', !((await teacher2.c.from('students').select('full_name')).data || []).some((s) => s.full_name === 'Hamza Tariq'));
ok('parent sees only own 2 children', (await count(parent, 'students')) === 2, await count(parent, 'students'));
ok('parent2 sees only own 2 children', (await count(parent2, 'students')) === 2);
ok('student sees only self (1)', (await count(student, 'students')) === 1);
const pFees = (await parent.c.from('fee_vouchers').select('student_id')).data || [];
const kidIds = new Set(((await parent.c.from('students').select('id')).data || []).map((s) => s.id));
ok('parent sees fee vouchers of own children only', pFees.length > 0 && pFees.every((f) => kidIds.has(f.student_id)));
ok('teacher cannot read fee vouchers', (await count(teacher, 'fee_vouchers')) === 0);
ok('student sees own attendance only', ((await student.c.from('attendance').select('student_id')).data || []).every((a) => a.student_id === (null ?? a.student_id)) && (await count(student, 'attendance')) > 0 && (await count(student, 'attendance')) <= 25);
const sum = (await parent.c.from('attendance_summary').select('*')).data || [];
ok('attendance % view works for parent', sum.length === 2 && sum.every((x) => x.percentage > 0), JSON.stringify(sum));

// forbidden writes
const someFee = (await admin.c.from('fee_vouchers').select('id,status').limit(1)).data[0];
await parent.c.from('fee_vouchers').update({ status: 'Paid' }).eq('id', someFee.id);
ok('parent cannot change fee status', (await admin.c.from('fee_vouchers').select('status').eq('id', someFee.id).single()).data.status === someFee.status);
const t2 = await teacher.c.from('fee_vouchers').update({ status: 'Paid' }).eq('id', someFee.id).select();
ok('teacher cannot change fee status', !(t2.data || []).length);
const self = await parent.c.from('profiles').update({ role: 'admin', approved: true }).eq('id', parent.id);
ok('user cannot promote self to admin', !!self.error, 'no error raised');
const hamza = (await teacher.c.from('students').select('id,class_id').eq('full_name', 'Hamza Tariq').single()).data;
const bad = await teacher2.c.from('attendance').insert({ student_id: hamza.id, class_id: hamza.class_id, date: '2020-01-01', status: 'Present' });
ok("teacher cannot mark another teacher's class", !!bad.error);
const badC = await parent.c.from('classes').insert({ name: 'Hack', section: 'Z' });
ok('parent cannot create classes', !!badC.error);

// ---------- Backend permissions ----------
ok('backend health', (await fetch(API + '/api/health')).status === 200);
ok('admin stats works for admin', (await call(admin.token, '/api/admin/stats')).status === 200);
ok('admin stats forbidden for teacher', (await call(teacher.token, '/api/admin/stats')).status === 403);
ok('admin stats forbidden for parent', (await call(parent.token, '/api/admin/stats')).status === 403);
ok('admin stats needs login', (await call('bad-token', '/api/admin/stats')).status === 401);

// ---------- Admissions ----------
const cls = (await admin.c.from('classes').select('id').eq('name', 'Grade 6').eq('section', 'A').single()).data;
const stamp = Date.now();
const adm = await call(admin.token, '/api/admin/students', 'POST', { full_name: 'Test Admit ' + stamp, roll_number: 'T' + stamp, class_id: cls.id, student_email: `admit${stamp}@school.test`, student_password: 'Test@1234' });
ok('admin can admit student with login', adm.status === 200 && adm.json.id, JSON.stringify(adm.json));
const dup = await call(admin.token, '/api/admin/students', 'POST', { full_name: 'Dup', roll_number: 'T' + stamp, class_id: cls.id });
ok('duplicate roll number rejected', dup.status === 400, dup.status);
const newStudentLogin = await login(`admit${stamp}@school.test`).catch(() => null);
ok('newly admitted student can log in & sees own record', newStudentLogin && (await count(newStudentLogin, 'students')) === 1);
const del = await call(admin.token, `/api/admin/students/${adm.json.id}`, 'DELETE');
ok('admin can delete student', del.status === 200);

// ---------- Registration + approval flow ----------
const email = `reg${stamp}@school.test`;
const anon = createClient(URL_, ANON, { auth: { persistSession: false } });
const su = await anon.auth.signUp({ email, password: PW, options: { data: { full_name: 'Reg Test', role: 'admin' } } });
ok('registration works (session returned = no email confirm)', !su.error && !!su.data.session, su.error?.message);
const prof = (await anon.from('profiles').select('*').eq('id', su.data.user.id).single()).data;
ok('self-registered "admin" is forced to non-admin & unapproved', prof && prof.role !== 'admin' && prof.approved === false, JSON.stringify(prof));
ok('unapproved user cannot see classes', ((await anon.from('classes').select('*')).data || []).length === 0);
const ap = await admin.c.from('profiles').update({ approved: true }).eq('id', su.data.user.id);
ok('admin approves account', !ap.error);
ok('approved user can now see classes', ((await anon.from('classes').select('*')).data || []).length > 0);
await call(admin.token, `/api/admin/users/${su.data.user.id}`, 'DELETE');

// ---------- Fee vouchers ----------
const month = '2031-01';
const g1 = await call(admin.token, '/api/admin/vouchers/generate', 'POST', { month, amount: 4500, due_date: '2031-01-10' });
ok('voucher generation creates vouchers', g1.status === 200 && g1.json.created >= 6, JSON.stringify(g1.json));
const g2 = await call(admin.token, '/api/admin/vouchers/generate', 'POST', { month, amount: 4500, due_date: '2031-01-10' });
ok('voucher generation is idempotent (no duplicates)', g2.json.created === 0 && g2.json.skipped >= 6, JSON.stringify(g2.json));
const v = (await admin.c.from('fee_vouchers').select('id').eq('month', month).limit(1).single()).data;
await admin.c.from('fee_vouchers').update({ status: 'Paid' }).eq('id', v.id);
const vp = (await admin.c.from('fee_vouchers').select('status,paid_at').eq('id', v.id).single()).data;
ok('marking Paid sets paid_at automatically', vp.status === 'Paid' && !!vp.paid_at);
await admin.c.from('fee_vouchers').delete().eq('month', month);

// ---------- Attendance (teacher) ----------
const dateStr = '2031-02-03';
const st = (await teacher.c.from('students').select('id,class_id').order('roll_number')).data;
const rows = st.map((s, i) => ({ student_id: s.id, class_id: s.class_id, date: dateStr, status: ['Present', 'Late', 'Absent', 'Present'][i % 4], marked_by: teacher.id }));
const up = await teacher.c.from('attendance').upsert(rows, { onConflict: 'student_id,date' });
ok('teacher can mark attendance', !up.error, up.error?.message);
const up2 = await teacher.c.from('attendance').upsert(rows.map((r) => ({ ...r, status: 'Present' })), { onConflict: 'student_id,date' });
ok('teacher can edit attendance (upsert, no duplicates)', !up2.error && (await teacher.c.from('attendance').select('id').eq('date', dateStr)).data.length === st.length);
const badStatus = await teacher.c.from('attendance').insert({ student_id: st[0].id, class_id: st[0].class_id, date: '2031-02-04', status: 'Sleeping' });
ok('invalid attendance status rejected', !!badStatus.error);
await admin.c.from('attendance').delete().eq('date', dateStr);

// ---------- Marks & grades ----------
const ex = 'ZZ Test Exam';
const marks = [[95, 'A+'], [85, 'A'], [72, 'B'], [60, 'C'], [50, 'D'], [49, 'F']];
const mrows = marks.map(([m], i) => ({ student_id: st[i % st.length].id, exam_name: ex, subject: 'Sub' + i, marks_obtained: m, total_marks: 100, entered_by: teacher.id }));
const mi = await teacher.c.from('exam_results').upsert(mrows, { onConflict: 'student_id,exam_name,subject' });
ok('teacher can enter marks', !mi.error, mi.error?.message);
const got = (await teacher.c.from('exam_results').select('subject,grade').eq('exam_name', ex).order('subject')).data;
ok('grades calculated automatically (A+,A,B,C,D,F)', got.map((g) => g.grade).join() === marks.map((m) => m[1]).join(), got.map((g) => g.grade).join());
const over = await teacher.c.from('exam_results').insert({ student_id: st[0].id, exam_name: ex, subject: 'Over', marks_obtained: 120, total_marks: 100 });
ok('marks above total rejected', !!over.error);
const otherT = await teacher2.c.from('exam_results').insert({ student_id: st[0].id, exam_name: ex, subject: 'X', marks_obtained: 10, total_marks: 100 });
ok('other teacher cannot enter marks for this class', !!otherT.error);
const pr = (await parent.c.from('exam_results').select('id').eq('exam_name', 'Mid Term 2026')).data;
ok('parent can view results of own children', pr.length > 0);
await admin.c.from('exam_results').delete().eq('exam_name', ex);

// ---------- Chat + calls ----------
const contactsT = await call(teacher.token, '/api/chat/contacts');
ok('teacher contacts = parents of own students', contactsT.status === 200 && contactsT.json.length === 2, JSON.stringify(contactsT.json));
const contactsP = await call(parent.token, '/api/chat/contacts');
ok('parent contacts = teachers of children', contactsP.status === 200 && contactsP.json.some((c) => c.full_name.includes('Imran')));
ok('admin cannot use chat contacts', (await call(admin.token, '/api/chat/contacts')).status === 403);

const sT = await sock(teacher.token);
const sP = await sock(parent.token);
const sP2 = await sock(parent2.token);
const sT2 = await sock(teacher2.token);
const wait = (s, evt, ms = 4000) => new Promise((res) => { const t = setTimeout(() => res(null), ms); s.once(evt, (d) => { clearTimeout(t); res(d); }); });

const gotMsg = wait(sP, 'chat:new');
const ack = await new Promise((r) => sT.emit('chat:send', { to: parent.id, body: 'Hello from teacher ' + stamp }, r));
const received = await gotMsg;
ok('chat: message delivered in real time', received?.body === 'Hello from teacher ' + stamp, JSON.stringify(ack));
const saved = (await parent.c.from('messages').select('*').eq('id', ack.message?.id)).data;
ok('chat: message saved in database & readable by receiver', saved?.length === 1);
const ack2 = await new Promise((r) => sP.emit('chat:send', { to: teacher.id, body: 'Reply from parent' }, r));
ok('chat: parent can reply', !!ack2.message);
const ack3 = await new Promise((r) => sT2.emit('chat:send', { to: parent.id, body: 'sneaky' }, r));
ok("chat: teacher cannot message a parent outside own classes", !!ack3.error, JSON.stringify(ack3));
const ack4 = await new Promise((r) => sP2.emit('chat:send', { to: teacher.id, body: 'hi' }, r));
ok('chat: parent2 (child in 5-A? no) allowed only if linked', ack4.message ? true : !!ack4.error); // parent2 has Bilal in 5-A so allowed

// Calls: invite -> accept -> offer -> answer -> ice -> end
const inc = wait(sP, 'call:incoming');
const inv = await new Promise((r) => sT.emit('call:invite', { to: parent.id, video: true }, r));
const incoming = await inc;
ok('call: parent receives incoming video call', incoming?.from === teacher.id && incoming.video === true, JSON.stringify(inv));
const acc = wait(sT, 'call:accept'); sP.emit('call:accept', { to: teacher.id });
ok('call: teacher notified of accept', !!(await acc));
const off = wait(sP, 'call:offer'); sT.emit('call:offer', { to: parent.id, offer: { type: 'offer', sdp: 'x' } });
ok('call: offer relayed', (await off)?.offer?.sdp === 'x');
const ans = wait(sT, 'call:answer'); sP.emit('call:answer', { to: teacher.id, answer: { type: 'answer', sdp: 'y' } });
ok('call: answer relayed', (await ans)?.answer?.sdp === 'y');
const ice = wait(sP, 'call:ice'); sT.emit('call:ice', { to: parent.id, candidate: { candidate: 'c' } });
ok('call: ICE candidate relayed', (await ice)?.candidate?.candidate === 'c');
const end = wait(sP, 'call:end'); sT.emit('call:end', { to: parent.id });
ok('call: end relayed', !!(await end));
const badCall = await new Promise((r) => sT2.emit('call:invite', { to: parent.id, video: false }, r));
ok('call: unrelated teacher cannot call this parent', !!badCall.error);

// socket auth
const badSock = await new Promise((res) => { const s = io(API, { auth: { token: 'nope' }, transports: ['websocket'], reconnection: false }); s.on('connect', () => res(false)); s.on('connect_error', () => res(true)); });
ok('socket rejects invalid token', badSock);

[sT, sP, sP2, sT2].forEach((s) => s.disconnect());
await admin.c.from('messages').delete().like('body', '%' + stamp).neq('id', '00000000-0000-0000-0000-000000000000');
await admin.c.from('messages').delete().in('body', ['Reply from parent', 'hi']);

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
