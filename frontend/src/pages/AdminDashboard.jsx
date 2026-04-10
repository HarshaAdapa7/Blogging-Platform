import { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/api';
import { ShieldAlert, UserX, UserCheck, Trash2, CheckCircle } from 'lucide-react';

const AdminDashboard = () => {
  const { user } = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState('users');
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [usersRes, reportsRes] = await Promise.all([
          api.get('/admin/users'),
          api.get('/admin/reports')
        ]);
        setUsers(usersRes.data);
        setReports(reportsRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    if (user?.role === 'admin') {
      fetchData();
    }
  }, [user]);

  const toggleBan = async (id) => {
    try {
      const { data } = await api.put(`/admin/users/${id}/ban`);
      setUsers(users.map(u => u._id === id ? { ...u, isBanned: data.isBanned } : u));
    } catch (err) {
      alert(err.response?.data?.message || 'Error executing action');
    }
  };

  const resolveReport = async (id, action) => {
    if (!window.confirm(`Are you sure you want to ${action === 'deleteContent' ? 'delete this content' : 'dismiss this report'}?`)) return;
    try {
      const { data } = await api.put(`/admin/reports/${id}/resolve`, { action });
      setReports(reports.map(r => r._id === id ? data : r));
    } catch (err) {
      alert('Error updating report');
    }
  };

  if (!user || user.role !== 'admin') {
    return <div className="text-center mt-4 glass-panel p-4"><h3>Access Denied. Admins Only.</h3></div>;
  }

  if (loading) return <div className="text-center mt-4">Loading dashboard...</div>;

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', paddingBottom: '2rem' }}>
      <h1 className="title" style={{ marginBottom: '2rem' }}><ShieldAlert style={{display:'inline'}}/> Admin Dashboard</h1>
      
      <div className="flex gap-4 mb-4">
        <button className={`btn ${activeTab === 'users' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('users')}>Users Management</button>
        <button className={`btn ${activeTab === 'reports' ? 'btn-primary' : 'btn-outline'}`} onClick={() => setActiveTab('reports')}>Moderation Queue</button>
      </div>

      {activeTab === 'users' && (
        <div className="glass-panel" style={{ padding: '1.5rem', overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '1rem' }}>Username</th>
                <th style={{ padding: '1rem' }}>Email</th>
                <th style={{ padding: '1rem' }}>Role</th>
                <th style={{ padding: '1rem' }}>Status</th>
                <th style={{ padding: '1rem' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map(u => (
                <tr key={u._id} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  <td style={{ padding: '1rem' }}>{u.username}</td>
                  <td style={{ padding: '1rem' }}>{u.email}</td>
                  <td style={{ padding: '1rem' }}>{u.role}</td>
                  <td style={{ padding: '1rem', color: u.isBanned ? 'var(--error)' : 'var(--text-primary)' }}>
                    {u.isBanned ? 'Banned' : 'Active'}
                  </td>
                  <td style={{ padding: '1rem' }}>
                    {u.role !== 'admin' && (
                      <button 
                        onClick={() => toggleBan(u._id)}
                        className="btn btn-outline flex items-center gap-2"
                        style={{ padding: '0.25rem 0.5rem', color: u.isBanned ? 'var(--text-primary)' : 'var(--error)', borderColor: u.isBanned ? 'var(--text-primary)' : 'rgba(239, 68, 68, 0.5)' }}
                      >
                        {u.isBanned ? <><UserCheck size={14} /> Unban</> : <><UserX size={14} /> Ban</>}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'reports' && (
        <div className="glass-panel" style={{ padding: '1.5rem' }}>
          {reports.length === 0 ? <p>No reports to show.</p> : (
            reports.map(r => (
              <div key={r._id} className="glass-panel mb-4" style={{ padding: '1.5rem', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <div className="flex justify-between items-center mb-2">
                  <span style={{ fontWeight: 'bold' }}>Target: {r.targetType} ({r.targetId})</span>
                  <span style={{ padding: '0.25rem 0.5rem', background: r.status === 'pending' ? 'var(--accent-primary)' : 'rgba(255,255,255,0.1)', borderRadius: '4px', fontSize: '0.875rem' }}>
                    {r.status.toUpperCase()}
                  </span>
                </div>
                <p><strong>Reported By:</strong> {r.reporter?.username || 'Unknown'}</p>
                <p><strong>Reason:</strong> {r.reason}</p>
                {r.details && <p><strong>Details:</strong> {r.details}</p>}
                
                {r.status === 'pending' && (
                  <div className="flex gap-2 mt-4">
                    <button className="btn flex items-center gap-2" style={{ background: 'var(--error)' }} onClick={() => resolveReport(r._id, 'deleteContent')}>
                      <Trash2 size={16} /> Delete Offending Content
                    </button>
                    <button className="btn btn-outline flex items-center gap-2" onClick={() => resolveReport(r._id, 'dismiss')}>
                      <CheckCircle size={16} /> Dismiss Report
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
export default AdminDashboard;
