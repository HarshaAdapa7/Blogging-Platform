import { useState } from 'react';
import api from '../utils/api';
import { Mail } from 'lucide-react';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');
    try {
      const { data } = await api.post('/auth/forgotpassword', { email });
      setMessage(data.message);
    } catch (err) {
      setError(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: '400px', margin: '4rem auto' }}>
      <div className="glass-panel" style={{ padding: '2rem' }}>
        <h2 className="title text-center" style={{ fontSize: '1.8rem', marginBottom: '1.5rem' }}>Find Your Account</h2>
        <form onSubmit={handleSubmit}>
          {message && <div style={{ color: 'var(--success)', marginBottom: '1rem', background: 'rgba(34, 197, 94, 0.1)', padding: '0.75rem', borderRadius: '4px' }}>{message}</div>}
          {error && <div style={{ color: 'var(--error)', marginBottom: '1rem', background: 'rgba(239, 68, 68, 0.1)', padding: '0.75rem', borderRadius: '4px' }}>{error}</div>}
          
          <div className="form-group mb-4">
            <label className="label block mb-2">Email Address</label>
            <div className="flex items-center" style={{ background: 'rgba(255, 255, 255, 0.05)', borderRadius: '8px', padding: '0 1rem' }}>
              <Mail size={18} color="var(--text-muted)" />
              <input 
                type="email" 
                className="input w-full" 
                style={{ background: 'transparent', border: 'none' }}
                placeholder="Enter your email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                required 
              />
            </div>
          </div>
          
          <button type="submit" className="btn btn-primary w-full" disabled={loading} style={{ width: '100%', marginTop: '1rem' }}>
            {loading ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>
      </div>
    </div>
  );
};
export default ForgotPassword;
