import { useEffect, useState, useContext } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { SocketContext } from '../context/SocketContext';
import { Heart, Clock, User, Tag, Send, Edit, Trash2, Bookmark, UserPlus, ThumbsUp, ThumbsDown, MessageSquare, Flag, Share2, ChevronLeft, ChevronRight, Play, Pause, Square, List, Copy } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import api from '../utils/api';
import { Helmet } from 'react-helmet-async';

const PostDetails = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const socket = useContext(SocketContext);
  const navigate = useNavigate();
  
  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [authorProfile, setAuthorProfile] = useState(null);
  const [currentImageIdx, setCurrentImageIdx] = useState(0);
  const [animateHeart, setAnimateHeart] = useState(false);
  const [viewerCount, setViewerCount] = useState(1);
  const [floatingClaps, setFloatingClaps] = useState([]);

  // Advanced Reading Features
  const [scrollProgress, setScrollProgress] = useState(0);
  const [headings, setHeadings] = useState([]);
  const [parsedContent, setParsedContent] = useState('');
  
  // TTS State
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // Highlighting State
  const [selectionBox, setSelectionBox] = useState(null);
  const [selectedText, setSelectedText] = useState('');

  // Handle document click to dismiss highlight menu
  useEffect(() => {
    const handleDocumentClick = () => {
      const selection = window.getSelection();
      if (!selection || selection.toString().trim() === '') {
        setSelectionBox(null);
      }
    };
    document.addEventListener('mousedown', handleDocumentClick);
    return () => document.removeEventListener('mousedown', handleDocumentClick);
  }, []);

  useEffect(() => {
    const fetchPostAndComments = async () => {
      try {
        const [postRes, commentsRes] = await Promise.all([
          api.get(`/posts/${id}`),
          api.get(`/comments/${id}`)
        ]);
        setPost(postRes.data);
        setComments(commentsRes.data);
        
        // Also fetch author profile if we want to know follower count accurately, but we can rely on user context
      } catch (err) {
        console.error('Error fetching data', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPostAndComments();
    
    return () => {
      window.speechSynthesis.cancel();
    }
  }, [id]);

  useEffect(() => {
    if (post && !parsedContent) {
      const parser = new DOMParser();
      const doc = parser.parseFromString(post.content, 'text/html');
      const tags = Array.from(doc.querySelectorAll('h1, h2, h3'));
      
      tags.forEach((t, i) => t.id = `heading-${i}`);
      setParsedContent(doc.body.innerHTML);
      
      setHeadings(tags.map((t, i) => ({ id: `heading-${i}`, text: t.textContent, level: t.tagName })));
    }
  }, [post, parsedContent]);

  useEffect(() => {
    if (socket && post) {
      socket.emit('join_post', post._id);
      
      const handleNewComment = (newComment) => {
        setComments((prev) => {
          if (prev.some(c => c._id === newComment._id)) return prev;
          return [...prev, newComment];
        });
      };
      
      const handleViewerCount = (count) => setViewerCount(count);
      
      const handleReceiveClap = () => {
        const id = Date.now() + Math.random();
        setFloatingClaps(prev => [...prev, id]);
        setTimeout(() => setFloatingClaps(prev => prev.filter(c => c !== id)), 2000);
        setPost(prev => ({ ...prev, claps: (prev.claps || 0) + 1 }));
      };
      
      socket.on('new_comment', handleNewComment);
      socket.on('viewer_count_update', handleViewerCount);
      socket.on('receive_clap', handleReceiveClap);
      
      return () => {
        socket.off('new_comment', handleNewComment);
        socket.off('viewer_count_update', handleViewerCount);
        socket.off('receive_clap', handleReceiveClap);
        socket.emit('leave_post', post._id);
      };
    }
  }, [socket, post?._id]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollArea = document.querySelector('.post-scroll-area');
      if (scrollArea) {
        const totalHeight = scrollArea.scrollHeight - scrollArea.clientHeight;
        const progress = totalHeight > 0 ? (scrollArea.scrollTop / totalHeight) * 100 : 0;
        setScrollProgress(progress);
      }
    };
    
    const scrollArea = document.querySelector('.post-scroll-area');
    if (scrollArea) scrollArea.addEventListener('scroll', handleScroll);
    return () => {
      if (scrollArea) scrollArea.removeEventListener('scroll', handleScroll);
    };
  }, [parsedContent]);

  const handleTTS = () => {
    if ('speechSynthesis' in window) {
      if (isPlaying && !isPaused) {
        window.speechSynthesis.pause();
        setIsPaused(true);
      } else if (isPlaying && isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        const text = post.title + ". " + post.content.replace(/<[^>]+>/g, '');
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.onend = () => {
          setIsPlaying(false);
          setIsPaused(false);
        };
        window.speechSynthesis.speak(utterance);
        setIsPlaying(true);
        setIsPaused(false);
      }
    } else {
      alert("Text-to-speech not supported in this browser.");
    }
  };

  const stopTTS = () => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
  };


  const handleLike = async () => {
    if (!user) return alert("You need to log in to like a post.");
    try {
      const { data } = await api.put(`/posts/${post._id}/like`);
      setPost({ ...post, likes: data.likes });
    } catch (err) {
      console.error(err);
    }
  };

  const [clapAnimate, setClapAnimate] = useState(false);
  
  const handleClap = async () => {
    if (!user) return alert("You need to log in to clap.");
    setClapAnimate(true);
    setTimeout(() => setClapAnimate(false), 500);

    // Optimistic UI + trigger real-time
    socket.emit('send_clap', post._id);
    const id = Date.now() + Math.random();
    setFloatingClaps(prev => [...prev, id]);
    setTimeout(() => setFloatingClaps(prev => prev.filter(c => c !== id)), 2000);
    setPost(prev => ({ ...prev, claps: (prev.claps || 0) + 1 }));

    try {
      await api.put(`/posts/${post._id}/clap`);
    } catch (err) {
      console.error(err);
    }
  };

  const handleBookmark = async () => {
    if (!user) return alert("You need to log in to bookmark.");
    try {
      const { data } = await api.put(`/auth/bookmark/${post._id}`);
      // update context locally for immediate feedback if possible, but simpler is state
      alert(data.bookmarks.includes(post._id) ? "Bookmarked!" : "Removed from bookmarks");
    } catch (err) {
      console.error(err);
    }
  };

  const handleFollow = async () => {
    if (!user) return alert("You need to log in to follow.");
    try {
      const { data } = await api.put(`/auth/follow/${post.author._id}`);
      alert("Follow status updated! (Refresh to see changes globally)");
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleCloseFriend = async () => {
    if (!user) return alert("You need to log in.");
    try {
      const { data } = await api.put(`/auth/close-friend/${post.author._id}`);
      alert("Close friends list updated! (Refresh to see changes globally)");
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this post?")) {
      try {
        await api.delete(`/posts/${post._id}`);
        navigate('/');
      } catch (err) {
        console.error(err);
        alert('Failed to delete post');
      }
    }
  };

  const submitComment = async (e, parentId = null) => {
    e.preventDefault();
    if (!newComment.trim() || !user) return;
    try {
      const { data } = await api.post(`/comments/${post._id}`, { content: newComment, parentComment: parentId });
      setComments([...comments, data]);
      setNewComment('');
    } catch (err) {
      console.error(err);
    }
  };

  const handleCommentAction = async (commentId, action) => {
    if (!user) return alert(`You need to log in to ${action} a comment.`);
    try {
      const { data } = await api.put(`/comments/action/${commentId}/${action}`);
      setComments(comments.map(c => c._id === commentId ? { ...c, likes: data.likes, dislikes: data.dislikes } : c));
    } catch (err) {
      console.error(err);
    }
  };

  const handleReport = async (targetId, targetType) => {
    if (!user) return alert("You need to log in to report.");
    const reason = window.prompt(`Why are you reporting this ${targetType}?`);
    if (!reason || !reason.trim()) return;
    try {
      await api.post('/reports', { targetId, targetType, reason });
      alert("Report submitted successfully.");
    } catch (err) {
      alert("Failed to submit report.");
    }
  };

  if (loading) return <div className="text-center mt-4">Loading post...</div>;
  if (!post) return <div className="text-center mt-4">Post not found.</div>;

  const hasLiked = user && post.likes.includes(user._id);

  // Build nested comments tree
  const commentTree = [];
  const commentMap = {};
  comments.forEach(c => {
    commentMap[c._id] = { ...c, replies: [] };
  });
  comments.forEach(c => {
    if (c.parentComment) {
      if (commentMap[c.parentComment]) {
        commentMap[c.parentComment].replies.push(commentMap[c._id]);
      }
    } else {
      commentTree.push(commentMap[c._id]);
    }
  });

  const CommentItem = ({ comment, depth = 0 }) => {
    const [replying, setReplying] = useState(false);
    const [replyText, setReplyText] = useState('');
    
    const isLiked = user && comment.likes?.includes(user._id);
    const isDisliked = user && comment.dislikes?.includes(user._id);

    const handleReplySubmit = async (e) => {
      e.preventDefault();
      if (!replyText.trim()) return;
      try {
        const { data } = await api.post(`/comments/${post._id}`, { content: replyText, parentComment: comment._id });
        setComments([...comments, data]);
        setReplyText('');
        setReplying(false);
      } catch (err) {
        console.error(err);
      }
    };

    return (
      <div className="glass-panel" style={{ padding: '1.5rem', background: 'rgba(30, 41, 59, 0.4)', marginLeft: `${depth * 2}rem`, marginTop: '1rem' }}>
        <div className="flex items-center justify-between mb-4">
          <span className="flex items-center gap-2 font-medium">
            <User size={16} /> {comment.author.username}
          </span>
          <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
            {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
          </span>
        </div>
        <p style={{ color: 'var(--text-primary)' }}>{comment.content}</p>
        
        <div className="flex items-center gap-4 mt-4" style={{ color: 'var(--text-secondary)' }}>
          <button className="flex items-center gap-1 hover-text-primary" style={{ color: isLiked ? 'var(--accent-primary)' : 'inherit' }} onClick={() => handleCommentAction(comment._id, 'like')}>
            <ThumbsUp size={14} fill={isLiked ? 'currentColor' : 'none'} /> {comment.likes?.length || 0}
          </button>
          <button className="flex items-center gap-1 hover-text-error" style={{ color: isDisliked ? 'var(--error)' : 'inherit' }} onClick={() => handleCommentAction(comment._id, 'dislike')}>
            <ThumbsDown size={14} fill={isDisliked ? 'currentColor' : 'none'} /> {comment.dislikes?.length || 0}
          </button>
          <button className="flex items-center gap-1 hover-text-primary" onClick={() => setReplying(!replying)}>
            <MessageSquare size={14} /> Reply
          </button>
          {user && user._id !== comment.author._id && (
            <button className="flex items-center gap-1 hover-text-error" onClick={() => handleReport(comment._id, 'Comment')}>
              <Flag size={14} /> Report
            </button>
          )}
        </div>
        
        {replying && (
          <form onSubmit={handleReplySubmit} className="mt-4 flex gap-2">
            <input type="text" className="input" style={{ flexGrow: 1 }} placeholder="Write a reply..." value={replyText} onChange={(e) => setReplyText(e.target.value)} />
            <button type="submit" className="btn btn-primary" style={{ padding: '0.5rem 1rem' }}>Reply</button>
          </form>
        )}
        
        {comment.replies && comment.replies.map(reply => (
          <CommentItem key={reply._id} comment={reply} depth={depth + 1} />
        ))}
      </div>
    );
  };

  const images = post?.images?.length > 0 ? post.images : (post?.coverImage ? [post.coverImage] : []);
  
  const handleDoubleTap = () => {
    setAnimateHeart(true);
    setTimeout(() => setAnimateHeart(false), 1200);
    if (!hasLiked) {
      handleLike();
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    alert('Link copied to clipboard!');
  };

  const handleMouseUpText = () => {
    const selection = window.getSelection();
    const text = selection.toString().trim();
    if (selection && text.length > 5) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setSelectedText(text);
      setSelectionBox({
        top: rect.top - 50,
        left: rect.left + rect.width / 2,
      });
    } else {
      setSelectionBox(null);
    }
  };

  const nextImage = () => {
    if (images.length > 0 && currentImageIdx < images.length - 1) {
      setCurrentImageIdx(prev => prev + 1);
    }
  };

  const prevImage = () => {
    if (currentImageIdx > 0) {
      setCurrentImageIdx(prev => prev - 1);
    }
  };

  return (
    <div style={{ padding: '2rem 1rem', paddingBottom: '4rem' }}>
      <Helmet>
        <title>{post.title} | TechBlog</title>
        <meta name="description" content={post.content.replace(/<[^>]+>/g, '').substring(0, 150)} />
        <meta property="og:title" content={post.title} />
        <meta property="og:description" content={post.content.replace(/<[^>]+>/g, '').substring(0, 150)} />
        <meta property="og:image" content={images.length > 0 ? images[0] : 'https://i.imgur.com/your-fallback-brand-image.png'} />
        <meta property="og:type" content="article" />
        <meta property="article:author" content={post.author.username} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={post.title} />
        <meta name="twitter:description" content={post.content.replace(/<[^>]+>/g, '').substring(0, 150)} />
        <meta name="twitter:image" content={images.length > 0 ? images[0] : 'https://i.imgur.com/your-fallback-brand-image.png'} />
      </Helmet>

      {/* Reading Progress Bar */}
      <div style={{ position: 'fixed', top: 0, left: 0, height: '4px', background: 'var(--accent-cyan)', width: `${scrollProgress}%`, zIndex: 9999, transition: 'width 0.1s ease', boxShadow: '0 0 10px var(--accent-cyan)' }} />

      <div className="post-split-layout">
        <div className="post-split-media" onDoubleClick={handleDoubleTap}>
          {animateHeart && <Heart className="floating-heart animate" size={80} fill="var(--error)" color="var(--error)" />}
          
          {images.length > 0 ? (
            <>
              {images.length > 1 && currentImageIdx > 0 && (
                <button className="carousel-btn left" onClick={(e) => { e.stopPropagation(); prevImage(); }}>
                  <ChevronLeft size={24} />
                </button>
              )}
              <img src={images[currentImageIdx]} alt={`${post.title} - ${currentImageIdx + 1}`} />
              {images.length > 1 && currentImageIdx < images.length - 1 && (
                <button className="carousel-btn right" onClick={(e) => { e.stopPropagation(); nextImage(); }}>
                  <ChevronRight size={24} />
                </button>
              )}
              {images.length > 1 && (
                <div className="carousel-dots">
                  {images.map((_, idx) => (
                     <div key={idx} className={`carousel-dot ${idx === currentImageIdx ? 'active' : ''}`} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div style={{ padding: '4rem', color: 'var(--text-muted)' }}>No media available.</div>
          )}
        </div>

        <div className="post-split-content glass-panel" style={{ padding: '0', display: 'flex', flexDirection: 'column' }}>
          <header style={{ padding: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-2 font-medium">
                <User size={20} /> <span style={{ fontSize: '1.1rem' }}>{post.author.username}</span>
                {user && user._id !== post.author._id && (
                  <>
                    <button onClick={handleFollow} className="btn btn-outline" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', marginLeft: '0.5rem' }}>
                      <UserPlus size={14} style={{display:'inline', marginRight: '4px'}}/> Follow
                    </button>
                    <button onClick={handleToggleCloseFriend} className="btn btn-outline" style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', marginLeft: '0.5rem', borderColor: user.closeFriends?.includes(post.author._id) ? 'rgba(0,255,100,0.5)' : 'var(--border-strong)', color: user.closeFriends?.includes(post.author._id) ? '#00ff64' : 'var(--text-secondary)' }}>
                      <span style={{display:'inline', marginRight: '4px', fontSize: '12px'}}>★</span> {user.closeFriends?.includes(post.author._id) ? 'Close Friend' : 'Add Close Friend'}
                    </button>
                  </>
                )}
              </span>
              {user && user._id !== post.author._id && (
                <button onClick={() => handleReport(post._id, 'Post')} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  <Flag size={18} />
                </button>
              )}
            </div>
            
            <h1 style={{ fontSize: '1.5rem', marginBottom: '0.5rem', lineHeight: '1.3' }}>{post.title}</h1>
            
            {viewerCount > 0 && (
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(255, 0, 85, 0.1)', padding: '0.4rem 0.8rem', borderRadius: '20px', fontSize: '0.85rem', color: 'var(--error)', width: 'fit-content', marginTop: '0.5rem', marginBottom: '0.5rem', border: '1px solid rgba(255, 0, 85, 0.2)' }}>
                  <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: 'var(--error)', boxShadow: '0 0 8px var(--error)' }} className="pulse-dot" />
                  🔥 {viewerCount} {viewerCount === 1 ? 'person is' : 'people are'} reading this right now
               </div>
            )}

            <div className="post-meta flex flex-wrap gap-3 items-center mt-2" style={{ margin: 0, fontSize: '0.875rem' }}>
              <span>{formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}</span>
              <span>•</span>
              <span className="flex items-center gap-1"><Clock size={14} /> {post.readingTime} min read</span>
              <span>•</span>
              <span>{post.views} views</span>
            </div>
            {post.tags?.length > 0 && (
              <div className="flex gap-2 flex-wrap mt-3">
                {post.tags.map(tag => <span key={tag} className="tag">{tag}</span>)}
              </div>
            )}

            {/* Premium TTS Player Controls */}
            <div style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', background: 'rgba(0, 240, 255, 0.05)', padding: '0.75rem 1rem', borderRadius: '12px', border: '1px solid rgba(0, 240, 255, 0.1)' }}>
              <span style={{ fontSize: '0.9rem', color: 'var(--accent-cyan)', fontWeight: '600' }}>Listen to Article</span>
              <button className="action-btn" onClick={handleTTS} style={{ color: isPlaying && !isPaused ? 'var(--accent-cyan)' : 'var(--text-primary)' }}>
                {isPlaying && !isPaused ? <Pause size={18} /> : <Play size={18} />}
              </button>
              {isPlaying && (
                <button className="action-btn" onClick={stopTTS} style={{ color: 'var(--error)' }}>
                  <Square size={18} fill="currentColor" />
                </button>
              )}
            </div>

            {/* Table of Contents */}
            {headings.length > 0 && (
              <div style={{ marginTop: '1.5rem', padding: '1rem', background: 'rgba(255,255,255,0.02)', borderRadius: '12px', border: '1px solid var(--border-subtle)' }}>
                <h4 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0 0 0.5rem 0', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
                  <List size={16} /> Table of Contents
                </h4>
                <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '150px', overflowY: 'auto' }}>
                  {headings.map(h => (
                    <li key={h.id} style={{ marginLeft: h.level === 'H3' ? '1rem' : '0' }}>
                      <a href={`#${h.id}`} style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textDecoration: 'none', transition: 'color 0.2s' }} 
                         onMouseOver={(e) => e.target.style.color = 'var(--text-primary)'}
                         onMouseOut={(e) => e.target.style.color = 'var(--text-muted)'}
                         onClick={(e) => {
                           e.preventDefault();
                           const target = document.getElementById(h.id);
                           const scrollArea = document.querySelector('.post-scroll-area');
                           if (target && scrollArea) {
                             scrollArea.scrollTo({ top: target.offsetTop - 20, behavior: 'smooth' });
                           }
                         }}>
                        {h.text}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </header>

          <div className="post-scroll-area">
            {/* Highlight Tooltip Popup */}
            {selectionBox && (
              <div 
                 style={{
                   position: 'fixed',
                   top: selectionBox.top,
                   left: selectionBox.left,
                   transform: 'translateX(-50%)',
                   background: 'rgba(0,0,0,0.85)',
                   backdropFilter: 'blur(8px)',
                   border: '1px solid var(--border-subtle)',
                   padding: '6px 12px',
                   borderRadius: '8px',
                   display: 'flex',
                   gap: '12px',
                   alignItems: 'center',
                   zIndex: 10000,
                   boxShadow: '0 10px 20px rgba(0,0,0,0.5), 0 0 15px rgba(0,240,255,0.2)'
                 }}
              >
                <button 
                  onClick={() => {
                     const tweet = encodeURIComponent(`"${selectedText.substring(0, 150)}..."\n\nRead more at ${window.location.href}`);
                     window.open(`https://twitter.com/intent/tweet?text=${tweet}`, '_blank');
                     setSelectionBox(null);
                  }}
                  style={{ background: 'none', border: 'none', color: '#1DA1F2', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                ><Share2 size={14} /> Tweet</button>
                <div style={{ width: '1px', height: '14px', background: 'var(--border-subtle)' }} />
                <button 
                  onClick={() => {
                     navigator.clipboard.writeText(selectedText);
                     alert('Quote copied to clipboard!');
                     setSelectionBox(null);
                  }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600 }}
                ><Copy size={14} /> Copy</button>
              </div>
            )}

            <div style={{ padding: '1.5rem' }} onMouseUp={handleMouseUpText}>
              <div 
                className="post-content" 
                dangerouslySetInnerHTML={{ __html: parsedContent || post.content }} 
                style={{ fontSize: '1.05rem', lineHeight: '1.8' }}
              />
            </div>
            
            <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)' }}>
              <h3 style={{ fontSize: '1.25rem', marginBottom: '1rem' }}>Comments ({comments.length})</h3>
              <div className="comments-list" style={{ display: 'flex', flexDirection: 'column' }}>
                 {commentTree.map((comment) => (
                  <CommentItem key={comment._id} comment={comment} depth={0} />
                 ))}
              </div>
            </div>
          </div>

          <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border-color)', background: 'rgba(30, 41, 59, 0.5)' }}>
            <div className="ig-action-bar" style={{ marginTop: 0, paddingBottom: '1rem', borderTop: 'none' }}>
              <div className="ig-actions-left">
                <button className={`ig-icon-btn ${hasLiked ? 'liked' : ''}`} onClick={handleLike}>
                   <Heart fill={hasLiked ? 'currentColor' : 'none'} size={28} />
                </button>
                <div style={{ position: 'relative' }}>
                  <button className={`ig-icon-btn`} onClick={handleClap} style={{ position: 'relative', transform: clapAnimate ? 'scale(1.2)' : 'none', transition: 'transform 0.1s' }}>
                     <span style={{ fontSize: '24px' }}>👏</span>
                  </button>
                  {floatingClaps.map(id => (
                     <span key={id} className="floating-clap" style={{ position: 'absolute', bottom: '40px', left: '10px', fontSize: '24px', pointerEvents: 'none', animation: 'floatUp 2s forwards ease-out', zIndex: 100 }}>👏</span>
                  ))}
                </div>
                <button className="ig-icon-btn" onClick={() => document.getElementById('comment-input')?.focus()}>
                   <MessageSquare size={28} />
                </button>
                <button className="ig-icon-btn" onClick={handleShare}>
                   <Share2 size={28} />
                </button>
              </div>
              <div>
                <button className="ig-icon-btn" onClick={handleBookmark}>
                   <Bookmark size={28} />
                </button>
              </div>
            </div>
            <div style={{ fontSize: '0.9rem', marginBottom: '1rem', fontWeight: '500', display: 'flex', gap: '1rem' }}>
               <span>{post.likes.length} {post.likes.length === 1 ? 'like' : 'likes'}</span>
               <span>{post.claps || 0} claps</span>
            </div>
            
            {user ? (
               <form onSubmit={submitComment} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                 <input 
                   id="comment-input"
                   type="text" 
                   className="input" 
                   style={{ flexGrow: 1, background: 'transparent', border: 'none', padding: '0.5rem 0' }}
                   placeholder="Add a comment..." 
                   value={newComment} 
                   onChange={(e) => setNewComment(e.target.value)} 
                 />
                 <button type="submit" style={{ background: 'none', border: 'none', color: 'var(--accent-primary)', fontWeight: '600', cursor: 'pointer' }} disabled={!newComment.trim()}>
                   Post
                 </button>
               </form>
            ) : (
               <div className="text-center" style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
                 Please <Link to="/login" style={{ color: 'var(--accent-primary)' }}>log in</Link> to comment
               </div>
            )}
            
            {user && (user._id === post.author._id || user.role === 'admin') && (
               <div className="flex gap-4 mt-4 pt-4 border-t border-color" style={{ borderTop: '1px solid var(--border-color)', justifyContent: 'center' }}>
                 <button className="action-btn" onClick={() => navigate(`/edit-post/${post._id}`)} style={{ fontSize: '0.875rem' }}>
                   <Edit size={16} /> Edit
                 </button>
                 <button className="action-btn" onClick={handleDelete} style={{ fontSize: '0.875rem', color: 'var(--error)' }}>
                   <Trash2 size={16} /> Delete
                 </button>
               </div>
            )}
          </div>
        </div>
      </div>
      
      <style>{`
        .post-content h1, .post-content h2, .post-content h3 { margin-top: 1.5em; margin-bottom: 0.5em; }
        .post-content p { margin-bottom: 1.25em; }
        .post-content img { max-width: 100%; height: auto; border-radius: 8px; margin: 1.5rem 0; }
        .post-content blockquote { border-left: 4px solid var(--accent-primary); padding-left: 1rem; color: var(--text-secondary); font-style: italic; margin-left: 0; }
        .post-content ul, .post-content ol { padding-left: 1.5rem; margin-bottom: 1.25em; }
        .hover-text-primary:hover { color: var(--accent-primary) !important; }
        .hover-text-error:hover { color: var(--error) !important; }
        @keyframes floatUp {
          0% { transform: translateY(0) scale(1) rotate(0deg); opacity: 1; }
          100% { transform: translateY(-100px) scale(1.5) rotate(20deg); opacity: 0; }
        }
        .pulse-dot {
          animation: pulseDot 2s infinite;
        }
        @keyframes pulseDot {
          0% { opacity: 0.5; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.2); }
          100% { opacity: 0.5; transform: scale(0.8); }
        }
      `}</style>
    </div>
  );
};

export default PostDetails;
