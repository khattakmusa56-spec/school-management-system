import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { PageLoader } from './components/ui';
import Login from './pages/Login';
import Register from './pages/Register';
import Pending from './pages/Pending';
import AdminDashboard from './pages/admin/Dashboard';
import AdminUsers from './pages/admin/Users';
import AdminStudents from './pages/admin/Students';
import AdminClasses from './pages/admin/Classes';
import AdminFees from './pages/admin/Fees';
import TeacherDashboard from './pages/teacher/Dashboard';
import TeacherClasses from './pages/teacher/MyClasses';
import TeacherAttendance from './pages/teacher/Attendance';
import TeacherMarks from './pages/teacher/Marks';
import TeacherReports from './pages/teacher/ReportCards';
import Messages from './pages/shared/Messages';
import ParentDashboard from './pages/parent/Dashboard';
import AttendanceView from './pages/shared/AttendanceView';
import FeesView from './pages/parent/Fees';
import ResultsView from './pages/shared/ResultsView';
import StudentProfile from './pages/student/Profile';

const home = (role) => `/${role}`;

// Only lets a logged in, approved user with the right role see a page
function Protected({ roles, children }) {
  const { session, profile, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!session) return <Navigate to="/login" replace />;
  if (!profile) return <PageLoader />;
  if (!profile.approved) return <Navigate to="/pending" replace />;
  if (!roles.includes(profile.role)) return <Navigate to={home(profile.role)} replace />;
  return children;
}

function Landing() {
  const { session, profile, loading } = useAuth();
  if (loading || (session && !profile)) return <PageLoader />;
  if (!session) return <Navigate to="/login" replace />;
  return <Navigate to={profile.approved ? home(profile.role) : '/pending'} replace />;
}

export default function App() {
  const wrap = (roles, el) => <Protected roles={roles}>{el}</Protected>;
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/pending" element={<Pending />} />

      <Route element={<Protected roles={['admin', 'teacher', 'parent', 'student']}><Layout /></Protected>}>
        <Route path="/admin" element={wrap(['admin'], <AdminDashboard />)} />
        <Route path="/admin/users" element={wrap(['admin'], <AdminUsers />)} />
        <Route path="/admin/students" element={wrap(['admin'], <AdminStudents />)} />
        <Route path="/admin/classes" element={wrap(['admin'], <AdminClasses />)} />
        <Route path="/admin/fees" element={wrap(['admin'], <AdminFees />)} />

        <Route path="/teacher" element={wrap(['teacher'], <TeacherDashboard />)} />
        <Route path="/teacher/students" element={wrap(['teacher'], <TeacherClasses />)} />
        <Route path="/teacher/attendance" element={wrap(['teacher'], <TeacherAttendance />)} />
        <Route path="/teacher/marks" element={wrap(['teacher'], <TeacherMarks />)} />
        <Route path="/teacher/reports" element={wrap(['teacher'], <TeacherReports />)} />
        <Route path="/teacher/messages" element={wrap(['teacher'], <Messages />)} />

        <Route path="/parent" element={wrap(['parent'], <ParentDashboard />)} />
        <Route path="/parent/attendance" element={wrap(['parent'], <AttendanceView />)} />
        <Route path="/parent/fees" element={wrap(['parent'], <FeesView />)} />
        <Route path="/parent/results" element={wrap(['parent'], <ResultsView />)} />
        <Route path="/parent/messages" element={wrap(['parent'], <Messages />)} />

        <Route path="/student" element={wrap(['student'], <StudentProfile />)} />
        <Route path="/student/attendance" element={wrap(['student'], <AttendanceView />)} />
        <Route path="/student/results" element={wrap(['student'], <ResultsView />)} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
