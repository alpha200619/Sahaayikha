import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import API from './api';

function Navbar({ user, onLogout }) {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary mb-4">
      <div className="container">
        <Link className="navbar-brand fw-bold" to="/">Sahaayikha</Link>
        <div className="navbar-nav me-auto">
          <Link className="nav-link" to="/">Community Feed</Link>
          {user && (
            <>
              <Link className="nav-link" to="/post">
                {user.role === 'resident' ? 'Post a Need' : 'Offer Resource'}
              </Link>
              <Link className="nav-link" to="/matches">My Matches</Link>
            </>
          )}
        </div>
        <div className="d-flex align-items-center gap-2">
          {user ? (
            <>
              <span className="badge bg-light text-primary text-uppercase">
                {user.role}
              </span>
              <span className="text-white small me-2">{user.username}</span>
              <button className="btn btn-outline-light btn-sm" onClick={onLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-outline-light btn-sm" to="/login">Login</Link>
              <Link className="btn btn-light btn-sm" to="/register">Register</Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function FeedPage({ user }) {
  const [needs, setNeeds] = useState([]);
  const [resources, setResources] = useState([]);
  const [message, setMessage] = useState('');

  const loadData = async () => {
    try {
      const [needsRes, resRes] = await Promise.all([
        API.get('/needs/'),
        API.get('/resources/'),
      ]);
      setNeeds(needsRes.data);
      setResources(resRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleMatch = async (type, id) => {
    if (!user) {
      setMessage('Please log in first.');
      return;
    }
    try {
      const payload = type === 'need' ? { need: id } : { resource: id };
      await API.post('/matches/', payload);
      setMessage(
        type === 'need'
          ? 'You offered help! View progress in My Matches.'
          : 'Resource reserved! View progress in My Matches.'
      );
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail || err.response?.data?.[0] || 'Action not allowed for your role.';
      setMessage(detail);
    }
  };

  const canOfferHelp = user && (user.role === 'helper' || user.role === 'ngo');
  const canClaimResource = user && user.role === 'resident';

  return (
    <div className="container">
      {message && <div className="alert alert-info">{message}</div>}

      <div className="row g-4">
        <div className="col-md-6">
          <h4 className="mb-3">Community Needs</h4>
          {needs.length === 0 ? (
            <p className="text-muted">No needs posted yet.</p>
          ) : (
            needs.map((item) => (
              <div className="card mb-3 shadow-sm" key={item.id}>
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <h5 className="card-title">{item.title}</h5>
                    <span className="badge bg-warning text-dark">{item.urgency}</span>
                  </div>
                  <p className="card-text">{item.description}</p>
                  <p className="small text-muted mb-2">
                    Category: {item.category} • Location: {item.location} • Status: <strong>{item.status}</strong>
                  </p>
                  {item.status === 'open' && canOfferHelp && item.user !== user.id && (
                    <button
                      className="btn btn-sm btn-success"
                      onClick={() => handleMatch('need', item.id)}
                    >
                      Offer Help
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="col-md-6">
          <h4 className="mb-3">Available Resources</h4>
          {resources.length === 0 ? (
            <p className="text-muted">No resources shared yet.</p>
          ) : (
            resources.map((item) => (
              <div className="card mb-3 shadow-sm" key={item.id}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center">
                    <h5 className="card-title mb-0">{item.title}</h5>
                    <div className="d-flex gap-1">
                      {item.user_role === 'ngo' && (
                        <span className="badge bg-info text-dark">NGO</span>
                      )}
                      <span className="badge bg-secondary">{item.category}</span>
                    </div>
                  </div>
                  <p className="card-text mt-2">{item.description}</p>
                  <p className="small text-muted mb-2">
                    Qty: {item.quantity} • Location: {item.location} • Status: <strong>{item.status}</strong>
                  </p>
                  {item.status === 'available' && canClaimResource && item.user !== user.id && (
                    <button
                      className="btn btn-sm btn-primary"
                      onClick={() => handleMatch('resource', item.id)}
                    >
                      Claim Resource
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [msg, setMsg] = useState('');

  const loadMatches = async () => {
    try {
      const res = await API.get('/matches/');
      setMatches(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const markComplete = async (id) => {
    try {
      await API.post(`/matches/${id}/complete/`);
      setMsg('Match marked as completed!');
      loadMatches();
    } catch (err) {
      setMsg('Could not update match status.');
    }
  };

  return (
    <div className="container">
      <h3 className="mb-3">My Matches & Activity</h3>
      {msg && <div className="alert alert-success">{msg}</div>}
      {matches.length === 0 ? (
        <p className="text-muted">No active matches yet.</p>
      ) : (
        <div className="row g-3">
          {matches.map((m) => (
            <div className="col-md-6" key={m.id}>
              <div className="card shadow-sm">
                <div className="card-body">
                  <div className="d-flex justify-content-between">
                    <h6 className="fw-bold">
                      {m.need ? `Need #${m.need}` : `Resource #${m.resource}`}
                    </h6>
                    <span className={`badge ${m.status === 'completed' ? 'bg-success' : 'bg-primary'}`}>
                      {m.status}
                    </span>
                  </div>
                  <p className="small text-muted mb-2">Match ID: #{m.id}</p>
                  {m.status !== 'completed' && (
                    <button
                      className="btn btn-sm btn-outline-success"
                      onClick={() => markComplete(m.id)}
                    >
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const res = await API.post('/auth/login/', { username, password });
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      const profile = await API.get('/auth/profile/');
      onLogin(profile.data);
    } catch (err) {
      setError('Invalid username or password.');
    }
  };

  return (
    <div className="container" style={{ maxWidth: '420px' }}>
      <h3 className="mb-3">Login to Sahaayikha</h3>
      {error && <div className="alert alert-danger">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Username</label>
          <input
            className="form-control"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Password</label>
          <input
            type="password"
            className="form-control"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary w-100" type="submit">Login</button>
      </form>
    </div>
  );
}

function RegisterPage() {
  const [form, setForm] = useState({
    username: '',
    email: '',
    password: '',
    role: 'resident',
  });
  const [statusMsg, setStatusMsg] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      await API.post('/auth/register/', form);
      setStatusMsg('Registration successful! You can log in now.');
    } catch (err) {
      setStatusMsg('Registration failed. Try a different username.');
    }
  };

  return (
    <div className="container" style={{ maxWidth: '420px' }}>
      <h3 className="mb-3">Create Account</h3>
      {statusMsg && <div className="alert alert-info">{statusMsg}</div>}
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Username</label>
          <input
            className="form-control"
            value={form.username}
            onChange={(e) => setForm({ ...form, username: e.target.value })}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Email</label>
          <input
            type="email"
            className="form-control"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
          />
        </div>
        <div className="mb-3">
          <label className="form-label">Role</label>
          <select
            className="form-select"
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
          >
            <option value="resident">Resident (Request Needs & Claim Resources)</option>
            <option value="helper">Helper (Offer Resources & Help Needs)</option>
            <option value="ngo">NGO (Bulk Relief & Community Support)</option>
          </select>
        </div>
        <div className="mb-3">
          <label className="form-label">Password</label>
          <input
            type="password"
            className="form-control"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            required
          />
        </div>
        <button className="btn btn-success w-100" type="submit">Register</button>
      </form>
    </div>
  );
}

function PostItemPage({ user }) {
  const isResident = user.role === 'resident';
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Food Support');
  const [urgency, setUrgency] = useState('Medium');
  const [quantity, setQuantity] = useState('1');
  const [location, setLocation] = useState('');
  const [feedback, setFeedback] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback('');
    try {
      if (isResident) {
        await API.post('/needs/', { title, description, category, urgency, location });
        setFeedback('Need posted successfully!');
      } else {
        await API.post('/resources/', { title, description, category, quantity, location });
        setFeedback('Resource shared successfully!');
      }
      setTitle('');
      setDescription('');
      setLocation('');
    } catch (err) {
      const detail = err.response?.data?.detail || 'Could not submit post.';
      setFeedback(detail);
    }
  };

  return (
    <div className="container" style={{ maxWidth: '540px' }}>
      <h3 className="mb-3">
        {isResident ? 'Post a Community Need' : 'Share an Available Resource'}
      </h3>
      {feedback && <div className="alert alert-info">{feedback}</div>}
      <form onSubmit={handleSubmit}>
        <div className="mb-3">
          <label className="form-label">Title</label>
          <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>
        <div className="mb-3">
          <label className="form-label">Category</label>
          <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Food Support">Food Support</option>
            <option value="Education Support">Education Support</option>
            <option value="Medical Support">Medical Support</option>
            <option value="Clothing">Clothing</option>
            <option value="Transport">Transport</option>
            <option value="Skill Sharing">Skill Sharing</option>
          </select>
        </div>
        {isResident ? (
          <div className="mb-3">
            <label className="form-label">Urgency</label>
            <select className="form-select" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
            </select>
          </div>
        ) : (
          <div className="mb-3">
            <label className="form-label">Quantity</label>
            <input className="form-control" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          </div>
        )}
        <div className="mb-3">
          <label className="form-label">Location</label>
          <input className="form-control" value={location} onChange={(e) => setLocation(e.target.value)} required />
        </div>
        <div className="mb-3">
          <label className="form-label">Description</label>
          <textarea
            className="form-control"
            rows="3"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>
        <button className="btn btn-primary w-100" type="submit">
          {isResident ? 'Post Need' : 'Offer Resource'}
        </button>
      </form>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const token = localStorage.getItem('access_token');
    if (token) {
      API.get('/auth/profile/')
        .then((res) => setUser(res.data))
        .catch(() => {
          localStorage.removeItem('access_token');
          localStorage.removeItem('refresh_token');
        });
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    setUser(null);
  };

  return (
    <Router>
      <Navbar user={user} onLogout={handleLogout} />
      <Routes>
        <Route path="/" element={<FeedPage user={user} />} />
        <Route path="/login" element={user ? <Navigate to="/" /> : <LoginPage onLogin={setUser} />} />
        <Route path="/register" element={user ? <Navigate to="/" /> : <RegisterPage />} />
        <Route path="/post" element={user ? <PostItemPage user={user} /> : <Navigate to="/login" />} />
        <Route path="/matches" element={user ? <MatchesPage /> : <Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}