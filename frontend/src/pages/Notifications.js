import React, { useEffect, useState } from "react";
import "./Notifications.css";

function Notifications() {
  const [notifications, setNotifications] = useState([]);
  const [enabled, setEnabled] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [announceTo, setAnnounceTo] = useState("all");
  const [statusMessage, setStatusMessage] = useState("");
  const username = localStorage.getItem("username") || "guest";
  const role = localStorage.getItem("role") || "student";

  const fetchNotifications = async () => {
    const res = await fetch(`http://localhost:5001/notifications/${username}`);
    const data = await res.json();
    setNotifications(data);
  };

  useEffect(() => {
    const stored = localStorage.getItem("notificationsEnabled");
    setEnabled(stored !== "false");
    fetchNotifications();
  }, []);

  const toggleEnabled = () => {
    const next = !enabled;
    localStorage.setItem("notificationsEnabled", JSON.stringify(next));
    setEnabled(next);
  };

  const sendAnnouncement = async () => {
    if (!announcement.trim()) {
      setStatusMessage("Message cannot be empty.");
      return;
    }

    const res = await fetch("http://localhost:5001/announcement", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: announcement.trim(), announceTo })
    });

    if (res.ok) {
      setStatusMessage("Announcement sent.");
      setAnnouncement("");
      fetchNotifications();
    } else {
      const data = await res.json();
      setStatusMessage(data.error || "Unable to send announcement.");
    }
  };

  return (
    <div className="notifications-container">
      <div className="header">
        <div>
          <h1>Notifications</h1>
          <p>Stay updated with your latest activity.</p>
        </div>
        <button className={enabled ? "toggle on" : "toggle off"} onClick={toggleEnabled}>
          {enabled ? "Enabled" : "Disabled"}
        </button>
      </div>

      {role === "faculty" || role === "admin" ? (
        <div className="announcement-panel">
          <h2>Send Announcement</h2>
          <textarea
            placeholder="Write your announcement here"
            value={announcement}
            onChange={(e) => setAnnouncement(e.target.value)}
          />
          <label>
            Send to
            <select value={announceTo} onChange={(e) => setAnnounceTo(e.target.value)}>
              <option value="all">All users</option>
              <option value="students">All students</option>
              <option value="faculty">All faculty</option>
              <option value={username}>Me only</option>
            </select>
          </label>
          <button onClick={sendAnnouncement}>Send Announcement</button>
          {statusMessage && <p className="status-message">{statusMessage}</p>}
        </div>
      ) : null}

      <div className="notifications-list">
        {notifications.length === 0 ? (
          <div className="empty-state">
            <p>No notifications yet.</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div key={n.id} className="notification-card">
              <div className="icon"></div>
              <div className="content">
                <p className="message">{n.message}</p>
                <span className="time">{new Date(n.created_at).toLocaleString()}</span>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export default Notifications;
