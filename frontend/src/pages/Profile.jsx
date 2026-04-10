import { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Link, useParams } from 'react-router-dom';
import { User, Heart, Clock, BookOpen, Bookmark, Users, Camera, Loader2, Edit } from 'lucide-react';
import api from '../utils/api';

const Profile = () => {
  const { id: profileId } = useParams();
  const { user, refreshUser } = useContext(AuthContext);
  const [profileUser, setProfileUser] = useState(null);
  const isOwnProfile = !profileId || (user && profileId === user._id);
  
  const [stats, setStats] = useState({ posts: 0, likesReceived: 0 });
  const [userPosts, setUserPosts] = useState([]);
  const [savedPosts, setSavedPosts] = useState([]);
  const [draftPosts, setDraftPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('stories'); // 'stories', 'saved', 'drafts', 'analytics'
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isViewingNetwork, setIsViewingNetwork] = useState(null); // 'followers' or 'following'
  const [networkUsers, setNetworkUsers] = useState({ followers: [], following: [] });
  const [editForm, setEditForm] = useState({ username: '', bio: '' });
  const fileInputRef = useRef(null);

  const handleAvatarUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingAvatar(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const { data } = await api.post('/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      const avatarUrl = `http://localhost:5000${data.url}`;
      
      await api.put('/auth/profile', { avatar: avatarUrl });
      await refreshUser();
    } catch (err) {
      console.error(err);
      alert('Failed to upload avatar');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      await api.put('/auth/profile', editForm);
      await refreshUser();
      setIsEditingProfile(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update profile');
    }
  };

  const handleFollow = async () => {
    if (!user) return alert("You need to log in to follow.");
    try {
      await api.put(`/auth/follow/${profileUser._id}`);
      setProfileUser(prev => {
        const isFollowing = prev.followers.includes(user._id);
        return {
          ...prev,
          followers: isFollowing 
            ? prev.followers.filter(id => id !== user._id) 
            : [...prev.followers, user._id]
        };
      });
      refreshUser();
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        if (isOwnProfile) {
          if (!user) { setLoading(false); return; }
          await refreshUser(); 
          setEditForm({ username: user.username, bio: user.bio || '' });
          setProfileUser(user);
        } else {
          const { data } = await api.get(`/auth/user/${profileId}`);
          setProfileUser(data);
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchUserData();
  }, [profileId, user?._id]);

  useEffect(() => {
    const fetchPostsAndDrafts = async () => {
      if (!profileUser) return;
      try {
        const [{ data: posts }, { data: drafts }, { data: network }] = await Promise.all([
          api.get('/posts'),
          isOwnProfile ? api.get('/posts/my/drafts') : { data: [] },
          isOwnProfile ? api.get('/auth/network') : { data: { followers: profileUser.followers, following: profileUser.following } }
        ]);
        const personalPosts = posts.filter(p => p.author._id === profileUser._id);
        const bookmarkedPosts = isOwnProfile ? posts.filter(p => profileUser.bookmarks?.includes(p._id)) : [];
        
        const totalLikes = personalPosts.reduce((acc, post) => acc + post.likes.length, 0);
        
        setUserPosts(personalPosts);
        setSavedPosts(bookmarkedPosts);
        setDraftPosts(drafts);
        setNetworkUsers(network);
        setStats({ posts: personalPosts.length, likesReceived: totalLikes });
      } catch(err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchPostsAndDrafts();
  }, [profileUser]);

  if (loading) return <div className="text-center mt-4">Loading profile...</div>;
  if (!profileUser) return <div className="text-center mt-4 glass-panel" style={{padding: '2rem'}}>User not found.</div>;

  const displayPosts = activeTab === 'stories' ? userPosts : activeTab === 'drafts' ? draftPosts : savedPosts;
  
  const isVerified = (profileUser.followers?.length > 2) || (stats.likesReceived > 0);

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto', paddingBottom: '4rem' }}>
      
      {/* Profile Header with Extra Advanced Neon Styling */}
      <div className="profile-banner glass-panel" style={{ position: 'relative', overflow: 'hidden', padding: '0', border: 'none', marginBottom: '4rem', borderRadius: 'var(--border-radius)' }}>
        {/* Dynamic Neon Banner Background */}
        <div style={{ height: '220px', width: '100%', background: 'linear-gradient(45deg, rgba(0, 240, 255, 0.4), rgba(112, 0, 255, 0.4))', position: 'relative' }}>
          <div style={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle at 20% 50%, rgba(255,255,255,0.2) 0%, transparent 50%), radial-gradient(circle at 80% 50%, rgba(255,0,85,0.2) 0%, transparent 50%)' }} />
          <div style={{ position: 'absolute', inset: 0, backdropFilter: 'blur(30px)', WebkitBackdropFilter: 'blur(30px)' }} />
          <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '100px', background: 'linear-gradient(to top, var(--bg-surface), transparent)' }} />
        </div>
        
        <div style={{ position: 'relative', padding: '0 3rem 3rem 3rem', marginTop: '-75px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '2.5rem', flexWrap: 'wrap' }}>
            
            {/* Advanced Glowing Avatar Container */}
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', inset: '-5px', background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple), var(--accent-magenta))', borderRadius: '50%', zIndex: 0, filter: 'blur(8px)', opacity: 0.8 }} />
              
              <div 
                style={{ width: '150px', height: '150px', borderRadius: '50%', backgroundColor: 'var(--bg-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '4px solid var(--bg-surface)', zIndex: 10, position: 'relative', cursor: isOwnProfile ? 'pointer' : 'default', overflow: 'hidden', boxShadow: '0 10px 25px rgba(0,0,0,0.5)' }}
              onClick={() => isOwnProfile && fileInputRef.current?.click()}
              onMouseEnter={(e) => isOwnProfile && (e.currentTarget.lastChild.style.opacity = 1)}
              onMouseLeave={(e) => isOwnProfile && (e.currentTarget.lastChild.style.opacity = 0)}
            >
              {uploadingAvatar ? (
                <Loader2 size={50} color="var(--accent-cyan)" className="animate-spin" />
              ) : profileUser.avatar ? (
                <img src={profileUser.avatar} style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} alt={profileUser.username} />
              ) : (
                <User size={80} color="var(--accent-cyan)" />
              )}
              
              {isOwnProfile && !uploadingAvatar && (
                <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0, transition: 'opacity 0.2s', borderRadius: '50%' }}>
                  <Camera size={30} color="#fff" />
                </div>
              )}
              {isOwnProfile && <input type="file" ref={fileInputRef} onChange={handleAvatarUpload} accept="image/*" style={{ display: 'none' }} />}
            </div>
          </div>
            
            <div style={{ flex: 1, paddingBottom: '0.5rem', display: 'flex', flexDirection: 'column' }}>
              <div style={{ display: 'flex', width: '100%', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                   <h1 className="title title-glow" style={{ fontSize: '3rem', margin: '0 0 0.5rem 0', letterSpacing: '-1px' }}>
                     {profileUser.username} {isVerified && <span style={{ fontSize: '1.8rem', color: '#1DA1F2', marginLeft: '8px' }} title="Verified Author">✔️</span>}
                   </h1>
                   {profileUser.email && <p style={{ color: 'var(--text-secondary)', fontSize: '1.1rem', margin: '0 0 0.5rem 0', fontFamily: 'var(--font-reading)', display: 'inline-block', padding: '0.3rem 1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '20px', border: '1px solid var(--border-subtle)' }}>{profileUser.email}</p>}
                </div>
                {isOwnProfile ? (
                  <button className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0.5rem 1.2rem', marginTop: '0.8rem', borderRadius: '12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border-color)' }} onClick={() => setIsEditingProfile(true)}>
                    <Edit size={16} /> Edit Profile
                  </button>
                ) : (
                  user && (
                   <button 
                     className={`btn ${profileUser.followers?.includes(user._id) ? 'btn-outline' : 'btn-primary'}`} 
                     style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '0.5rem 1.2rem', marginTop: '0.8rem', borderRadius: '12px', borderColor: profileUser.followers?.includes(user._id) ? 'var(--border-color)' : 'transparent' }} 
                     onClick={handleFollow}
                   >
                     {profileUser.followers?.includes(user._id) ? 'Following' : 'Follow'}
                   </button>
                  )
                )}
              </div>
              {profileUser.bio && <p style={{ color: 'var(--text-primary)', margin: 0, marginTop: '0.5rem', maxWidth: '500px', lineHeight: '1.5' }}>{profileUser.bio}</p>}
            </div>
          </div>

          <div className="flex gap-5 mt-4" style={{ marginTop: '2.5rem', flexWrap: 'wrap' }}>
            <div className="glass-panel stat-box" onClick={() => setIsViewingNetwork('followers')} style={{ cursor: 'pointer', padding: '1.5rem', background: 'rgba(0, 240, 255, 0.05)', border: '1px solid rgba(0, 240, 255, 0.15)', flex: 1, minWidth: '160px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent-cyan)', opacity: 0.5 }} />
              <h3 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-primary)', fontWeight: '800' }}>{profileUser.followers?.length || 0}</h3>
              <span style={{ fontSize: '0.95rem', color: 'var(--accent-cyan)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}><Users size={16} /> Followers</span>
            </div>
            <div className="glass-panel stat-box" onClick={() => setIsViewingNetwork('following')} style={{ cursor: 'pointer', padding: '1.5rem', background: 'rgba(112, 0, 255, 0.05)', border: '1px solid rgba(112, 0, 255, 0.15)', flex: 1, minWidth: '160px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent-purple)', opacity: 0.5 }} />
              <h3 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-primary)', fontWeight: '800' }}>{profileUser.following?.length || 0}</h3>
              <span style={{ fontSize: '0.95rem', color: '#c084fc', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}><Users size={16} /> Following</span>
            </div>
            <div className="glass-panel stat-box" style={{ padding: '1.5rem', background: 'rgba(255, 0, 85, 0.05)', border: '1px solid rgba(255, 0, 85, 0.15)', flex: 1, minWidth: '160px', position: 'relative', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--error)', opacity: 0.5 }} />
              <h3 style={{ fontSize: '2rem', margin: 0, color: 'var(--text-primary)', fontWeight: '800' }}>{stats.likesReceived}</h3>
              <span style={{ fontSize: '0.95rem', color: 'var(--error)', display: 'flex', alignItems: 'center', gap: '6px', marginTop: '6px', textTransform: 'uppercase', letterSpacing: '1px', fontWeight: '600' }}><Heart size={16} /> Likes Received</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--border-color)', marginBottom: '2rem' }}>
        <button 
          onClick={() => setActiveTab('stories')}
          style={{ background: 'none', border: 'none', color: activeTab === 'stories' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'stories' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'stories' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <BookOpen size={18} /> {isOwnProfile ? 'My Stories' : 'Stories'} ({userPosts.length})
        </button>
        {isOwnProfile && (
          <>
            <button 
              onClick={() => setActiveTab('saved')}
              style={{ background: 'none', border: 'none', color: activeTab === 'saved' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'saved' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'saved' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Bookmark size={18} /> Saved Articles ({savedPosts.length})
            </button>
            <button 
              onClick={() => setActiveTab('drafts')}
              style={{ background: 'none', border: 'none', color: activeTab === 'drafts' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'drafts' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'drafts' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <span style={{ fontSize: '18px' }}>📂</span> Drafts ({draftPosts.length})
            </button>
            <button 
              onClick={() => setActiveTab('analytics')}
              style={{ background: 'none', border: 'none', color: activeTab === 'analytics' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'analytics' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'analytics' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <span style={{ fontSize: '18px' }}>📊</span> Analytics
            </button>
          </>
        )}
      </div>
      
      {displayPosts.length === 0 ? (
        <div className="glass-panel text-center" style={{ padding: '4rem', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <h3 style={{ marginBottom: '1rem', fontSize: '1.4rem' }}>
            {activeTab === 'stories' 
              ? (isOwnProfile ? "You haven't published any stories yet." : `${profileUser.username} hasn't published any stories yet.`) 
              : activeTab === 'drafts' ? "You do not have any saved drafts." : "You haven't saved any articles."}
          </h3>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '2rem' }}>
            {activeTab === 'stories' 
              ? (isOwnProfile ? "Share your ideas and expertise with the world." : "Check back later for new content!") 
              : activeTab === 'drafts' ? "Jot down your brilliant ideas." : "Bookmark interesting posts to read them later."}
          </p>
          {isOwnProfile && activeTab === 'stories' && (
            <Link to={"/create-post"} className="btn btn-primary">
              Write a Story
            </Link>
          )}
        </div>
      ) : (
        <div className="home-masonry-grid">
          {displayPosts.map(post => (
            <div key={post._id} className="glass-panel post-card" style={{ breakInside: 'avoid', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', position: 'relative', border: post.visibility === 'close_friends' ? '2px solid rgba(0, 255, 100, 0.4)' : undefined }}>
              {post.visibility === 'close_friends' && (
                <span style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0, 255, 100, 0.2)', color: '#00ff64', padding: '4px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 'bold', zIndex: 10 }}>
                   🟢 Close Friends
                </span>
              )}
              {post.coverImage && (
                <div style={{ width: '100%', height: '180px', marginBottom: '1rem', borderRadius: '12px', overflow: 'hidden' }}>
                   <img src={post.coverImage} alt={post.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.3s ease' }} className="post-card-img" />
                </div>
              )}
              <h3 style={{ fontSize: '1.3rem', lineHeight: '1.3', marginBottom: '0.5rem' }}><Link to={`/post/${post.slug || post._id}`}>{post.title}</Link></h3>
              <div className="post-meta" style={{ marginBottom: '1rem' }}>
                <span className="flex items-center gap-1"><Clock size={14} /> {post.readingTime} min</span>
                <span className="flex items-center gap-1"><Heart size={14} /> {post.likes.length}</span>
              </div>
              <div className="post-actions" style={{ marginTop: 'auto', paddingTop: '1rem' }}>
                <Link to={activeTab === 'drafts' ? `/edit-post/${post._id}` : `/post/${post.slug || post._id}`} className="action-btn" style={{ color: 'var(--accent-primary)', fontWeight: '500' }}>
                  {activeTab === 'drafts' ? 'Edit Draft ✏️' : 'Read Article →'}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {activeTab === 'analytics' && (
        <div className="glass-panel" style={{ padding: '2rem' }}>
          <h2 style={{ marginBottom: '2rem', fontSize: '1.8rem', fontWeight: '800' }}>Engagement Analytics</h2>
          
          <div style={{ display: 'flex', gap: '2rem', flexWrap: 'wrap', marginBottom: '3rem' }}>
            <div className="stat-box glass-panel" style={{ flex: 1, minWidth: '200px', padding: '1.5rem', background: 'rgba(0, 240, 255, 0.05)', border: '1px solid var(--accent-cyan)' }}>
              <h4 style={{ color: 'var(--text-secondary)', margin: '0 0 0.5rem 0' }}>Total Views</h4>
              <p style={{ fontSize: '2.5rem', margin: 0, fontWeight: '800', color: 'var(--accent-cyan)' }}>
                {userPosts.reduce((acc, p) => acc + (p.views || 0), 0)}
              </p>
            </div>
            <div className="stat-box glass-panel" style={{ flex: 1, minWidth: '200px', padding: '1.5rem', background: 'rgba(112, 0, 255, 0.05)', border: '1px solid var(--accent-purple)' }}>
              <h4 style={{ color: 'var(--text-secondary)', margin: '0 0 0.5rem 0' }}>Total Claps</h4>
              <p style={{ fontSize: '2.5rem', margin: 0, fontWeight: '800', color: 'var(--accent-purple)' }}>
                {userPosts.reduce((acc, p) => acc + (p.claps || 0), 0)}
              </p>
            </div>
            <div className="stat-box glass-panel" style={{ flex: 1, minWidth: '200px', padding: '1.5rem', background: 'rgba(255, 0, 85, 0.05)', border: '1px solid var(--error)' }}>
              <h4 style={{ color: 'var(--text-secondary)', margin: '0 0 0.5rem 0' }}>Engagement Rate</h4>
              <p style={{ fontSize: '2.5rem', margin: 0, fontWeight: '800', color: 'var(--error)' }}>
                {(() => {
                  const views = userPosts.reduce((acc, p) => acc + (p.views || 0), 0);
                  const engages = userPosts.reduce((acc, p) => acc + (p.likes.length) + (p.claps || 0), 0);
                  return views === 0 ? '0%' : ((engages / views) * 100).toFixed(1) + '%';
                })()}
              </p>
            </div>
          </div>
          
          <h3 style={{ marginBottom: '1.5rem', fontSize: '1.4rem' }}>Post Performance (Views)</h3>
          <div style={{ height: '250px', display: 'flex', alignItems: 'flex-end', gap: '1rem', borderBottom: '2px solid var(--border-color)', borderLeft: '2px solid var(--border-color)', padding: '1rem 0 0 1rem', overflowX: 'auto' }}>
            {userPosts.length > 0 ? userPosts.slice(0, 10).map((post, idx) => {
              const maxViews = Math.max(...userPosts.map(p => p.views || 0)) || 1;
              const heightPct = Math.max(((post.views || 0) / maxViews) * 100, 5); // min 5% height
              return (
                <div key={post._id} style={{ height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', gap: '0.5rem', minWidth: '60px' }}>
                   <div style={{ width: '40px', height: `${heightPct}%`, background: 'linear-gradient(to top, var(--accent-purple), var(--accent-cyan))', borderRadius: '4px 4px 0 0', position: 'relative', transition: 'height 0.5s ease' }} title={`${post.title}: ${post.views} views`}>
                      <span style={{ position: 'absolute', top: '-25px', left: '50%', transform: 'translateX(-50%)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{post.views || 0}</span>
                   </div>
                   <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '60px', textAlign: 'center' }}>P{idx+1}</span>
                </div>
              );
            }) : (
               <div style={{ width: '100%', textAlign: 'center', alignSelf: 'center', color: 'var(--text-muted)' }}>Not enough data for graph</div>
            )}
          </div>
        </div>
      )}
      
      {isEditingProfile && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => setIsEditingProfile(false)}>
           <div className="glass-panel" style={{ width: '90%', maxWidth: '500px', padding: '2rem' }} onClick={(e) => e.stopPropagation()}>
             <h2 style={{ marginBottom: '1.5rem' }}>Edit Profile</h2>
             <form onSubmit={handleEditSubmit}>
               <div className="form-group" style={{ marginBottom: '1rem' }}>
                 <label className="label">Username</label>
                 <input type="text" className="input" value={editForm.username} onChange={e => setEditForm({...editForm, username: e.target.value})} style={{ width: '100%' }} />
               </div>
               <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                 <label className="label">Bio</label>
                 <textarea className="input" value={editForm.bio} onChange={e => setEditForm({...editForm, bio: e.target.value})} style={{ width: '100%', minHeight: '100px', resize: 'vertical' }} />
               </div>
               <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                 <button type="button" className="btn btn-outline" onClick={() => setIsEditingProfile(false)}>Cancel</button>
                 <button type="submit" className="btn btn-primary">Save Changes</button>
               </div>
             </form>
           </div>
        </div>
      )}
      
      {isViewingNetwork && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }} onClick={() => setIsViewingNetwork(null)}>
           <div className="glass-panel" style={{ width: '90%', maxWidth: '500px', padding: '2rem', maxHeight: '80vh', overflowY: 'auto' }} onClick={(e) => e.stopPropagation()}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
               <h2 style={{ textTransform: 'capitalize', margin: 0 }}>{isViewingNetwork}</h2>
               <button onClick={() => setIsViewingNetwork(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '1.5rem', cursor: 'pointer' }}>×</button>
             </div>
             <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {(networkUsers[isViewingNetwork] || []).map(networkUser => (
                  <div key={networkUser._id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '12px' }}>
                    {networkUser.avatar ? <img src={networkUser.avatar} style={{ width: '45px', height: '45px', borderRadius: '50%', objectFit: 'cover' }} alt={networkUser.username} /> : <User size={45} color="var(--text-secondary)" />}
                    <div style={{ flex: 1 }}>
                      <h4 style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                        {networkUser.username} 
                        {networkUser.followers?.length > 2 && <span style={{ color: '#1DA1F2', fontSize: '1rem' }} title="Verified User">✔️</span>}
                      </h4>
                      {networkUser.bio && <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{networkUser.bio.length > 50 ? `${networkUser.bio.substring(0, 50)}...` : networkUser.bio}</p>}
                    </div>
                  </div>
                ))}
                {(networkUsers[isViewingNetwork] || []).length === 0 && <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '2rem' }}>No {isViewingNetwork} found.</p>}
             </div>
           </div>
        </div>
      )}
    </div>
  );
};

export default Profile;
