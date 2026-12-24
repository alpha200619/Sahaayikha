import { useEffect, useRef, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Navigate } from 'react-router-dom';
import API from './api';
import './App.css';

const CATEGORIES = [
  'Food Support',
  'Education Support',
  'Medical Support',
  'Clothing',
  'Transport',
  'Skill Sharing',
];

const AREA_ALIASES = {
  chaganassery: 'changanassery',
  changanacherry: 'changanassery',
};

const normalizeArea = (val = '') => {
  const cleaned = val.trim().toLowerCase().replace(/\s+/g, ' ');
  return AREA_ALIASES[cleaned] || cleaned;
};

const SAMPLE_NEED_PROMPTS = [
  {
    label: 'Urgent Medical',
    title: 'Urgent insulin needed',
    description: 'Need insulin cartridges today for elder in Changanassery.',
    location: 'Changanassery',
  },
  {
    label: 'Flood Food Kit',
    title: 'Emergency dry ration kit',
    description: 'Urgent rice, dal, and drinking water needed for family today.',
    location: 'Pathanamthitta',
  },
  {
    label: 'Exam Study Help',
    title: 'BCA & Python exam notes',
    description: 'Looking for Python and data structures notes for upcoming semester exam.',
    location: 'Kottayam',
  },
];

const HANDOVER_STEPS = [
  { key: 'awaiting_pickup', label: 'Awaiting Pickup' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'out_for_handover', label: 'Out for Handover' },
  { key: 'delivered', label: 'Delivered' },
];

