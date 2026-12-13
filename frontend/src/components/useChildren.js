import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';

// Loads the student record(s) the current parent/student is allowed to see (RLS filters the rows).
export function useChildren() {
  const { profile } = useAuth();
  const [children, setChildren] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('students').select('*, classes(name,section,profiles:teacher_id(full_name))').order('full_name');
      setChildren(data || []);
      setSelected((data || [])[0]?.id || null);
      setLoading(false);
    })();
  }, [profile?.id]);
  return { children, selected, setSelected, loading, current: children.find((c) => c.id === selected) };
}
