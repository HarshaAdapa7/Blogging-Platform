import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, FileText, User as UserIcon, Home, Edit, X } from 'lucide-react';
import api from '../utils/api';

const CommandPalette = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef(null);
  const navigate = useNavigate();

  // Keyboard listeners for Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Toggle palette on Ctrl+K or Cmd+K
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
      
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Effect when opened/closed
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setResults(getQuickActions());
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Effect to fetch dynamic results based on search prompt
  useEffect(() => {
    if (!isOpen) return;
    
    const fetchResults = async () => {
      let mixedResults = [];
      if (query.trim()) {
        try {
           const { data } = await api.get(`/posts?keyword=${query}`);
           const mappedPosts = data.slice(0, 5).map(p => ({
              id: p._id,
              type: 'post',
              title: p.title,
              subtext: `by ${p.author.username}`,
              icon: <FileText size={18} color="var(--accent-cyan)" />,
              action: () => navigate(`/post/${p.slug || p._id}`)
           }));
           mixedResults = [...mappedPosts];
        } catch (e) {
           console.error(e);
        }
      }
      
      // Merge with quick actions mapping the query minimally 
      const actions = getQuickActions().filter(a => a.title.toLowerCase().includes(query.toLowerCase()));
      setResults([...actions, ...mixedResults].slice(0, 7));
      setSelectedIndex(0);
    };

    const delayDebounceFn = setTimeout(() => fetchResults(), 200);
    return () => clearTimeout(delayDebounceFn);
  }, [query, isOpen]);

  const getQuickActions = () => [
    { id: 'home', type: 'action', title: 'Go to Home', icon: <Home size={18} />, action: () => navigate('/') },
    { id: 'profile', type: 'action', title: 'View Profile', icon: <UserIcon size={18} />, action: () => navigate('/profile') },
    { id: 'create', type: 'action', title: 'Write a Story', icon: <Edit size={18} />, action: () => navigate('/create-post') }
  ];

  const handleExecute = (index = selectedIndex) => {
    if (results[index]) {
      results[index].action();
      setIsOpen(false);
    }
  };

  const handleKeyDownMenu = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      handleExecute();
    }
  };

  if (!isOpen) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: '15vh' }}>
      {/* Backdrop */}
      <div 
        style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(10px)', WebkitBackdropFilter: 'blur(10px)' }} 
        onClick={() => setIsOpen(false)}
      />
      
      <div 
        className="glass-panel"
        style={{ position: 'relative', width: '90%', maxWidth: '600px', background: 'rgba(10, 10, 15, 0.85)', overflow: 'hidden', border: '1px solid rgba(0, 240, 255, 0.3)', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.8), 0 0 40px rgba(0, 240, 255, 0.1)' }}
        onKeyDown={handleKeyDownMenu}
      >
        {/* Glow Header */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '1px', background: 'linear-gradient(90deg, transparent, var(--accent-cyan), transparent)' }} />
        
        {/* Search Input Area */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '1rem 1.5rem', borderBottom: '1px solid var(--border-subtle)', background: 'rgba(255,255,255,0.02)' }}>
          <Search size={22} color="var(--accent-cyan)" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search posts or execute a command..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            style={{ flex: 1, background: 'transparent', border: 'none', color: 'var(--text-primary)', fontSize: '1.2rem', padding: '0 1rem', outline: 'none', fontFamily: 'var(--font-reading)' }}
          />
          <button onClick={() => setIsOpen(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '4px' }}>
             <X size={20} />
          </button>
        </div>

        {/* Results List */}
        <div style={{ padding: '0.5rem', maxHeight: '350px', overflowY: 'auto' }}>
          {results.length > 0 ? (
            results.map((item, idx) => (
              <div 
                key={item.id}
                onClick={() => handleExecute(idx)}
                onMouseEnter={() => setSelectedIndex(idx)}
                style={{
                  display: 'flex', alignItems: 'center', gap: '12px', padding: '0.8rem 1rem', borderRadius: '8px', cursor: 'pointer', transition: 'background 0.1s',
                  background: selectedIndex === idx ? 'rgba(0, 240, 255, 0.1)' : 'transparent',
                  borderLeft: selectedIndex === idx ? '3px solid var(--accent-cyan)' : '3px solid transparent'
                }}
              >
                <div style={{ color: selectedIndex === idx ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                  {item.icon}
                </div>
                <div>
                   <div style={{ fontSize: '1rem', fontWeight: selectedIndex === idx ? '600' : '500', color: selectedIndex === idx ? 'var(--text-primary)' : 'var(--text-secondary)' }}>
                      {item.title}
                   </div>
                   {item.subtext && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.subtext}</div>}
                </div>
                
                {/* Visual enter cue */}
                {selectedIndex === idx && (
                   <div style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--accent-cyan)', background: 'rgba(0,240,255,0.1)', padding: '2px 6px', borderRadius: '4px' }}>↵ Enter</div>
                )}
              </div>
            ))
          ) : (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>No results found.</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
