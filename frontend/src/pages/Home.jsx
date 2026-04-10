import { useEffect, useState, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import api from '../utils/api';
import { Heart, Clock, Tag, Search, TrendingUp, Users } from 'lucide-react';
import { Helmet } from 'react-helmet-async';

const Home = () => {
  const { user, refreshUser } = useContext(AuthContext);
  const navigate = useNavigate();
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [activeTab, setActiveTab] = useState('for_you'); // 'for_you', 'following', or 'recommended'
  const [searchedUsers, setSearchedUsers] = useState([]);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [isFetchingMore, setIsFetchingMore] = useState(false);
  const observerTarget = useRef(null);

  useEffect(() => {
    if (user) refreshUser();
    const fetchSuggestions = async () => {
      try {
        const { data } = await api.get('/auth/suggested-users');
        setSuggestedUsers(data);
      } catch (err) { console.error(err); }
    };
    fetchSuggestions();
  }, []);

  useEffect(() => {
    setPage(1);
    setPosts([]);
    setHasMore(true);
  }, [keyword, activeTab, user?.following]);

  useEffect(() => {
    const fetchPostsAndUsers = async () => {
      if (!hasMore && page !== 1) return;
      if (page > 1) setIsFetchingMore(true);
      
      try {
        let sortParam = '';
        if (activeTab === 'for_you') sortParam = '&sort=trending';
        if (activeTab === 'recommended') sortParam = '&sort=recommended';
        
        const limit = 6;
        const [{ data: postsData }, { data: usersData }] = await Promise.all([
          api.get(`/posts?keyword=${keyword}${sortParam}&page=${page}&limit=${limit}`),
          keyword.trim() && page === 1 ? api.get(`/auth/search-users?keyword=${keyword}`) : { data: [] }
        ]);

        let filteredData = postsData;
        if (activeTab === 'following' && user) {
          filteredData = postsData.filter(post => user.following && user.following.includes(post.author._id));
        }
        
        if (filteredData.length < limit) {
           setHasMore(false);
        }
        
        if (page === 1) {
           setPosts(filteredData);
           if (keyword.trim()) setSearchedUsers(usersData);
        } else {
           const newPosts = filteredData.filter(newP => !posts.find(oldP => oldP._id === newP._id));
           setPosts(prev => [...prev, ...newPosts]);
        }
        
        setLoading(false);
        setIsFetchingMore(false);
      } catch (error) {
        console.error('Error fetching data', error);
        setLoading(false);
        setIsFetchingMore(false);
      }
    };
    
    const delayDebounceFn = setTimeout(() => {
      fetchPostsAndUsers();
    }, 300);

    return () => clearTimeout(delayDebounceFn);
  }, [keyword, activeTab, user?.following, page]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && hasMore && !loading && !isFetchingMore) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 1.0 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) observer.unobserve(observerTarget.current);
    };
  }, [hasMore, loading, isFetchingMore]); // dependency on user.following to refetch if network changes

  if (loading && !posts.length) return <div className="text-center mt-4">Loading amazing content...</div>;

  return (
    <div>
      <Helmet>
        <title>TechBlog | Discover New Stories</title>
        <meta name="description" content="A platform for developers and enthusiasts to write and read insightful articles." />
      </Helmet>
      
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="title" style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>
            {user ? `Welcome back, ${user.username} 👋` : 'Latest Articles'}
          </h1>
          <p className="subtitle" style={{ margin: 0 }}>Discover new stories, ideas, and expertise.</p>
        </div>
      </div>

      <div className="search-bar" style={{ marginBottom: '2rem', display: 'flex', alignItems: 'center', background: 'var(--glass-bg)', padding: '0.8rem 1.2rem', borderRadius: '12px', border: '1px solid var(--border-color)', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}>
        <Search size={22} color="var(--text-muted)" style={{ marginRight: '1rem' }} />
        <input 
          type="text" 
          placeholder="Search articles by title, content, or tags..." 
          style={{ border: 'none', outline: 'none', background: 'transparent', color: 'var(--text-primary)', width: '100%', fontSize: '1.05rem' }}
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
      </div>

      {/* Suggested or Searched Users Horizontal List */}
      {(keyword.trim() ? searchedUsers.length > 0 : suggestedUsers.length > 0) && (
        <div style={{ marginBottom: '2rem' }}>
          <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', color: 'var(--text-secondary)' }}>
            {keyword.trim() ? 'Profiles' : 'Suggested Authors'}
          </h3>
          <div style={{ display: 'flex', gap: '1rem', overflowX: 'auto', paddingBottom: '0.5rem', scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
            {(keyword.trim() ? searchedUsers : suggestedUsers).map(u => (
               <div key={u._id} className="glass-panel ig-story-card hover-glow" style={{ minWidth: '120px', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '1rem', textAlign: 'center', cursor: 'pointer', transition: 'transform 0.2s', borderRadius: '12px' }} onClick={() => navigate(`/user/${u._id}`)}>
                 {u.avatar ? (
                    <img src={u.avatar} alt={u.username} style={{ width: '60px', height: '60px', borderRadius: '50%', objectFit: 'cover', marginBottom: '0.5rem', border: '2px solid var(--accent-cyan)' }} />
                 ) : (
                    <div style={{ width: '60px', height: '60px', borderRadius: '50%', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '0.5rem', border: '2px solid var(--accent-cyan)' }}>
                      <span style={{ fontSize: '1.5rem', color: 'var(--text-primary)', fontWeight: 'bold' }}>{u.username.charAt(0).toUpperCase()}</span>
                    </div>
                 )}
                 <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', width: '100px' }}>{u.username}</strong>
                 <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px' }}>{u.followersCount !== undefined ? u.followersCount : (u.followers?.length || 0)} followers</span>
               </div>
            ))}
          </div>
        </div>
      )}

      {/* Feed Tabs */}
      <div style={{ display: 'flex', gap: '1rem', borderBottom: '1px solid var(--border-color)', marginBottom: '2rem' }}>
        <button 
          onClick={() => setActiveTab('for_you')}
          style={{ background: 'none', border: 'none', color: activeTab === 'for_you' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'for_you' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'for_you' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <TrendingUp size={18} /> For You
        </button>
        {user && (
          <button 
            onClick={() => setActiveTab('following')}
            style={{ background: 'none', border: 'none', color: activeTab === 'following' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'following' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'following' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          >
            <Users size={18} /> Following
          </button>
        )}
        <button 
          onClick={() => setActiveTab('recommended')}
          style={{ background: 'none', border: 'none', color: activeTab === 'recommended' ? 'var(--text-primary)' : 'var(--text-muted)', borderBottom: activeTab === 'recommended' ? '2px solid var(--accent-primary)' : '2px solid transparent', padding: '0.5rem 1rem', fontSize: '1.1rem', fontWeight: activeTab === 'recommended' ? '600' : '500', cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <span style={{ fontSize: '18px' }}>🤖</span> Recommended
        </button>
      </div>

      <div className="home-masonry-grid">
        {posts.map((post) => (
          <div key={post._id} className="glass-panel post-card" style={{ breakInside: 'avoid', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', position: 'relative', border: post.visibility === 'close_friends' ? '2px solid rgba(0, 255, 100, 0.4)' : undefined }}>
            {post.visibility === 'close_friends' && (
              <span style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(0, 255, 100, 0.2)', color: '#00ff64', padding: '4px 8px', borderRadius: '12px', fontSize: '0.7rem', fontWeight: 'bold', zIndex: 10 }}>
                 🟢 Close Friends
              </span>
            )}
            {post.coverImage && (
              <div style={{ width: '100%', height: '200px', marginBottom: '1.5rem', borderRadius: '12px', overflow: 'hidden' }}>
                 <img src={post.coverImage} alt={post.title} style={{ width: '100%', height: '100%', objectFit: 'cover', transition: 'transform 0.3s ease' }} className="post-card-img" />
              </div>
            )}
            <h3 style={{ fontSize: '1.4rem', lineHeight: '1.3', marginBottom: '0.5rem' }}><Link to={`/post/${post.slug || post._id}`}>{post.title}</Link></h3>
            <div className="post-meta">
              <span className="flex items-center gap-2"><Clock size={14} /> {post.readingTime} min read</span>
              <span className="flex items-center gap-2"><Heart size={14} /> {post.likes.length}</span>
              {post.author && <span>By {post.author.username}</span>}
            </div>
            
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', flexGrow: 1 }}>
              {post.content.replace(/<[^>]+>/g, '').substring(0, 150)}...
            </p>

            {post.tags && post.tags.length > 0 && (
              <div className="flex gap-2 mb-4" style={{ flexWrap: 'wrap' }}>
                {post.tags.map((tag, i) => (
                  <span key={i} className="tag"><Tag size={12} style={{marginRight: '4px', display:'inline'}}/>{tag}</span>
                ))}
              </div>
            )}
            
            <div className="post-actions">
              <Link to={`/post/${post.slug || post._id}`} className="action-btn" style={{ color: 'var(--accent-primary)', fontWeight: '500' }}>
                Read Article →
              </Link>
            </div>
          </div>
        ))}
      </div>
      
      {posts.length > 0 && (
        <div ref={observerTarget} style={{ height: '40px', width: '100%', display: 'flex', justifyContent: 'center', marginTop: '1rem', color: 'var(--accent-cyan)' }}>
          {isFetchingMore ? <div className="pulse-dot" style={{width: '12px', height: '12px', background: 'var(--accent-cyan)', borderRadius: '50%'}}></div> : !hasMore ? <span style={{color: 'var(--text-muted)'}}>You've reached the end!</span> : null}
        </div>
      )}
      
      {posts.length === 0 && !loading && (
        <div className="text-center" style={{ padding: '4rem', background: 'rgba(30, 41, 59, 0.4)', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>
            {activeTab === 'following' 
               ? "You aren't following anyone yet, or they haven't posted. Switch to 'For You' to discover new creators!"
               : "No posts found matching your search."}
          </p>
        </div>
      )}
      <style>{`
        .pulse-dot { animation: pulseDot 1s infinite alternate; }
        @keyframes pulseDot { 0% { transform: scale(0.8); opacity: 0.5; } 100% { transform: scale(1.2); opacity: 1; } }
      `}</style>
    </div>
  );
};

export default Home;
