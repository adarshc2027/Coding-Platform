import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router';
import { useDispatch, useSelector } from 'react-redux';
import { checkAuth } from './authSlice';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Homepage from './pages/Homepage';
import ProblemPage from './pages/ProblemPage';
import Admin from './pages/Admin';
import AdminPanel from './components/AdminPanel';
import AdminUpdate from './components/AdminUpdate';
import AdminVideo from './components/AdminVideo';
import AdminDelete from './components/AdminDelete';
import AdminUpload from './components/AdminUpload';

function App() {
  const dispatch = useDispatch();
  const { isAuthenticated, user, initializing } = useSelector((state) => state.auth);

  useEffect(() => {
    dispatch(checkAuth());
  }, [dispatch]);

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  const isAdmin = isAuthenticated && user?.role === 'admin';

  return (
    <Routes>
      <Route
        path="/"
        element={isAuthenticated ? <Homepage /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/signup"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Signup />}
      />
      <Route
        path="/problem/:problemId"
        element={isAuthenticated ? <ProblemPage /> : <Navigate to="/login" replace />}
      />
      <Route
        path="/admin"
        element={isAdmin ? <Admin /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/create"
        element={isAdmin ? <AdminPanel mode="create" /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/update"
        element={isAdmin ? <AdminUpdate /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/update/:problemId"
        element={isAdmin ? <AdminPanel mode="edit" /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/delete"
        element={isAdmin ? <AdminDelete /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/video"
        element={isAdmin ? <AdminVideo /> : <Navigate to="/" replace />}
      />
      <Route
        path="/admin/upload/:problemId"
        element={isAdmin ? <AdminUpload /> : <Navigate to="/" replace />}
      />
      <Route
        path="*"
        element={<Navigate to={isAuthenticated ? '/' : '/login'} replace />}
      />
    </Routes>
  );
}

export default App;
