import { useEffect, useState } from 'react';
import { NavLink } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import axiosClient, { extractErrorMessage } from '../utils/axiosClient';

const AdminVideo = () => {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    fetchProblems();
  }, []);

  const fetchProblems = async () => {
    try {
      setLoading(true);
      setError(null);
      const { data } = await axiosClient.get('/problem/getAllProblem');
      setProblems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to fetch problems'));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteVideo = async (id, title) => {
    if (!window.confirm(`Delete the video editorial for "${title}"?`)) return;

    try {
      setError(null);
      setNotice(null);
      await axiosClient.delete(`/video/delete/${id}`);
      setNotice(`Video editorial deleted for "${title}".`);
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to delete video editorial'));
    }
  };

  const getDifficultyBadge = (difficulty = '') => {
    switch (difficulty.toLowerCase()) {
      case 'easy':
        return 'badge-success';
      case 'medium':
        return 'badge-warning';
      case 'hard':
        return 'badge-error';
      default:
        return 'badge-neutral';
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <span className="loading loading-spinner loading-lg"></span>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 max-w-5xl">
      <div className="mb-4">
        <NavLink to="/admin" className="btn btn-ghost btn-sm gap-2">
          <ArrowLeft size={16} />
          Back to Admin
        </NavLink>
      </div>

      <div className="flex justify-between items-center mb-6">
        <h1 className="text-3xl font-bold">Video Editorial Management</h1>
      </div>

      {error && (
        <div className="alert alert-error shadow-lg my-4">
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="alert alert-success shadow-lg my-4">
          <span>{notice}</span>
        </div>
      )}

      {problems.length === 0 ? (
        <div className="alert bg-base-200">
          <span>Create a problem first before uploading video editorials.</span>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="table table-zebra w-full">
            <thead>
              <tr>
                <th>#</th>
                <th>Title</th>
                <th>Difficulty</th>
                <th>Tags</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {problems.map((problem, index) => (
                <tr key={problem._id}>
                  <th>{index + 1}</th>
                  <td>{problem.title}</td>
                  <td>
                    <span className={`badge ${getDifficultyBadge(problem.difficulty)}`}>
                      {problem.difficulty}
                    </span>
                  </td>
                  <td>
                    <span className="badge badge-outline">{problem.tags}</span>
                  </td>
                  <td>
                    <div className="flex gap-2">
                      <NavLink
                        to={`/admin/upload/${problem._id}`}
                        className="btn btn-sm btn-primary"
                      >
                        Upload
                      </NavLink>
                      <button
                        onClick={() => handleDeleteVideo(problem._id, problem.title)}
                        className="btn btn-sm btn-error"
                      >
                        Delete Video
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminVideo;
