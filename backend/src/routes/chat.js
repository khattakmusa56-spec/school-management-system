import { Router } from 'express';
import { supabase } from '../supabase.js';
import { requireAuth } from '../middleware.js';

const router = Router();

// Who is allowed to chat/call with who:
//  - a teacher can talk to the parents of students in the teacher's classes
//  - a parent can talk to the teachers of their children's classes
export async function allowedContacts(user) {
  if (user.role === 'teacher') {
    const { data: classes } = await supabase.from('classes').select('id,name,section').eq('teacher_id', user.id);
    const ids = (classes || []).map((c) => c.id);
    if (!ids.length) return [];
    const { data: students } = await supabase.from('students').select('full_name,class_id,parent_id,profiles:parent_id(id,full_name,email)').in('class_id', ids).not('parent_id', 'is', null);
    const map = new Map();
    (students || []).forEach((s) => {
      if (!s.profiles) return;
      const c = map.get(s.profiles.id) || { id: s.profiles.id, full_name: s.profiles.full_name, subtitle: [] };
      c.subtitle.push(`Parent of ${s.full_name}`);
      map.set(s.profiles.id, c);
    });
    return [...map.values()].map((c) => ({ ...c, subtitle: c.subtitle.join(', ') }));
  }
  if (user.role === 'parent') {
    const { data: students } = await supabase.from('students').select('full_name,classes:class_id(name,section,teacher_id,profiles:teacher_id(id,full_name))').eq('parent_id', user.id);
    const map = new Map();
    (students || []).forEach((s) => {
      const t = s.classes?.profiles;
      if (!t) return;
      const c = map.get(t.id) || { id: t.id, full_name: t.full_name, subtitle: [] };
      c.subtitle.push(`Teacher of ${s.full_name} (${s.classes.name}-${s.classes.section})`);
      map.set(t.id, c);
    });
    return [...map.values()].map((c) => ({ ...c, subtitle: c.subtitle.join(', ') }));
  }
  return [];
}

export async function canContact(user, otherId) {
  const list = await allowedContacts(user);
  return list.some((c) => c.id === otherId);
}

router.get('/contacts', requireAuth('teacher', 'parent'), async (req, res) => {
  try {
    const contacts = await allowedContacts(req.user);
    // unread counts per contact
    const { data: unread } = await supabase.from('messages').select('sender_id').eq('receiver_id', req.user.id).eq('read', false);
    const counts = {};
    (unread || []).forEach((m) => (counts[m.sender_id] = (counts[m.sender_id] || 0) + 1));
    res.json(contacts.map((c) => ({ ...c, unread: counts[c.id] || 0 })));
  } catch (e) { res.status(500).json({ error: e.message }); }
});

export default router;
