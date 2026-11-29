import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import API from './api';

const CATEGORIES = [
  'Food Support',
  'Education Support',
  'Medical Support',
  'Clothing',
  'Transport',
  'Skill Sharing',
];

function Navbar({ user, onLogout }) {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm mb-4">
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
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [locationQuery, setLocationQuery] = useState('');
  const [showClosed, setShowClosed] = useState(true);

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
          ? 'You offered help! Open My Matches to coordinate and complete.'
          : 'Resource reserved! Open My Matches to coordinate and complete.'
      );
      loadData();
    } catch (err) {
      const detail = err.response?.data?.detail || err.response?.data?.[0] || 'Action not allowed for your role.';
      setMessage(detail);
    }
  };

  const canOfferHelp = user && (user.role === 'helper' || user.role === 'ngo');
  const canClaimResource = user && user.role === 'resident';

  const matchesFilter = (item, openStatus) => {
    const catOk = selectedCategory === 'All' || item.category === selectedCategory;
    const locOk =
      !locationQuery.trim() ||
      item.location.toLowerCase().includes(locationQuery.trim().toLowerCase()) ||
      item.title.toLowerCase().includes(locationQuery.trim().toLowerCase());
    const statusOk = showClosed || item.status === openStatus;
    return catOk && locOk && statusOk;
  };

  const filteredNeeds = needs.filter((n) => matchesFilter(n, 'open'));
  const filteredResources = resources.filter((r) => matchesFilter(r, 'available'));

  const openNeedsCount = needs.filter((n) => n.status === 'open').length;
  const availableResourcesCount = resources.filter((r) => r.status === 'available').length;
  const completedCount =
    needs.filter((n) => n.status === 'fulfilled').length +
    resources.filter((r) => r.status === 'delivered').length;

  const statusBadgeClass = (status) => {
    if (status === 'open' || status === 'available') return 'bg-success';
    if (status === 'matched' || status === 'reserved') return 'bg-warning text-dark';
    return 'bg-secondary';
  };

  return (
    <div className="container pb-5">
      {/* Live Impact Strip */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="card border-0 bg-light shadow-sm">
            <div className="card-body py-3 d-flex justify-content-between align-items-center">
              <span className="text-muted fw-semibold">Open Community Needs</span>
              <span className="fs-4 fw-bold text-primary">{openNeedsCount}</span>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 bg-light shadow-sm">
            <div className="card-body py-3 d-flex justify-content-between align-items-center">
              <span className="text-muted fw-semibold">Available Resources</span>
              <span className="fs-4 fw-bold text-success">{availableResourcesCount}</span>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="card border-0 bg-light shadow-sm">
            <div className="card-body py-3 d-flex justify-content-between align-items-center">
              <span className="text-muted fw-semibold">Fulfilled Engagements</span>
              <span className="fs-4 fw-bold text-dark">{completedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <div className="row g-2 align-items-center">
            <div className="col-md-4">
              <select
                className="form-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="All">All Categories</option>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div className="col-md-5">
              <input
                type="text"
                className="form-control"
                placeholder="Search by location (e.g., Kottayam) or keyword..."
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
              />
            </div>
            <div className="col-md-3 d-flex justify-content-md-end">
              <div className="form-check">
                <input
                  id="showClosedCheck"
                  type="checkbox"
                  className="form-check-input"
                  checked={showClosed}
                  onChange={(e) => setShowClosed(e.target.checked)}
                />
                <label className="form-check-label small" htmlFor="showClosedCheck">
                  Show matched/completed
                </label>
              </div>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className="alert alert-info alert-dismissible fade show">
          {message}
          <button type="button" className="btn-close" onClick={() => setMessage('')} />
        </div>
      )}

      <div className="row g-4">
        <div className="col-md-6">
          <h4 className="mb-3">Community Needs ({filteredNeeds.length})</h4>
          {filteredNeeds.length === 0 ? (
            <p className="text-muted">No matching community needs found.</p>
          ) : (
            filteredNeeds.map((item) => (
              <div className="card mb-3 shadow-sm" key={item.id}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start">
                    <h5 className="card-title mb-1">{item.title}</h5>
                    <span className="badge bg-warning text-dark">{item.urgency}</span>
                  </div>
                  <p className="card-text mt-2">{item.description}</p>
                  <p className="small text-muted mb-2">
                    <strong>{item.category}</strong> • {item.location} • Posted by{' '}
                    <strong>{item.username || 'Resident'}</strong>
                  </p>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className={`badge ${statusBadgeClass(item.status)} text-uppercase`}>
                      {item.status}
                    </span>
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
              </div>
            ))
          )}
        </div>

        <div className="col-md-6">
          <h4 className="mb-3">Available Resources ({filteredResources.length})</h4>
          {filteredResources.length === 0 ? (
            <p className="text-muted">No matching resources found.</p>
          ) : (
            filteredResources.map((item) => (
              <div className="card mb-3 shadow-sm" key={item.id}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start">
                    <h5 className="card-title mb-1">{item.title}</h5>
                    <div className="d-flex gap-1">
                      {item.user_role === 'ngo' && (
                        <span className="badge bg-info text-dark">NGO</span>
                      )}
                      <span className="badge bg-secondary">{item.category}</span>
                    </div>
                  </div>
                  <p className="card-text mt-2">{item.description}</p>
                  <p className="small text-muted mb-2">
                    Qty: <strong>{item.quantity}</strong> • {item.location} • Shared by{' '}
                    <strong>{item.username || 'Helper'}</strong>
                  </p>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className={`badge ${statusBadgeClass(item.status)} text-uppercase`}>
                      {item.status}
                    </span>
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
      setMsg('Engagement marked as completed!');
      loadMatches();
    } catch (err) {
      setMsg('Could not update match status.');
    }
  };

  return (
    <div className="container pb-5">
      <h3 className="mb-3">My Matches & Coordination</h3>
      {msg && <div className="alert alert-success">{msg}</div>}
      {matches.length === 0 ? (
        <div className="alert alert-light border">
          No matches yet. Offer help on a Need or claim an Available Resource from the Community Feed.
        </div>
      ) : (
        <div className="row g-3">
          {matches.map((m) => (
            <div className="col-md-6" key={m.id}>
              <div className="card shadow-sm h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <span className="badge bg-light text-dark border me-2">
                        {m.need ? 'Need Fulfillment' : 'Resource Claim'}
                      </span>
                      <h5 className="card-title mt-1 mb-0">{m.item_title}</h5>
                    </div>
                    <span className={`badge text-uppercase ${m.status === 'completed' ? 'bg-success' : 'bg-primary'}`}>
                      {m.status}
                    </span>
                  </div>
                  <p className="small text-muted mb-2">
                    {m.item_category} • Location: <strong>{m.item_location}</strong>
                  </p>
                  <div className="bg-light rounded p-2 small mb-3">
                    <div>
                      <strong>Posted by:</strong> {m.owner_username}{' '}
                      {m.owner_email && <span>({m.owner_email})</span>}
                    </div>
                    <div>
                      <strong>{m.need ? 'Helper:' : 'Claimed by:'}</strong> {m.helper_username}{' '}
                      {m.helper_email && <span>({m.helper_email})</span>}
                    </div>
                  </div>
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
      const data = err.response?.data;
      if (data && typeof data === 'object') {
        const firstMsg = Object.values(data).flat()[0];
        setStatusMsg(firstMsg || 'Registration failed.');
      } else {
        setStatusMsg('Server unreachable. Check if Django runserver is running.');
      }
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
          <label className="form-label">Email (for match coordination)</label>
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
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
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