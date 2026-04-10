import { useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactQuill from 'react-quill-new';
import 'react-quill-new/dist/quill.snow.css';
import { AuthContext } from '../context/AuthContext';
import api from '../utils/api';
import { ImagePlus, Loader2, CheckCircle2, Sparkles, Mic, MicOff } from 'lucide-react';

const CreatePost = () => {
  const { id } = useParams();
  const isEditing = Boolean(id);
  
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tags, setTags] = useState('');
  const [images, setImages] = useState([]);
  
  const [loading, setLoading] = useState(false);
  const [initialFetchLoading, setInitialFetchLoading] = useState(isEditing);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [analyzingAI, setAnalyzingAI] = useState(false);
  const [lastSaved, setLastSaved] = useState(null);
  const [autoSaveToast, setAutoSaveToast] = useState(false);
  const [visibility, setVisibility] = useState('public'); // 'public' | 'close_friends'
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef(null);
  
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  // Load from local storage initially if not editing
  useEffect(() => {
    if (!isEditing) {
      const savedDraft = localStorage.getItem('blogify_draft');
      if (savedDraft) {
        try {
          const parsed = JSON.parse(savedDraft);
          if (parsed.title) setTitle(parsed.title);
          if (parsed.content) setContent(parsed.content);
          if (parsed.tags) setTags(parsed.tags);
        } catch (e) {
          console.error("Failed to parse draft");
        }
      }
    }
  }, [isEditing]);

  // Auto-save logic
  useEffect(() => {
    if (isEditing || (!title && !content && !tags)) return;
    
    const timeoutId = setTimeout(() => {
      const draft = { title, content, tags };
      localStorage.setItem('blogify_draft', JSON.stringify(draft));
      setLastSaved(new Date());
      setAutoSaveToast(true);
      setTimeout(() => setAutoSaveToast(false), 2000);
    }, 2000); // Save 2 seconds after last keystroke

    return () => clearTimeout(timeoutId);
  }, [title, content, tags, isEditing]);

  // Speech Recognition Setup
  useEffect(() => {
    if ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = false; // We only want final results appended cleanly
      
      recognitionRef.current.onresult = (event) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + ' ';
          }
        }
        if (finalTranscript) {
          setContent(prev => {
             const cleanPrev = prev ? (prev.endsWith('</p>') ? prev.slice(0, -4) : prev) : '<p>';
             return cleanPrev + ` ${finalTranscript}</p>`;
          });
        }
      };
      
      recognitionRef.current.onerror = (event) => {
        console.error("Speech recognition error", event.error);
        setIsListening(false);
      };
      
      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListen = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      if (!recognitionRef.current) return alert('Speech recognition is not supported in this browser. Please use Chrome/Edge.');
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
         console.error(e);
      }
    }
  };

  useEffect(() => {
    if (isEditing) {
      const fetchPost = async () => {
        try {
          const { data } = await api.get(`/posts/${id}`);
          setTitle(data.title);
          setContent(data.content);
          setTags(data.tags ? data.tags.join(', ') : '');
          setImages(data.images?.length > 0 ? data.images : (data.coverImage ? [data.coverImage] : []));
          if (data.visibility) setVisibility(data.visibility);
        } catch (err) {
          console.error(err);
          alert('Failed to load post');
        } finally {
          setInitialFetchLoading(false);
        }
      };
      fetchPost();
    }
  }, [id, isEditing]);

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    setUploadingImage(true);
    const uploadedUrls = [];

    try {
      for (const file of files) {
        const formData = new FormData();
        formData.append('image', file);
        const { data } = await api.post('/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        uploadedUrls.push(`http://localhost:5000${data.url}`);
      }
      setImages(prev => [...prev, ...uploadedUrls]);
    } catch (err) {
      console.error(err);
      alert('Failed to upload one or more images');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleAIAssist = async () => {
    if (!content || content.length < 50) return alert('Please write a bit more content (at least 50 chars) for the AI to analyze.');
    setAnalyzingAI(true);
    try {
      const { data } = await api.post('/posts/ai-suggest', { content });
      if (data.suggestedTitle) setTitle(data.suggestedTitle);
      if (data.tags) setTags(data.tags.join(', '));
      // Could potentially use data.summary too
    } catch (err) {
      console.error(err);
      alert('AI Assistant failed. Please try again later.');
    } finally {
      setAnalyzingAI(false);
    }
  };

  const handleSubmit = async (status) => {
    if (!content.trim() || !title.trim()) return alert("Title and Content cannot be empty");
    
    setLoading(true);
    try {
      const formattedTags = tags.split(',').map(tag => tag.trim()).filter(tag => tag !== '');
      const payload = { title, content, tags: formattedTags, status, visibility, images, coverImage: images[0] || '' };
      
      let res;
      if (isEditing) {
        res = await api.put(`/posts/${id}`, payload);
      } else {
        res = await api.post('/posts', payload);
      }
      localStorage.removeItem('blogify_draft');
      navigate(`/post/${res.data.slug || res.data._id}`);
    } catch (err) {
      console.error(err);
      alert(`Failed to ${isEditing ? 'update' : 'publish'} post`);
      setLoading(false);
    }
  };

  if (!user) return <div className="text-center mt-4 glass-panel p-4">Please log in to write a post.</div>;
  if (initialFetchLoading) return <div className="text-center mt-4">Loading editor...</div>;

  return (
    <div style={{ maxWidth: '800px', margin: '2rem auto' }}>
      <h1 className="title" style={{ marginBottom: '2rem' }}>{isEditing ? 'Edit Story' : 'Write a New Story'}</h1>
      
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <div className="form-group mb-4">
          <label className="label block mb-2">Post Images</label>
          {images.length > 0 && (
            <div className="mb-4" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
              {images.map((img, idx) => (
                <div key={idx} style={{ position: 'relative', width: '120px', height: '120px', borderRadius: '8px', overflow: 'hidden' }}>
                  <img src={img} alt={`Upload ${idx+1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button 
                    type="button" 
                    onClick={() => setImages(images.filter((_, i) => i !== idx))}
                    style={{ position: 'absolute', top: '4px', right: '4px', background: 'rgba(0,0,0,0.6)', color: 'white', border: 'none', borderRadius: '50%', width: '24px', height: '24px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >&times;</button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-4">
            <label className="btn btn-outline flex items-center justify-center cursor-pointer gap-2" style={{ display: 'inline-flex' }}>
              {uploadingImage ? <Loader2 className="animate-spin" size={20} /> : <ImagePlus size={20} />}
              {uploadingImage ? 'Uploading...' : 'Upload Images'}
              <input type="file" accept="image/*" multiple onChange={handleImageUpload} style={{ display: 'none' }} disabled={uploadingImage} />
            </label>
            <button type="button" className="btn btn-outline flex items-center justify-center gap-2" style={{ display: 'inline-flex', borderColor: 'var(--accent-purple)', color: 'var(--accent-purple)' }} onClick={handleAIAssist} disabled={analyzingAI || uploadingImage}>
              {analyzingAI ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
              {analyzingAI ? 'AI is Thinking...' : 'AI Auto-Suggest'}
            </button>
            <button 
              type="button" 
              className="btn btn-outline flex items-center justify-center gap-2" 
              style={{ display: 'inline-flex', borderColor: isListening ? 'var(--error)' : 'rgba(0, 240, 255, 0.4)', color: isListening ? 'var(--error)' : 'var(--text-primary)', background: isListening ? 'rgba(255, 0, 85, 0.1)' : 'transparent', transition: 'all 0.3s ease' }} 
              onClick={toggleListen}
            >
              {isListening ? (
                <><MicOff size={18} className="pulse-mic" /> Stop Dictation</>
              ) : (
                <><Mic size={18} /> Voice Dictation</>
              )}
            </button>
          </div>
        </div>

        <div className="form-group mb-4">
          <label className="label block mb-2">Title</label>
          <input 
            type="text" 
            className="input w-full" 
            placeholder="An Eye-Catching Title..." 
            value={title} 
            onChange={(e) => setTitle(e.target.value)} 
            required 
            style={{ fontSize: '1.25rem', padding: '1rem' }}
          />
        </div>
        
        <div className="form-group mb-4">
          <label className="label block mb-2">Content</label>
          <div style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', borderRadius: '8px', overflow: 'hidden' }}>
            <ReactQuill 
              theme="snow" 
              value={content} 
              onChange={setContent} 
              style={{ minHeight: '300px', color: 'var(--text-primary)' }} 
              modules={{
                toolbar: [
                  [{ 'header': [1, 2, 3, false] }],
                  ['bold', 'italic', 'underline', 'strike', 'blockquote'],
                  [{'list': 'ordered'}, {'list': 'bullet'}],
                  ['link', 'image'],
                  ['clean']
                ]
              }}
            />
          </div>
        </div>
        
        <div className="form-group mb-4">
          <label className="label block mb-2">Tags (comma separated)</label>
          <input 
            type="text" 
            className="input w-full" 
            placeholder="technology, design, tutorial" 
            value={tags} 
            onChange={(e) => setTags(e.target.value)} 
          />
        </div>
        
        <div className="form-group mb-8" style={{ display: 'flex', alignItems: 'center', justifyStarts: 'space-between', padding: '1rem', background: 'rgba(0, 255, 100, 0.05)', borderRadius: '12px', border: '1px solid rgba(0,255,100,0.2)' }}>
          <div style={{ flex: 1 }}>
            <h4 style={{ margin: '0 0 0.5rem 0', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
               <span style={{ fontSize: '18px' }}>🟢</span> Close Friends Only
            </h4>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Restrict visibility to your Close Friends list.</p>
          </div>
          <label style={{ position: 'relative', display: 'inline-block', width: '50px', height: '24px' }}>
            <input 
              type="checkbox" 
              checked={visibility === 'close_friends'} 
              onChange={() => setVisibility(visibility === 'close_friends' ? 'public' : 'close_friends')} 
              style={{ opacity: 0, width: 0, height: 0 }} 
            />
            <span style={{
              position: 'absolute', cursor: 'pointer', top: 0, left: 0, right: 0, bottom: 0,
              backgroundColor: visibility === 'close_friends' ? 'var(--accent-cyan)' : 'var(--border-strong)',
              transition: '.4s', borderRadius: '34px'
            }}>
              <span style={{
                position: 'absolute', height: '16px', width: '16px',
                left: visibility === 'close_friends' ? '30px' : '4px', bottom: '4px',
                backgroundColor: 'white', transition: '.4s', borderRadius: '50%'
              }} />
            </span>
          </label>
        </div>
        
        <div className="flex justify-between items-center" style={{ marginTop: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="flex gap-4 items-center">
            <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>Cancel</button>
            {!isEditing && lastSaved && (
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem', opacity: autoSaveToast ? 1 : 0.6, transition: 'opacity 0.3s' }}>
                <CheckCircle2 size={14} color="var(--success)" />
                Draft saved at {lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button 
              type="button" 
              className="btn" 
              style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}
              disabled={loading}
              onClick={() => handleSubmit('draft')}
            >
              {loading ? 'Saving...' : 'Save Draft'}
            </button>
            <button 
              type="button" 
              className="btn btn-primary" 
              disabled={loading}
              onClick={() => handleSubmit('published')}
            >
              {loading ? 'Publishing...' : 'Publish Output'}
            </button>
          </div>
        </div>
      </div>
      
      <style>{`
        .w-full { width: 100%; }
        .block { display: block; }
        .mb-2 { margin-bottom: 0.5rem; }
        .mb-4 { margin-bottom: 1rem; }
        .cursor-pointer { cursor: pointer; }
        .animate-spin { animation: spin 1s linear infinite; }
        @keyframes spin { 100% { transform: rotate(360deg); } }
        .ql-toolbar.ql-snow { border: none; border-bottom: 1px solid var(--border-color); background: rgba(15, 23, 42, 0.8); }
        .ql-container.ql-snow { border: none; min-height: 250px; }
        .ql-editor { font-family: var(--font-main); font-size: 1.1rem; line-height: 1.6; }
        .ql-snow .ql-stroke { stroke: var(--text-secondary); }
        .ql-snow .ql-fill { fill: var(--text-secondary); }
        .ql-snow .ql-picker { color: var(--text-secondary); }
        .pulse-mic { animation: pulseMic 1.5s infinite alternate; }
        @keyframes pulseMic { 0% { transform: scale(0.9); opacity: 0.7; filter: drop-shadow(0 0 4px var(--error)); } 100% { transform: scale(1.1); opacity: 1; filter: drop-shadow(0 0 10px var(--error)); } }
      `}</style>
    </div>
  );
};

export default CreatePost;
