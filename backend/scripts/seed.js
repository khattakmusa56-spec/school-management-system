// Creates test accounts + demo data in your REAL Supabase database.
// Run once after the schema:   cd backend && npm run seed
// Safe to run again (it re-uses accounts and skips existing records).
import 'dotenv/config';
import { supabase } from '../src/supabase.js';

const PASSWORD = 'Test@1234';
const accounts = [
  { email: 'admin@school.test',    full_name: 'Ayesha Khan (Admin)',   role: 'admin' },
  { email: 'teacher@school.test',  full_name: 'Mr. Imran Ali',         role: 'teacher' },
  { email: 'teacher2@school.test', full_name: 'Ms. Sana Malik',        role: 'teacher' },
  { email: 'parent@school.test',   full_name: 'Mr. Tariq Hussain',     role: 'parent' },
  { email: 'parent2@school.test',  full_name: 'Mrs. Nadia Raza',       role: 'parent' },
  { email: 'student@school.test',  full_name: 'Hamza Tariq',           role: 'student' },
];

async function ensureUser(a) {
  const { data: list } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  let user = list?.users?.find((u) => u.email === a.email);
  if (!user) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: a.email, password: PASSWORD, email_confirm: true,
      user_metadata: { full_name: a.full_name, role: a.role === 'admin' ? 'parent' : a.role },
    });
    if (error) throw error;
    user = data.user;
  }
  const { error } = await supabase.from('profiles').update({ role: a.role, approved: true, full_name: a.full_name }).eq('id', user.id);
  if (error) throw error;
  return user.id;
}

const ids = {};
for (const a of accounts) { ids[a.email] = await ensureUser(a); console.log('account ok:', a.email); }

// Classes
const classDefs = [
  { name: 'Grade 5', section: 'A', teacher_id: ids['teacher@school.test'] },
  { name: 'Grade 5', section: 'B', teacher_id: ids['teacher2@school.test'] },
  { name: 'Grade 6', section: 'A', teacher_id: ids['teacher2@school.test'] },
];
await supabase.from('classes').upsert(classDefs, { onConflict: 'name,section' });
const { data: classes } = await supabase.from('classes').select('*');
const cls = (n, s) => classes.find((c) => c.name === n && c.section === s).id;

// Students
const studentDefs = [
  { full_name: 'Hamza Tariq',  roll_number: '1', class_id: cls('Grade 5', 'A'), parent_id: ids['parent@school.test'],  profile_id: ids['student@school.test'], gender: 'Male' },
  { full_name: 'Zainab Tariq', roll_number: '2', class_id: cls('Grade 5', 'A'), parent_id: ids['parent@school.test'],  gender: 'Female' },
  { full_name: 'Bilal Raza',   roll_number: '3', class_id: cls('Grade 5', 'A'), parent_id: ids['parent2@school.test'], gender: 'Male' },
  { full_name: 'Areeba Noor',  roll_number: '4', class_id: cls('Grade 5', 'A'), gender: 'Female' },
  { full_name: 'Usman Shah',   roll_number: '1', class_id: cls('Grade 5', 'B'), gender: 'Male' },
  { full_name: 'Hiba Fatima',  roll_number: '1', class_id: cls('Grade 6', 'A'), parent_id: ids['parent2@school.test'], gender: 'Female' },
];
await supabase.from('students').upsert(studentDefs, { onConflict: 'class_id,roll_number' });
const { data: students } = await supabase.from('students').select('*');

// Attendance for the last 20 weekdays
const pick = (i) => (i % 9 === 0 ? 'Absent' : i % 7 === 0 ? 'Late' : 'Present');
const att = [];
let d = new Date();
let day = 0;
while (day < 20) {
  if (d.getDay() !== 0 && d.getDay() !== 6) {
    const date = d.toISOString().slice(0, 10);
    students.forEach((s, i) => att.push({ student_id: s.id, class_id: s.class_id, date, status: pick(day + i * 3 + 1), marked_by: null }));
    day++;
  }
  d = new Date(d.getTime() - 86400000);
}
await supabase.from('attendance').upsert(att, { onConflict: 'student_id,date' });

// Fee vouchers for the last 3 months
const now = new Date();
const months = [0, 1, 2].map((k) => { const m = new Date(now.getFullYear(), now.getMonth() - k, 1); return `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`; });
const fees = [];
students.forEach((s, i) => months.forEach((m, k) => fees.push({
  student_id: s.id, month: m, amount: 5000, due_date: `${m}-10`, status: k === 0 ? 'Unpaid' : (i + k) % 3 === 0 ? 'Unpaid' : 'Paid',
})));
await supabase.from('fee_vouchers').upsert(fees, { onConflict: 'student_id,month' });

// Exam results (Mid Term) for Grade 5-A
const subjects = ['English', 'Mathematics', 'Science', 'Urdu', 'Islamiat'];
const res = [];
students.filter((s) => s.class_id === cls('Grade 5', 'A')).forEach((s, i) => subjects.forEach((sub, j) => res.push({
  student_id: s.id, exam_name: 'Mid Term 2026', subject: sub, total_marks: 100, marks_obtained: 55 + ((i * 11 + j * 7) % 45), entered_by: ids['teacher@school.test'],
})));
await supabase.from('exam_results').upsert(res, { onConflict: 'student_id,exam_name,subject' });

console.log('\nDone! Test password for every account: ' + PASSWORD);
accounts.forEach((a) => console.log(`  ${a.role.padEnd(8)} ${a.email}`));
