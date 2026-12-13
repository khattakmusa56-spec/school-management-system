import { Router } from 'express';
import { supabase } from '../supabase.js';
import { requireAuth } from '../middleware.js';

const router = Router();
router.use(requireAuth('admin'));

const fail = (res, error, code = 400) => res.status(code).json({ error: error?.message || String(error) });

// ---------- Dashboard statistics ----------
router.get('/stats', async (req, res) => {
  try {
    const count = async (table, filter) => {
      let q = supabase.from(table).select('*', { count: 'exact', head: true });
      if (filter) q = filter(q);
      const { count: c, error } = await q;
      if (error) throw error;
      return c || 0;
    };
    const today = new Date().toISOString().slice(0, 10);

    const [students, teachers, parents, classes, pending, paid, unpaid] = await Promise.all([
      count('students'),
      count('profiles', (q) => q.eq('role', 'teacher').eq('approved', true)),
      count('profiles', (q) => q.eq('role', 'parent').eq('approved', true)),
      count('classes'),
      count('profiles', (q) => q.eq('approved', false)),
      count('fee_vouchers', (q) => q.eq('status', 'Paid')),
      count('fee_vouchers', (q) => q.eq('status', 'Unpaid')),
    ]);

    // Today's attendance
    const { data: att } = await supabase.from('attendance').select('status').eq('date', today);
    const attendanceToday = { Present: 0, Absent: 0, Late: 0 };
    (att || []).forEach((a) => (attendanceToday[a.status] += 1));

    // Fee money totals + monthly collection
    const { data: fees } = await supabase.from('fee_vouchers').select('amount,status,month');
    let collected = 0, pendingAmount = 0;
    const byMonth = {};
    (fees || []).forEach((f) => {
      const amt = Number(f.amount);
      if (f.status === 'Paid') collected += amt; else pendingAmount += amt;
      byMonth[f.month] = byMonth[f.month] || { month: f.month, Paid: 0, Unpaid: 0 };
      byMonth[f.month][f.status] += amt;
    });
    const feeByMonth = Object.values(byMonth).sort((a, b) => a.month.localeCompare(b.month)).slice(-6);

    // Students per class
    const { data: cls } = await supabase.from('classes').select('id,name,section,students(count)').order('name');
    const studentsPerClass = (cls || []).map((c) => ({ name: `${c.name}-${c.section}`, students: c.students?.[0]?.count || 0 }));

    res.json({ students, teachers, parents, classes, pending, vouchers: { paid, unpaid }, attendanceToday, collected, pendingAmount, feeByMonth, studentsPerClass });
  } catch (e) { fail(res, e, 500); }
});

// ---------- Create a user (teacher/parent/student/admin) already approved ----------
router.post('/users', async (req, res) => {
  const { email, password, full_name, role, phone } = req.body || {};
  if (!email || !password || !full_name || !['admin', 'teacher', 'parent', 'student'].includes(role))
    return fail(res, 'email, password, full_name and a valid role are required');
  if (password.length < 6) return fail(res, 'Password must be at least 6 characters');
  const { data, error } = await supabase.auth.admin.createUser({
    email, password, email_confirm: true,
    user_metadata: { full_name, role: role === 'admin' ? 'parent' : role, phone },
  });
  if (error) return fail(res, error);
  // The signup trigger creates the profile; then we set the real role + approve it.
  const { error: e2 } = await supabase.from('profiles')
    .update({ role, approved: true, full_name, phone: phone || null }).eq('id', data.user.id);
  if (e2) return fail(res, e2);
  res.json({ id: data.user.id });
});

// ---------- Delete a user completely (login + profile) ----------
router.delete('/users/:id', async (req, res) => {
  if (req.params.id === req.user.id) return fail(res, 'You cannot delete your own admin account');
  const { error } = await supabase.auth.admin.deleteUser(req.params.id);
  if (error) return fail(res, error);
  res.json({ ok: true });
});

// ---------- Admit a student (optionally creating the student's own login) ----------
router.post('/students', async (req, res) => {
  try {
    const { full_name, roll_number, class_id, parent_id, gender, date_of_birth, address, student_email, student_password, profile_id } = req.body || {};
    if (!full_name || !roll_number || !class_id) return fail(res, 'Name, roll number and class are required');

    let studentProfileId = profile_id || null;
    if (student_email && student_password) {
      if (student_password.length < 6) return fail(res, 'Student password must be at least 6 characters');
      const { data, error } = await supabase.auth.admin.createUser({
        email: student_email, password: student_password, email_confirm: true,
        user_metadata: { full_name, role: 'student' },
      });
      if (error) return fail(res, error);
      studentProfileId = data.user.id;
      await supabase.from('profiles').update({ role: 'student', approved: true }).eq('id', studentProfileId);
    } else if (studentProfileId) {
      await supabase.from('profiles').update({ approved: true }).eq('id', studentProfileId);
    }

    const { data, error } = await supabase.from('students').insert({
      full_name, roll_number, class_id, parent_id: parent_id || null, gender: gender || null,
      date_of_birth: date_of_birth || null, address: address || null, profile_id: studentProfileId,
    }).select().single();
    if (error) {
      if (student_email && studentProfileId) await supabase.auth.admin.deleteUser(studentProfileId); // undo
      return fail(res, error.code === '23505' ? 'That roll number already exists in this class' : error);
    }
    res.json(data);
  } catch (e) { fail(res, e, 500); }
});

// ---------- Delete a student (and the student's own login, if any) ----------
router.delete('/students/:id', async (req, res) => {
  const { data: st } = await supabase.from('students').select('profile_id').eq('id', req.params.id).single();
  const { error } = await supabase.from('students').delete().eq('id', req.params.id);
  if (error) return fail(res, error);
  if (st?.profile_id) await supabase.auth.admin.deleteUser(st.profile_id);
  res.json({ ok: true });
});

// ---------- Generate monthly fee vouchers ----------
// body: { month: 'YYYY-MM', amount: 5000, due_date: '2026-12-10', class_id?: uuid }
router.post('/vouchers/generate', async (req, res) => {
  try {
    const { month, amount, due_date, class_id } = req.body || {};
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) return fail(res, 'Month must look like 2026-12');
    if (!(Number(amount) >= 0) || amount === '' || amount == null) return fail(res, 'Enter a valid fee amount');
    if (!due_date) return fail(res, 'Due date is required');

    let q = supabase.from('students').select('id');
    if (class_id) q = q.eq('class_id', class_id);
    const { data: students, error } = await q;
    if (error) return fail(res, error);
    if (!students.length) return fail(res, 'No students found for that selection');

    const { data: existing } = await supabase.from('fee_vouchers').select('student_id').eq('month', month).in('student_id', students.map((s) => s.id));
    const have = new Set((existing || []).map((e) => e.student_id));
    const rows = students.filter((s) => !have.has(s.id)).map((s) => ({ student_id: s.id, month, amount: Number(amount), due_date }));
    if (rows.length) {
      const { error: e2 } = await supabase.from('fee_vouchers').insert(rows);
      if (e2) return fail(res, e2);
    }
    res.json({ created: rows.length, skipped: students.length - rows.length });
  } catch (e) { fail(res, e, 500); }
});

export default router;
