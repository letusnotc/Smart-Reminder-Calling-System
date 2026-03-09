import { useState, useEffect, useRef } from "react";

const API_BASE = "http://localhost:3001";

function formatTimeLeft(targetTime) {
  const now = Date.now();
  const diff = targetTime - now;
  if (diff <= 0) return "Now";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff % 3600000) / 60000);
  const s = Math.floor((diff % 60000) / 1000);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatTime(isoString) {
  return new Date(isoString).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function TaskCard({ task, onDelete, onComplete }) {
  const [timeLeft, setTimeLeft] = useState("");
  const [urgent, setUrgent] = useState(false);

  useEffect(() => {
    const update = () => {
      const target = new Date(task.scheduledTime).getTime();
      const diff = target - Date.now();
      setTimeLeft(formatTimeLeft(target));
      setUrgent(diff > 0 && diff < 5 * 60 * 1000);
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [task.scheduledTime]);

  const isPast = new Date(task.scheduledTime) < new Date();

  return (
    <div className={`task-card ${task.completed ? "completed" : ""} ${urgent ? "urgent" : ""}`}>
      <div className="task-header">
        <div className="task-status-dot" style={{ background: task.completed ? "#10b981" : urgent ? "#f59e0b" : "#6366f1" }} />
        <span className="task-time">{formatTime(task.scheduledTime)}</span>
        <span className={`task-badge ${task.completed ? "badge-done" : isPast ? "badge-missed" : "badge-pending"}`}>
          {task.completed ? "Called" : isPast ? "Missed" : "Pending"}
        </span>
      </div>

      <h3 className="task-title">{task.title}</h3>
      <p className="task-message">"{task.message}"</p>

      <div className="task-footer">
        <div className="task-phone">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07A19.5 19.5 0 013.07 9.81a19.79 19.79 0 01-3.07-8.63A2 2 0 012 .82h3a2 2 0 012 1.72c.127.96.361 1.903.7 2.81a2 2 0 01-.45 2.11L6.09 8.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0122 16.92z"/>
          </svg>
          {task.phone}
        </div>
        {!task.completed && !isPast && (
          <div className="countdown">{timeLeft}</div>
        )}
        <div className="task-actions">
          {!task.completed && (
            <button className="btn-icon btn-check" onClick={() => onComplete(task.id)} title="Mark complete">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20,6 9,17 4,12"/>
              </svg>
            </button>
          )}
          <button className="btn-icon btn-delete" onClick={() => onDelete(task.id)} title="Delete">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3,6 5,6 21,6"/><path d="M19,6l-1,14H6L5,6"/><path d="M10,11v6M14,11v6"/>
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}

function AddTaskModal({ onClose, onAdd }) {
  const [form, setForm] = useState({ title: "", message: "", phone: "", scheduledTime: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (!form.title || !form.phone || !form.scheduledTime) {
      setError("Please fill in all required fields.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await res.text());
      const task = await res.json();
      onAdd(task);
      onClose();
    } catch (e) {
      setError(e.message || "Failed to create task.");
    } finally {
      setLoading(false);
    }
  };

  const minDateTime = new Date(Date.now() + 60000).toISOString().slice(0, 16);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h2>New Reminder</h2>
          <button className="btn-close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="form-group">
          <label>Task Title *</label>
          <input
            type="text"
            placeholder="e.g. Team standup meeting"
            value={form.title}
            onChange={e => setForm({ ...form, title: e.target.value })}
          />
        </div>

        <div className="form-group">
          <label>Custom Call Message</label>
          <textarea
            placeholder="What should the AI say during the call? (Leave blank to auto-generate)"
            value={form.message}
            onChange={e => setForm({ ...form, message: e.target.value })}
            rows={3}
          />
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Phone Number *</label>
            <input
              type="tel"
              placeholder="+1234567890"
              value={form.phone}
              onChange={e => setForm({ ...form, phone: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label>Scheduled Time *</label>
            <input
              type="datetime-local"
              min={minDateTime}
              value={form.scheduledTime}
              onChange={e => setForm({ ...form, scheduledTime: e.target.value })}
            />
          </div>
        </div>

        {error && <p className="error-msg">{error}</p>}

        <div className="modal-footer">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? <span className="spinner" /> : null}
            {loading ? "Scheduling…" : "Schedule Call"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [tasks, setTasks] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    fetch(`${API_BASE}/tasks`)
      .then(r => r.json())
      .then(data => { setTasks(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  // Poll for updates every 10s
  useEffect(() => {
    const interval = setInterval(() => {
      fetch(`${API_BASE}/tasks`).then(r => r.json()).then(setTasks).catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleAdd = (task) => setTasks(prev => [task, ...prev]);

  const handleDelete = async (id) => {
    await fetch(`${API_BASE}/tasks/${id}`, { method: "DELETE" });
    setTasks(prev => prev.filter(t => t.id !== id));
  };

  const handleComplete = async (id) => {
    const res = await fetch(`${API_BASE}/tasks/${id}/complete`, { method: "PATCH" });
    const updated = await res.json();
    setTasks(prev => prev.map(t => t.id === id ? updated : t));
  };

  const filtered = tasks.filter(t => {
    if (filter === "pending") return !t.completed && new Date(t.scheduledTime) > new Date();
    if (filter === "completed") return t.completed;
    return true;
  });

  const stats = {
    total: tasks.length,
    pending: tasks.filter(t => !t.completed && new Date(t.scheduledTime) > new Date()).length,
    completed: tasks.filter(t => t.completed).length,
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=DM+Sans:wght@300;400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #f8f7f4;
          --surface: #ffffff;
          --border: #e8e5e0;
          --text: #1a1916;
          --text-muted: #8a8680;
          --accent: #1a1916;
          --accent-light: #f0ede8;
          --green: #10b981;
          --amber: #f59e0b;
          --indigo: #6366f1;
          --red: #ef4444;
          --radius: 12px;
          --shadow: 0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04);
        }

        body {
          font-family: 'DM Sans', sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
        }

        .app {
          max-width: 720px;
          margin: 0 auto;
          padding: 48px 24px 80px;
        }

        .app-header {
          margin-bottom: 40px;
        }

        .app-eyebrow {
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin-bottom: 8px;
        }

        .app-title {
          font-family: 'Instrument Serif', serif;
          font-size: 42px;
          line-height: 1.1;
          color: var(--text);
          margin-bottom: 6px;
        }

        .app-title em {
          font-style: italic;
          color: var(--text-muted);
        }

        .app-subtitle {
          font-size: 14px;
          color: var(--text-muted);
          font-weight: 400;
        }

        .stats-row {
          display: flex;
          gap: 12px;
          margin-bottom: 32px;
        }

        .stat-pill {
          display: flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 100px;
          font-size: 13px;
          font-weight: 500;
          color: var(--text-muted);
        }

        .stat-pill strong { color: var(--text); }

        .controls {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 20px;
        }

        .filter-tabs {
          display: flex;
          gap: 2px;
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 3px;
        }

        .filter-tab {
          padding: 6px 14px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 500;
          color: var(--text-muted);
          border: none;
          background: none;
          cursor: pointer;
          transition: all 0.15s;
        }

        .filter-tab.active {
          background: var(--accent);
          color: #fff;
        }

        .btn-add {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 20px;
          background: var(--accent);
          color: #fff;
          border: none;
          border-radius: 8px;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: opacity 0.15s;
        }

        .btn-add:hover { opacity: 0.85; }

        .tasks-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .task-card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 20px;
          box-shadow: var(--shadow);
          transition: transform 0.15s, box-shadow 0.15s;
        }

        .task-card:hover { transform: translateY(-1px); box-shadow: 0 4px 20px rgba(0,0,0,0.08); }
        .task-card.completed { opacity: 0.6; }
        .task-card.urgent { border-color: #fbbf24; background: #fffbeb; }

        .task-header {
          display: flex;
          align-items: center;
          gap: 10px;
          margin-bottom: 12px;
        }

        .task-status-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }

        .task-time {
          font-size: 13px;
          font-weight: 600;
          color: var(--text-muted);
          font-variant-numeric: tabular-nums;
        }

        .task-badge {
          margin-left: auto;
          font-size: 11px;
          font-weight: 600;
          padding: 3px 10px;
          border-radius: 100px;
          letter-spacing: 0.04em;
          text-transform: uppercase;
        }

        .badge-pending { background: #ede9fe; color: #6366f1; }
        .badge-done { background: #d1fae5; color: #059669; }
        .badge-missed { background: #fee2e2; color: #dc2626; }

        .task-title {
          font-size: 17px;
          font-weight: 600;
          margin-bottom: 6px;
          line-height: 1.3;
        }

        .task-message {
          font-size: 13px;
          color: var(--text-muted);
          line-height: 1.5;
          font-style: italic;
          margin-bottom: 16px;
        }

        .task-footer {
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .task-phone {
          display: flex;
          align-items: center;
          gap: 5px;
          font-size: 12px;
          color: var(--text-muted);
          font-weight: 500;
        }

        .countdown {
          margin-left: auto;
          font-size: 12px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          color: var(--indigo);
          background: #ede9fe;
          padding: 3px 10px;
          border-radius: 100px;
        }

        .task-actions {
          display: flex;
          gap: 6px;
          margin-left: auto;
        }

        .task-card .task-footer:has(.countdown) .task-actions { margin-left: 0; }

        .btn-icon {
          width: 30px;
          height: 30px;
          border-radius: 6px;
          border: 1px solid var(--border);
          background: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
          color: var(--text-muted);
        }

        .btn-check:hover { background: #d1fae5; border-color: #6ee7b7; color: #059669; }
        .btn-delete:hover { background: #fee2e2; border-color: #fca5a5; color: #dc2626; }

        .empty-state {
          text-align: center;
          padding: 80px 24px;
          color: var(--text-muted);
        }

        .empty-icon {
          font-size: 48px;
          margin-bottom: 16px;
          opacity: 0.4;
        }

        .empty-state h3 {
          font-family: 'Instrument Serif', serif;
          font-size: 22px;
          color: var(--text);
          margin-bottom: 8px;
        }

        .empty-state p { font-size: 14px; }

        /* Modal */
        .modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0,0,0,0.4);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 24px;
        }

        .modal {
          background: var(--surface);
          border-radius: 16px;
          padding: 32px;
          width: 100%;
          max-width: 520px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.2);
        }

        .modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 28px;
        }

        .modal-header h2 {
          font-family: 'Instrument Serif', serif;
          font-size: 26px;
        }

        .btn-close {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 1px solid var(--border);
          background: none;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--text-muted);
          transition: all 0.15s;
        }

        .btn-close:hover { background: var(--accent-light); }

        .form-group {
          margin-bottom: 18px;
        }

        .form-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 16px;
        }

        label {
          display: block;
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--text-muted);
          margin-bottom: 6px;
        }

        input, textarea {
          width: 100%;
          padding: 10px 14px;
          border: 1px solid var(--border);
          border-radius: 8px;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          color: var(--text);
          background: var(--bg);
          outline: none;
          transition: border-color 0.15s;
          resize: none;
        }

        input:focus, textarea:focus { border-color: var(--accent); background: #fff; }

        .error-msg {
          font-size: 13px;
          color: var(--red);
          margin-bottom: 16px;
          padding: 10px 14px;
          background: #fee2e2;
          border-radius: 8px;
        }

        .modal-footer {
          display: flex;
          gap: 10px;
          justify-content: flex-end;
          margin-top: 24px;
        }

        .btn-secondary {
          padding: 10px 20px;
          border: 1px solid var(--border);
          border-radius: 8px;
          background: none;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          font-weight: 500;
          color: var(--text-muted);
          cursor: pointer;
          transition: all 0.15s;
        }

        .btn-secondary:hover { background: var(--accent-light); }

        .btn-primary {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 24px;
          background: var(--accent);
          color: #fff;
          border: none;
          border-radius: 8px;
          font-family: 'DM Sans', sans-serif;
          font-size: 14px;
          font-weight: 500;
          cursor: pointer;
          transition: opacity 0.15s;
        }

        .btn-primary:hover { opacity: 0.85; }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }

        .spinner {
          width: 14px;
          height: 14px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }

        @keyframes spin { to { transform: rotate(360deg); } }

        .loading { text-align: center; padding: 60px; color: var(--text-muted); font-size: 14px; }
      `}</style>

      <div className="app">
        <header className="app-header">
          <p className="app-eyebrow">AI-Powered Reminder System</p>
          <h1 className="app-title">Smart <em>Reminders</em></h1>
          <p className="app-subtitle">Schedule tasks and receive AI-spoken phone calls at the right moment.</p>
        </header>

        <div className="stats-row">
          <div className="stat-pill"><strong>{stats.total}</strong> Total</div>
          <div className="stat-pill"><strong>{stats.pending}</strong> Upcoming</div>
          <div className="stat-pill"><strong>{stats.completed}</strong> Completed</div>
        </div>

        <div className="controls">
          <div className="filter-tabs">
            {["all", "pending", "completed"].map(f => (
              <button key={f} className={`filter-tab ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
          <button className="btn-add" onClick={() => setShowModal(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            New Reminder
          </button>
        </div>

        {loading ? (
          <div className="loading">Loading reminders…</div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📋</div>
            <h3>No reminders yet</h3>
            <p>Create your first reminder and get a phone call when it's time.</p>
          </div>
        ) : (
          <div className="tasks-list">
            {filtered.map(task => (
              <TaskCard key={task.id} task={task} onDelete={handleDelete} onComplete={handleComplete} />
            ))}
          </div>
        )}
      </div>

      {showModal && <AddTaskModal onClose={() => setShowModal(false)} onAdd={handleAdd} />}
    </>
  );
}