function HandoverTracker({ match, onUpdated }) {
  const [note, setNote] = useState(match.handover_note || '');
  const [busy, setBusy] = useState(false);
  const [msgError, setMsgError] = useState('');

  useEffect(() => {
    setNote(match.handover_note || '');
  }, [match.handover_note]);

  const activeIndex = Math.max(
    0,
    HANDOVER_STEPS.findIndex((s) => s.key === match.delivery_stage)
  );
  const progressPct = Math.round(((activeIndex + 1) / HANDOVER_STEPS.length) * 100);

  const pushStage = async (stageKey) => {
    setBusy(true);
    setMsgError('');
    try {
      const res = await API.post(`/matches/${match.id}/delivery-stage/`, {
        delivery_stage: stageKey,
        handover_note: note,
      });
      if (onUpdated) onUpdated(res.data);
    } catch (err) {
      setMsgError(err.response?.data?.error || 'Unable to update delivery stage.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 p-3 rounded border bg-light">
      <div className="d-flex justify-content-between align-items-center mb-2">
        <span className="fw-semibold small">Handover Tracker</span>
        <span className="badge rounded-pill bg-primary">
          {match.delivery_stage_label || 'Awaiting Pickup'}
        </span>
      </div>

      <div className="progress mb-2" style={{ height: '6px' }}>
        <div
          className="progress-bar bg-primary"
          role="progressbar"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="d-flex flex-wrap gap-1 mb-2">
        {HANDOVER_STEPS.map((step) => (
          <button
            key={step.key}
            type="button"
            disabled={busy}
            onClick={() => pushStage(step.key)}
            className={`btn btn-sm rounded-pill ${
              match.delivery_stage === step.key
                ? 'btn-dark'
                : 'btn-outline-secondary'
            }`}
          >
            {step.label}
          </button>
        ))}
      </div>

      <div className="input-group input-group-sm">
        <input
          type="text"
          className="form-control"
          placeholder="Add handover note (e.g., Left at main gate)"
          maxLength={255}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-outline-primary"
          disabled={busy}
          onClick={() => pushStage(match.delivery_stage || 'awaiting_pickup')}
        >
          {busy ? 'Saving...' : 'Update Note'}
        </button>
      </div>

      {match.handover_note && (
        <div className="small text-muted mt-1">
          Note: <em>"{match.handover_note}"</em>
        </div>
      )}

      {match.handover_updated_at && (
        <div className="small text-muted">
          Updated: {new Date(match.handover_updated_at).toLocaleString()}
        </div>
      )}

      {msgError && <div className="small text-danger mt-1">{msgError}</div>}
    </div>
  );
}

function MatchChat({ matchId, currentUser }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [lastChecked, setLastChecked] = useState('');
  const messagesEndRef = useRef(null);

  const loadMessages = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const res = await API.get(`/matches/${matchId}/messages/`);
      setMessages(Array.isArray(res.data) ? res.data : res.data?.results || []);
      setLastChecked(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setError('');
    } catch (err) {
      if (!silent) {
        setError(
          err.response?.status === 401
            ? 'Session expired — please log in again.'
            : err.response?.data?.error ||
              err.response?.data?.detail ||
              'Could not load messages.'
        );
      }
      console.error(err);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    loadMessages(false);
    const interval = setInterval(() => loadMessages(true), 5000);
    return () => clearInterval(interval);
  }, [matchId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setSending(true);
    setError('');
    try {
      const res = await API.post(`/matches/${matchId}/messages/`, { content: trimmed });
      setMessages((prev) => [...prev, res.data]);
      setText('');
    } catch (err) {
      const data = err.response?.data;
      setError(
        err.response?.status === 401
          ? 'Session expired — please log in again.'
          : data?.error ||
            data?.detail ||
            data?.content?.[0] ||
            'Could not send message.'
      );
      console.error(err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-3 p-3 rounded border bg-white">
      <div className="d-flex justify-content-between align-items-center gap-2 mb-2">
        <span className="fw-semibold small text-nowrap">Coordination Chat</span>
        <div className="d-flex align-items-center gap-2 flex-shrink-0">
          <span className="text-muted text-nowrap" style={{ fontSize: '0.72rem' }}>
            {loading ? 'Checking...' : lastChecked ? `Synced ${lastChecked}` : ''}
          </span>
          <button
            type="button"
            className="btn btn-link btn-sm p-0 text-decoration-none text-nowrap"
            onClick={() => loadMessages(false)}
            disabled={loading}
          >
            Refresh
          </button>
        </div>
      </div>

      <div
        className="mb-2 p-2 rounded bg-light border overflow-auto"
        style={{ maxHeight: '160px', minHeight: '60px' }}
      >
        {loading && messages.length === 0 ? (
          <div className="small text-muted">Loading messages...</div>
        ) : messages.length === 0 ? (
          <div className="small text-muted">No messages yet. Say hello to coordinate pickup!</div>
        ) : (
          messages.map((msg) => {
            const isMe = currentUser && msg.sender === currentUser.id;
            return (
              <div
                key={msg.id}
                className={`mb-2 d-flex flex-column ${isMe ? 'align-items-end' : 'align-items-start'}`}
              >
                <span className="small text-muted" style={{ fontSize: '0.72rem' }}>
                  {isMe ? 'You' : msg.sender_username} •{' '}
                  {msg.created_at
                    ? new Date(msg.created_at).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : ''}
                </span>
                <div
                  className={`px-2 py-1 rounded small ${
                    isMe ? 'bg-primary text-white' : 'bg-white border text-dark'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      <form onSubmit={sendMessage} className="input-group input-group-sm">
        <input
          type="text"
          className="form-control"
          placeholder="Type a message..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={sending || !text.trim()}>
          {sending ? '...' : 'Send'}
        </button>
      </form>
      {error && <div className="small text-danger mt-1">{error}</div>}
    </div>
  );
}

function MatchRatingWidget({ matchId }) {
  const [stars, setStars] = useState(5);
  const [feedback, setFeedback] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleRate = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    try {
      await API.post(`/matches/${matchId}/rate/`, { stars, feedback });
      setSubmitted(true);
      setStatusMsg('Thanks! Your rating helps improve future match recommendations.');
    } catch (err) {
      setStatusMsg(err.response?.data?.error || 'Could not submit rating.');
    }
  };

  if (submitted) {
    return <div className="alert alert-success small py-2 mt-3 mb-0">{statusMsg}</div>;
  }

  return (
    <form onSubmit={handleRate} className="mt-3 p-3 rounded border bg-warning-subtle">
      <div className="fw-semibold small mb-2">Rate this completed exchange</div>
      <div className="d-flex align-items-center gap-2 mb-2">
        {[1, 2, 3, 4, 5].map((num) => (
          <button
            key={num}
            type="button"
            onClick={() => setStars(num)}
            className={`btn btn-sm rounded-circle ${
              num <= stars ? 'btn-warning' : 'btn-outline-secondary'
            }`}
            style={{ width: '32px', height: '32px', padding: 0 }}
          >
            ★
          </button>
        ))}
        <span className="small text-muted ms-1">{stars}/5</span>
      </div>
      <div className="input-group input-group-sm">
        <input
          type="text"
          className="form-control"
          placeholder="Optional feedback..."
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
        <button type="submit" className="btn btn-dark">Submit</button>
      </div>
      {statusMsg && <div className="small text-danger mt-1">{statusMsg}</div>}
    </form>
  );
}

function Navbar({ user, onLogout }) {
  return (
    <nav className="navbar navbar-expand-lg navbar-dark sahaayikha-navbar shadow-sm mb-4 py-3">
      <div className="container">
        <Link className="navbar-brand fw-bold d-flex align-items-center gap-2" to="/">
          <span className="bg-white text-primary rounded-circle d-inline-flex align-items-center justify-content-center fw-bolder" style={{ width: '32px', height: '32px' }}>
            S
          </span>
          <span>Sahaayikha</span>
        </Link>
        <div className="navbar-nav me-auto ms-lg-3 gap-1">
          <Link className="nav-link fw-medium" to="/">Dashboard</Link>
          {user && (
            <>
              <Link className="nav-link fw-medium" to="/post">
                {user.role === 'resident' ? '+ Post a Need' : '+ Offer Resource'}
              </Link>
              <Link className="nav-link fw-medium" to="/matches">My Matches</Link>
            </>
          )}
        </div>
        <div className="d-flex align-items-center gap-2">
          {user ? (
            <>
              <span className="badge rounded-pill bg-white text-primary text-uppercase px-3 py-2">
                {user.role}
              </span>
              <span className="text-white fw-medium small me-2">{user.username}</span>
              <button className="btn btn-outline-light btn-sm rounded-pill px-3" onClick={onLogout}>
                Logout
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-outline-light btn-sm rounded-pill px-3" to="/login">Login</Link>
              <Link className="btn btn-light btn-sm rounded-pill px-3 fw-semibold text-primary" to="/register">
                Join Community
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

function DemandHotspotsPanel({ hotspots, loading, activeArea, onSelectArea }) {
  if (loading) {
    return (
      <div className="card stat-card shadow-sm mb-4">
        <div className="card-body small text-muted">Analyzing regional demand hotspots...</div>
      </div>
    );
  }
  if (!hotspots || hotspots.length === 0) return null;

  const deduped = [];
  const seen = new Set();
  for (const spot of hotspots) {
    const key = normalizeArea(spot.location || '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(spot);
  }

  const maxScore = Math.max(1, ...deduped.map((h) => h.pressure_score));

  return (
    <div className="card stat-card shadow-sm mb-4">
      <div className="card-body">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h6 className="fw-bold mb-0">Demand Hotspot Analytics</h6>
            <span className="small text-muted">
              Areas ranked by open needs, high-urgency pressure, NGO escalations &amp; supply gap
            </span>
          </div>
          <span className="badge rounded-pill bg-danger-subtle text-danger">
            Live Supply-Demand View
          </span>
        </div>

        <div className="row g-3">
          {deduped.slice(0, 4).map((spot, idx) => {
            const pct = Math.round((spot.pressure_score / maxScore) * 100);
            const barClass =
              spot.high_urgency > 0
                ? 'bg-danger'
                : spot.escalated > 0
                ? 'bg-warning'
                : 'bg-primary';
            const isSelected =
              activeArea && normalizeArea(activeArea) === normalizeArea(spot.location);

            return (
              <div className="col-md-6 col-lg-3" key={`${spot.location}-${idx}`}>
                <div
                  className={`p-3 rounded-3 border h-100 d-flex flex-column justify-content-between ${
                    isSelected ? 'bg-primary-subtle border-primary' : 'bg-light'
                  }`}
                >
                  <div>
                    <div className="d-flex justify-content-between align-items-center mb-1">
                      <strong className="text-truncate">{spot.location}</strong>
                      <span className={`badge rounded-pill ${barClass}`}>
                        {spot.pressure_score}
                      </span>
                    </div>
                    <div className="small text-muted mb-2">
                      Top need: <span className="fw-medium text-dark">{spot.top_category}</span>
                    </div>
                    <div className="progress mb-2" style={{ height: '6px' }}>
                      <div className={`progress-bar ${barClass}`} style={{ width: `${pct}%` }} />
                    </div>
                    <div className="d-flex flex-wrap gap-1 small mb-2">
                      <span className="badge bg-white text-dark border">
                        {spot.open_needs} open
                      </span>
                      {spot.high_urgency > 0 && (
                        <span className="badge bg-danger-subtle text-danger border border-danger-subtle">
                          {spot.high_urgency} urgent
                        </span>
                      )}
                      {spot.escalated > 0 && (
                        <span className="badge bg-dark text-warning">
                          {spot.escalated} escalated
                        </span>
                      )}
                      <span className="badge bg-success-subtle text-success border border-success-subtle">
                        {spot.available_resources} supply
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`btn btn-sm rounded-pill w-100 ${
                      isSelected ? 'btn-primary' : 'btn-outline-primary'
                    }`}
                    onClick={() => onSelectArea(spot.location)}
                  >
                    {isSelected ? 'Filtering Area' : 'Filter Area'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FeedPage({ user }) {
  const [needs, setNeeds] = useState([]);
  const [resources, setResources] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [loadingHotspots, setLoadingHotspots] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [locationQuery, setLocationQuery] = useState('');
  const [showClosed, setShowClosed] = useState(true);
  const [showEscalatedOnly, setShowEscalatedOnly] = useState(false);
  const [openRecsNeedId, setOpenRecsNeedId] = useState(null);
  const [recsByNeed, setRecsByNeed] = useState({});
  const [loadingRecsId, setLoadingRecsId] = useState(null);
  const feedSectionRef = useRef(null);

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

    if (localStorage.getItem('access_token')) {
      setLoadingHotspots(true);
      API.get('/analytics/hotspots/')
        .then((res) => setHotspots(res.data?.hotspots || []))
        .catch(() => setHotspots([]))
        .finally(() => setLoadingHotspots(false));
    } else {
      setHotspots([]);
    }
  };

  useEffect(() => {
    loadData();
  }, [user]);

  const handleSelectArea = (area) => {
    setSelectedCategory('All');
    setShowEscalatedOnly(false);
    setShowClosed(true);
    setLocationQuery(area);
    feedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleMatch = async (type, id) => {
    if (!user) {
      setMessage('Please log in first to match or claim.');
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
      setRecsByNeed({});
      loadData();
    } catch (err) {
      const detail =
        err.response?.data?.detail ||
        err.response?.data?.non_field_errors?.[0] ||
        err.response?.data?.[0] ||
        'Action not allowed for your role.';
      setMessage(detail);
    }
  };

  const handleEscalate = async (needId) => {
    try {
      await API.post(`/needs/${needId}/escalate/`);
      setMessage('Need escalated to NGOs for priority intervention.');
      loadData();
    } catch (err) {
      setMessage(
        err.response?.data?.error ||
          err.response?.data?.detail ||
          'Could not escalate this need.'
      );
    }
  };

  const toggleRecommendations = async (needId) => {
    if (openRecsNeedId === needId) {
      setOpenRecsNeedId(null);
      return;
    }
    setOpenRecsNeedId(needId);
    if (recsByNeed[needId]) return;

    setLoadingRecsId(needId);
    try {
      const res = await API.get(`/needs/${needId}/recommendations/`);
      const list = Array.isArray(res.data) ? res.data : res.data?.recommendations || [];
      setRecsByNeed((prev) => ({ ...prev, [needId]: list }));
    } catch (err) {
      console.error(err);
      setRecsByNeed((prev) => ({ ...prev, [needId]: [] }));
    } finally {
      setLoadingRecsId(null);
    }
  };

  const clearFilters = () => {
    setSelectedCategory('All');
    setLocationQuery('');
    setShowClosed(true);
    setShowEscalatedOnly(false);
  };

  const hasActiveFilters =
    selectedCategory !== 'All' ||
    locationQuery.trim() !== '' ||
    !showClosed ||
    showEscalatedOnly;

  const canOfferHelp = user && (user.role === 'helper' || user.role === 'ngo');
  const canClaimResource = user && user.role === 'resident';

  const matchesFilter = (item, openStatus) => {
    const catOk = selectedCategory === 'All' || item.category === selectedCategory;
    const q = locationQuery.trim();
    const locOk =
      !q ||
      normalizeArea(item.location).includes(normalizeArea(q)) ||
      item.title.toLowerCase().includes(q.toLowerCase()) ||
      (item.description || '').toLowerCase().includes(q.toLowerCase());
    const statusOk = showClosed || item.status === openStatus;
    return catOk && locOk && statusOk;
  };

  const filteredNeeds = needs.filter(
    (n) => matchesFilter(n, 'open') && (!showEscalatedOnly || n.escalated_to_ngo)
  );
  const filteredResources = resources.filter((r) => matchesFilter(r, 'available'));

  const openNeedsCount = needs.filter((n) => n.status === 'open').length;
  const availableResourcesCount = resources.filter((r) => r.status === 'available').length;
  const completedCount =
    needs.filter((n) => n.status === 'fulfilled').length +
    resources.filter((r) => r.status === 'delivered').length;
  const highUrgencyCount = needs.filter((n) => n.status === 'open' && n.urgency === 'High').length;

  const categoryCounts = CATEGORIES.map((cat) => ({
    name: cat,
    total:
      needs.filter((n) => n.category === cat).length +
      resources.filter((r) => r.category === cat).length,
  }));
  const maxCategoryCount = Math.max(1, ...categoryCounts.map((c) => c.total));

  const statusBadgeClass = (status) => {
    if (status === 'open' || status === 'available') return 'bg-success-subtle text-success border border-success-subtle';
    if (status === 'matched' || status === 'reserved') return 'bg-warning-subtle text-warning-emphasis border border-warning-subtle';
    return 'bg-secondary-subtle text-secondary border border-secondary-subtle';
  };

  const urgencyBadgeClass = (urgency) => {
    if (urgency === 'High') return 'bg-danger';
    if (urgency === 'Low') return 'bg-info text-dark';
    return 'bg-warning text-dark';
  };

  return (
    <div className="container pb-5">
      <div className="hero-banner p-4 p-md-5 mb-4 shadow-sm">
        <div className="row align-items-center g-3">
          <div className="col-lg-8">
            <span className="badge bg-white bg-opacity-25 text-white rounded-pill px-3 py-2 mb-2">
              AI-Powered Mutual Aid & Resource Coordination
            </span>
            <h2 className="fw-bold mb-2">
              {user ? `Welcome back, ${user.username}` : 'Connecting Local Needs with Nearby Helpers'}
            </h2>
            <p className="mb-0 text-white text-opacity-75">
              Smart TF-IDF need classification and explainable weighted matching across Changanassery, Kottayam, and Pathanamthitta.
            </p>
          </div>
          <div className="col-lg-4 text-lg-end">
            {user ? (
              <Link to="/post" className="btn btn-light btn-lg rounded-pill px-4 fw-semibold text-primary shadow-sm">
                {user.role === 'resident' ? '+ Post a Community Need' : '+ Share a Resource'}
              </Link>
            ) : (
              <Link to="/login" className="btn btn-light btn-lg rounded-pill px-4 fw-semibold text-primary shadow-sm">
                Sign In to Participate
              </Link>
            )}
          </div>
        </div>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-6 col-lg-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Open Needs</div>
              <div className="d-flex align-items-baseline justify-content-between mt-2">
                <span className="fs-2 fw-bold text-primary">{openNeedsCount}</span>
                <span className="badge bg-primary-subtle text-primary rounded-pill">Active</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Urgent Cases</div>
              <div className="d-flex align-items-baseline justify-content-between mt-2">
                <span className="fs-2 fw-bold text-danger">{highUrgencyCount}</span>
                <span className="badge bg-danger-subtle text-danger rounded-pill">High Priority</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Available Supplies</div>
              <div className="d-flex align-items-baseline justify-content-between mt-2">
                <span className="fs-2 fw-bold text-success">{availableResourcesCount}</span>
                <span className="badge bg-success-subtle text-success rounded-pill">Ready</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="card stat-card shadow-sm h-100">
            <div className="card-body">
              <div className="text-muted small fw-semibold text-uppercase">Fulfilled</div>
              <div className="d-flex align-items-baseline justify-content-between mt-2">
                <span className="fs-2 fw-bold text-dark">{completedCount}</span>
                <span className="badge bg-secondary-subtle text-dark rounded-pill">Completed</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <DemandHotspotsPanel
        hotspots={hotspots}
        loading={loadingHotspots}
        activeArea={locationQuery}
        onSelectArea={handleSelectArea}
      />

      <div className="card stat-card shadow-sm mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="fw-bold mb-0">Community Activity by Category</h6>
            <span className="small text-muted">Click any category pill below to filter</span>
          </div>
          <div className="row g-2 mb-3">
            {categoryCounts.map((cat) => (
              <div className="col-6 col-md-4 col-lg-2" key={cat.name}>
                <div className="p-2 rounded bg-light border">
                  <div className="d-flex justify-content-between small fw-semibold mb-1">
                    <span className="text-truncate">{cat.name}</span>
                    <span>{cat.total}</span>
                  </div>
                  <div className="progress" style={{ height: '5px' }}>
                    <div
                      className="progress-bar bg-primary"
                      style={{ width: `${Math.round((cat.total / maxCategoryCount) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="d-flex flex-wrap gap-2 mb-3">
            <button
              type="button"
              className={`btn btn-sm category-pill ${selectedCategory === 'All' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setSelectedCategory('All')}
            >
              All Categories
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`btn btn-sm category-pill ${selectedCategory === cat ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => setSelectedCategory(cat)}
              >
                {cat}
              </button>
            ))}
            <button
              type="button"
              className={`btn btn-sm category-pill ${showEscalatedOnly ? 'btn-dark text-warning' : 'btn-outline-dark'}`}
              onClick={() => setShowEscalatedOnly((prev) => !prev)}
            >
              NGO Escalated Only
            </button>
          </div>

          <div className="row g-2 align-items-center">
            <div className="col-md-7">
              <input
                type="text"
                className="form-control"
                placeholder="Search by area (e.g., Changanassery, Kottayam) or keyword..."
                value={locationQuery}
                onChange={(e) => setLocationQuery(e.target.value)}
              />
            </div>
            <div className="col-md-3">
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
            <div className="col-md-2 d-flex justify-content-md-end">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary w-100"
                onClick={clearFilters}
                disabled={!hasActiveFilters}
              >
                Clear Filters
              </button>
            </div>
          </div>
        </div>
      </div>

      {message && (
        <div className="alert alert-info alert-dismissible fade show shadow-sm">
          {message}
          <button type="button" className="btn-close" onClick={() => setMessage('')} />
        </div>
      )}

      <div className="row g-4" ref={feedSectionRef}>
        <div className="col-lg-6">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h4 className="fw-bold mb-0">Community Needs</h4>
            <span className="badge rounded-pill bg-primary px-3 py-2">{filteredNeeds.length}</span>
          </div>
          {filteredNeeds.length === 0 ? (
            <div className="alert alert-light border rounded-4">
              No matching community needs found.{' '}
              {hasActiveFilters && (
                <button className="btn btn-link btn-sm p-0 align-baseline" onClick={clearFilters}>Reset filters</button>
              )}
            </div>
          ) : (
            filteredNeeds.map((item) => {
              const isOpenRecs = openRecsNeedId === item.id;
              return (
                <div
                  className={`card listing-card urgency-border-${item.urgency || 'Medium'} mb-3 shadow-sm`}
                  key={item.id}
                >
                  <div className="card-body">
                    <div className="d-flex justify-content-between align-items-start gap-2">
                      <h5 className="card-title fw-bold mb-1">{item.title}</h5>
                      <div className="d-flex gap-1 align-items-center">
                        {item.escalated_to_ngo && (
                          <span className="badge rounded-pill bg-dark text-warning">
                            NGO Escalated
                          </span>
                        )}
                        <span className={`badge rounded-pill ${urgencyBadgeClass(item.urgency)}`}>
                          {item.urgency} Urgency
                        </span>
                      </div>
                    </div>
                    <p className="card-text text-secondary mt-2">{item.description}</p>
                    <div className="d-flex flex-wrap gap-2 small text-muted mb-3">
                      <span className="badge bg-light text-dark border">{item.category}</span>
                      <span>Area: <strong>{item.location}</strong></span>
                      <span>• By <strong>{item.username || 'Resident'}</strong></span>
                    </div>
                    <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                      <span className={`badge rounded-pill ${statusBadgeClass(item.status)} text-uppercase`}>
                        {item.status}
                      </span>
                      <div className="d-flex gap-2 flex-wrap">
                        <button
                          type="button"
                          className={`btn btn-sm rounded-pill px-3 ${isOpenRecs ? 'btn-secondary' : 'btn-outline-primary'}`}
                          onClick={() => toggleRecommendations(item.id)}
                        >
                          {isOpenRecs ? 'Hide Matches' : 'Recommended Matches'}
                        </button>
                        {item.status === 'open' &&
                          item.urgency === 'High' &&
                          !item.escalated_to_ngo &&
                          user &&
                          (user.role === 'ngo' || user.id === item.user) && (
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-pill px-3"
                              onClick={() => handleEscalate(item.id)}
                            >
                              Escalate to NGO
                            </button>
                          )}
                        {item.status === 'open' && canOfferHelp && item.user !== user.id && (
                          <button
                            className="btn btn-sm btn-success rounded-pill px-3"
                            onClick={() => handleMatch('need', item.id)}
                          >
                            Offer Help
                          </button>
                        )}
                      </div>
                    </div>

                    {isOpenRecs && (
                      <div className="mt-3 pt-3 border-top bg-light rounded-3 p-3">
                        <div className="d-flex justify-content-between align-items-center flex-wrap gap-1 mb-2">
                          <span className="small fw-bold text-primary">Explainable Match Suggestions</span>
                          <span className="small text-muted">Cat 40% • Loc 30% • Urg 20% • Avail/Rating 10%</span>
                        </div>
                        {loadingRecsId === item.id ? (
                          <div className="small text-muted">Calculating weighted match scores...</div>
                        ) : (recsByNeed[item.id] || []).length === 0 ? (
                          <div className="small text-muted">No matching available resources found yet.</div>
                        ) : (
                          (recsByNeed[item.id] || []).map((rec) => {
                            const scoreVal = rec.match_score ?? rec.score ?? 0;
                            return (
                              <div className="border rounded-3 bg-white p-3 mb-2 small shadow-sm" key={rec.resource_id}>
                                <div className="d-flex justify-content-between align-items-center mb-1">
                                  <strong className="fs-6">{rec.title || rec.resource_title}</strong>
                                  <span className="badge rounded-pill bg-primary">{scoreVal}% Match</span>
                                </div>
                                <div className="progress mb-2" style={{ height: '6px' }}>
                                  <div
                                    className="progress-bar bg-primary"
                                    style={{ width: `${Math.min(100, Math.max(0, scoreVal))}%` }}
                                  />
                                </div>
                                <div className="text-muted mb-2">
                                  Helper: <strong>{rec.provider_username || rec.helper_username}</strong> • Area: <strong>{rec.location}</strong> • Qty: {rec.quantity}
                                </div>
                                <ul className="mb-2 ps-3 text-secondary">
                                  {Array.isArray(rec.reasons)
                                    ? rec.reasons.map((r, idx) => <li key={idx}>{r}</li>)
                                    : rec.breakdown && (
                                        <>
                                          <li>Category match score: {rec.breakdown.category}/40</li>
                                          <li>Location proximity score: {rec.breakdown.location}/30</li>
                                          <li>Urgency priority score: {rec.breakdown.urgency}/20</li>
                                          <li>Availability / rating score: {rec.breakdown.availability_rating}/10</li>
                                        </>
                                      )}
                                </ul>
                                {canClaimResource && item.status === 'open' && (
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-success rounded-pill px-3"
                                    onClick={() => handleMatch('resource', rec.resource_id)}
                                  >
                                    Claim This Resource
                                  </button>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="col-lg-6">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h4 className="fw-bold mb-0">Available Resources</h4>
            <span className="badge rounded-pill bg-success px-3 py-2">{filteredResources.length}</span>
          </div>
          {filteredResources.length === 0 ? (
            <div className="alert alert-light border rounded-4">
              No matching resources found.{' '}
              {hasActiveFilters && (
                <button className="btn btn-link btn-sm p-0 align-baseline" onClick={clearFilters}>Reset filters</button>
              )}
            </div>
          ) : (
            filteredResources.map((item) => (
              <div className="card listing-card resource-border mb-3 shadow-sm" key={item.id}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start gap-2">
                    <h5 className="card-title fw-bold mb-1">{item.title}</h5>
                    <div className="d-flex gap-1">
                      {item.user_role === 'ngo' && (
                        <span className="badge rounded-pill bg-info text-dark">NGO Verified</span>
                      )}
                      <span className="badge rounded-pill bg-secondary">{item.category}</span>
                    </div>
                  </div>
                  <p className="card-text text-secondary mt-2">{item.description}</p>
                  <div className="d-flex flex-wrap gap-2 small text-muted mb-3">
                    <span className="badge bg-light text-dark border">Qty: {item.quantity}</span>
                    <span>Area: <strong>{item.location}</strong></span>
                    <span>• Shared by <strong>{item.username || 'Helper'}</strong></span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className={`badge rounded-pill ${statusBadgeClass(item.status)} text-uppercase`}>
                      {item.status}
                    </span>
                    {item.status === 'available' && canClaimResource && item.user !== user.id && (
                      <button
                        className="btn btn-sm btn-primary rounded-pill px-3"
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

function MatchesPage({ user }) {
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
      <h3 className="fw-bold mb-3">My Matches & Coordination</h3>
      {msg && <div className="alert alert-success">{msg}</div>}
      {matches.length === 0 ? (
        <div className="alert alert-light border rounded-4">
          No matches yet. Offer help on a Need or claim an Available Resource from the Dashboard.
        </div>
      ) : (
        <div className="row g-3">
          {matches.map((m) => (
            <div className="col-md-6" key={m.id}>
              <div className="card listing-card shadow-sm h-100">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <span className="badge bg-light text-dark border me-2">
                        {m.need ? 'Need Fulfillment' : 'Resource Claim'}
                      </span>
                      <h5 className="card-title fw-bold mt-2 mb-0">{m.item_title}</h5>
                    </div>
                    <span className={`badge rounded-pill text-uppercase ${m.status === 'completed' ? 'bg-success' : 'bg-primary'}`}>
                      {m.status}
                    </span>
                  </div>
                  <p className="small text-muted mb-3">
                    {m.item_category} • Area: <strong>{m.item_location}</strong>
                  </p>
                  <div className="bg-light rounded-3 p-3 small mb-3">
                    <div className="mb-1">
                      <strong>Posted by:</strong> {m.owner_username}{' '}
                      {m.owner_email && <span>({m.owner_email})</span>}
                    </div>
                    <div>
                      <strong>{m.need ? 'Helper:' : 'Claimed by:'}</strong> {m.helper_username}{' '}
                      {m.helper_email && <span>({m.helper_email})</span>}
                    </div>
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {m.status !== 'completed' && (
                      <button
                        className="btn btn-sm btn-success rounded-pill px-3"
                        onClick={() => markComplete(m.id)}
                      >
                        Mark Completed
                      </button>
                    )}
                  </div>
                  <HandoverTracker
                    match={m}
                    onUpdated={(updated) => {
                      setMatches((prev) =>
                        prev.map((item) => (item.id === updated.id ? updated : item))
                      );
                      setMsg('Delivery stage updated!');
                    }}
                  />
                  <MatchChat matchId={m.id} currentUser={user} />
                  {m.status === 'completed' && <MatchRatingWidget matchId={m.id} />}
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
    <div className="container" style={{ maxWidth: '440px' }}>
      <div className="card stat-card shadow-sm p-4">
        <h3 className="fw-bold mb-1">Welcome Back</h3>
        <p className="text-muted small mb-4">Sign in to your Sahaayikha account</p>
        {error && <div className="alert alert-danger">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-medium">Username</label>
            <input
              className="form-control"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </div>
          <div className="mb-3">
            <label className="form-label fw-medium">Password</label>
            <input
              type="password"
              className="form-control"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <button className="btn btn-primary w-100 rounded-pill py-2 fw-semibold" type="submit">
            Login
          </button>
        </form>
      </div>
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
    <div className="container" style={{ maxWidth: '460px' }}>
      <div className="card stat-card shadow-sm p-4">
        <h3 className="fw-bold mb-1">Create Account</h3>
        <p className="text-muted small mb-4">Join Sahaayikha as a Resident, Helper, or NGO</p>
        {statusMsg && <div className="alert alert-info">{statusMsg}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-medium">Username</label>
            <input
              className="form-control"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              required
            />
          </div>
          <div className="mb-3">
            <label className="form-label fw-medium">Email</label>
            <input
              type="email"
              className="form-control"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div className="mb-3">
            <label className="form-label fw-medium">Role</label>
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
            <label className="form-label fw-medium">Password</label>
            <input
              type="password"
              className="form-control"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>
          <button className="btn btn-success w-100 rounded-pill py-2 fw-semibold" type="submit">
            Register
          </button>
        </form>
      </div>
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
  const [detecting, setDetecting] = useState(false);

  const applySamplePrompt = (sample) => {
    setTitle(sample.title);
    setDescription(sample.description);
    setLocation(sample.location);
    setFeedback(`Loaded "${sample.label}" sample — click Auto-Detect Category & Urgency to test.`);
  };

  const handleAutoDetect = async () => {
    if (!title.trim() && !description.trim()) {
      setFeedback('Enter a title or description first so the AI model can classify it.');
      return;
    }
    setDetecting(true);
    setFeedback('');
    try {
      let res;
      try {
        res = await API.post('/needs/predict/', { title, description });
      } catch (err) {
        if (err.response?.status === 404) {
          res = await API.post('/classify-need/', { title, description });
        } else {
          throw err;
        }
      }

      if (CATEGORIES.includes(res.data.category)) {
        setCategory(res.data.category);
      }
      if (['Low', 'Medium', 'High'].includes(res.data.urgency)) {
        setUrgency(res.data.urgency);
      }
      const confValue =
        typeof res.data.confidence === 'number'
          ? Math.round(res.data.confidence * 100)
          : null;
      setFeedback(
        confValue !== null
          ? `Auto-detected: ${res.data.category} (${confValue}% confidence) • Urgency: ${res.data.urgency}`
          : `Auto-detected: ${res.data.category} • Urgency: ${res.data.urgency}`
      );
    } catch (err) {
      setFeedback(
        err.response?.data?.error ||
          err.response?.data?.detail ||
          'Could not run auto-detection.'
      );
    } finally {
      setDetecting(false);
    }
  };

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
    <div className="container" style={{ maxWidth: '580px' }}>
      <div className="card stat-card shadow-sm p-4">
        <h3 className="fw-bold mb-1">
          {isResident ? 'Post a Community Need' : 'Share an Available Resource'}
        </h3>
        <p className="text-muted small mb-3">
          {isResident
            ? 'Describe what you need and let our AI model auto-detect the category and urgency.'
            : 'List supplies or skills you can share with residents in your area.'}
        </p>
        {isResident && (
          <div className="mb-3">
            <div className="small text-muted mb-1">Quick demo presets:</div>
            <div className="d-flex flex-wrap gap-2">
              {SAMPLE_NEED_PROMPTS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  className="btn btn-sm btn-outline-secondary rounded-pill"
                  onClick={() => applySamplePrompt(sample)}
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {feedback && <div className="alert alert-info">{feedback}</div>}
        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label className="form-label fw-medium">Title</label>
            <input className="form-control" value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
          <div className="mb-3">
            <label className="form-label fw-medium">Description</label>
            <textarea
              className="form-control"
              rows="3"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          {isResident && (
            <div className="mb-3 d-flex justify-content-end">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary rounded-pill px-3"
                onClick={handleAutoDetect}
                disabled={detecting}
              >
                {detecting ? 'Detecting...' : 'Auto-Detect Category & Urgency'}
              </button>
            </div>
          )}
          <div className="row g-3 mb-3">
            <div className="col-md-6">
              <label className="form-label fw-medium">Category</label>
              <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            {isResident ? (
              <div className="col-md-6">
                <label className="form-label fw-medium">Urgency</label>
                <select className="form-select" value={urgency} onChange={(e) => setUrgency(e.target.value)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            ) : (
              <div className="col-md-6">
                <label className="form-label fw-medium">Quantity</label>
                <input className="form-control" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
              </div>
            )}
          </div>
          <div className="mb-4">
            <label className="form-label fw-medium">Approximate Area / Location</label>
            <input className="form-control" value={location} onChange={(e) => setLocation(e.target.value)} required />
          </div>
          <button className="btn btn-primary w-100 rounded-pill py-2 fw-semibold" type="submit">
            {isResident ? 'Post Need' : 'Offer Resource'}
          </button>
        </form>
      </div>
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
        <Route path="/matches" element={user ? <MatchesPage user={user} /> : <Navigate to="/login" />} />
      </Routes>
    </Router>
  );
}