import { Link, useNavigate } from 'react-router-dom';
import { useContext, useState, useEffect, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { PenSquare, LogOut, User, Bell, Heart, MessageSquare, UserPlus } from 'lucide-react';
import api from '../utils/api';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const socket = useContext(SocketContext);
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    if (!user) return;
    const fetchNotifications = async () => {
      try {
        const { data } = await api.get('/notifications');
        setNotifications(data);
      } catch (err) {
        console.error(err);
      }
    };
    fetchNotifications();
  }, [user]);

  useEffect(() => {
    if (!socket) return;
    socket.on('notification', (newNotification) => {
      setNotifications(prev => [newNotification, ...prev]);
    });
    return () => socket.off('notification');
  }, [socket]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowNotifications(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const markAsRead = async (id, targetUrl) => {
    try {
      if (!notifications.find(n => n._id === id).isRead) {
         await api.put(`/notifications/${id}/read`);
         setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      }
      setShowNotifications(false);
      if (targetUrl) navigate(targetUrl);
    } catch (err) {
      console.error(err);
    }
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'like': return <Heart size={16} fill="var(--error)" color="var(--error)" />;
      case 'comment': return <MessageSquare size={16} color="var(--accent-primary)" />;
      case 'follow': return <UserPlus size={16} color="currentColor" />;
      default: return <Bell size={16} />;
    }
  };

  return (
    <nav className="navbar" style={{ position: 'relative', zIndex: 50 }}>
      <div className="container" style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
        <Link to="/" className="title title-glow" style={{ fontSize: '1.8rem', margin: 0, fontWeight: 800 }}>Blogify</Link>
        <div className="nav-links" style={{ display: 'flex', alignItems: 'center' }}>
          {user ? (
            <>
              <Link to="/create-post" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>
                <PenSquare size={18} style={{ marginRight: '0.5rem' }}/> Write
              </Link>

              <div ref={dropdownRef} style={{ position: 'relative', marginLeft: '1rem' }}>
                <button 
                  className="action-btn" 
                  onClick={() => setShowNotifications(!showNotifications)}
                  style={{ position: 'relative' }}
                >
                  <Bell size={20} />
                  {unreadCount > 0 && (
                    <span style={{ position: 'absolute', top: -5, right: -5, background: 'var(--error)', color: '#fff', fontSize: '10px', borderRadius: '50%', padding: '2px 6px', fontWeight: 'bold' }}>
                      {unreadCount}
                    </span>
                  )}
                </button>
                
                {showNotifications && (
                  <div className="glass-panel" style={{ position: 'absolute', right: 0, top: '40px', width: '320px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.5rem', boxShadow: '0 10px 25px rgba(0,0,0,0.5)', zIndex: 100 }}>
                    <h3 style={{ margin: '0 0 0.5rem 0', fontSize: '1rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>Notifications</h3>
                    {notifications.length === 0 ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', textAlign: 'center', margin: '1rem 0' }}>No notifications yet.</p>
                    ) : (
                      <div style={{ maxHeight: '300px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                        {notifications.map(notif => {
                          const actionText = notif.type === 'like' ? 'liked your post' : notif.type === 'comment' ? 'commented on your post' : 'started following you';
                          const targetUrl = notif.post ? `/post/${notif.post.slug || notif.post._id}` : `/profile`;
                          
                          return (
                            <div 
                              key={notif._id} 
                              onClick={() => markAsRead(notif._id, targetUrl)}
                              style={{ display: 'flex', gap: '10px', padding: '0.5rem', borderRadius: '8px', cursor: 'pointer', background: notif.isRead ? 'transparent' : 'rgba(255,255,255,0.05)', transition: 'background 0.2s', alignItems: 'center' }}
                            >
                              <div style={{ background: 'rgba(255,255,255,0.1)', padding: '8px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {getNotificationIcon(notif.type)}
                              </div>
                              <div style={{ flex: 1 }}>
                                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-primary)' }}>
                                   <strong style={{ color: 'var(--accent-primary)' }}>{notif.sender?.username}</strong> {actionText}
                                </p>
                              </div>
                              {!notif.isRead && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'var(--accent-primary)' }} />}
                            </div>
                          )
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <Link to="/profile" className="action-btn" style={{ marginLeft: '1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                {user.avatar ? (
                   <img src={user.avatar} alt="Profile" style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--accent-cyan)' }} />
                ) : (
                   <User size={20} />
                )}
                <span>{user.username}</span>
              </Link>
              {user.role === 'admin' && (
                <Link to="/admin" className="action-btn" style={{ marginLeft: '1rem', color: 'var(--accent-primary)' }}>
                  Admin Panel
                </Link>
              )}
              <button onClick={handleLogout} className="action-btn" style={{ marginLeft: '1rem' }}>
                <LogOut size={20} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-outline" style={{ padding: '0.4rem 1rem' }}>Login</Link>
              <Link to="/register" className="btn btn-primary" style={{ padding: '0.4rem 1rem', marginLeft: '0.5rem' }}>Get Started</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
