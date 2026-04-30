import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./AdminPanel.css";

function AdminPanel() {
  const navigate = useNavigate();
  const role = localStorage.getItem("role") || "student";
  const [summary, setSummary] = useState({});
  const [pendingEvents, setPendingEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [logs, setLogs] = useState([]);
  const [semester, setSemester] = useState({ start: "", end: "", holidays: [] });
  const [holidayDate, setHolidayDate] = useState("");
  const [holidayLabel, setHolidayLabel] = useState("");
  const [editingHolidayId, setEditingHolidayId] = useState(null);
  const [statusMessage, setStatusMessage] = useState("");
  const [syncMessage, setSyncMessage] = useState("");

  useEffect(() => {
    if (role !== "admin") {
      navigate("/dashboard");
      return;
    }
    loadAdminData();
  }, [navigate, role]);

  const loadAdminData = async () => {
    try {
      const [summaryResponse, pendingResponse, upcomingResponse, logsResponse, semesterResponse] = await Promise.all([
        fetch("http://localhost:5001/reports/summary"),
        fetch("http://localhost:5001/events/pending"),
        fetch("http://localhost:5001/events/admin"),
        fetch("http://localhost:5001/logs"),
        fetch("http://localhost:5001/semester")
      ]);

      setSummary(await summaryResponse.json());
      setPendingEvents(await pendingResponse.json());
      const upcomingData = await upcomingResponse.json();
      setUpcomingEvents(
        upcomingData
          .filter((event) => event.status !== "rejected")
          .sort((a, b) => a.date.localeCompare(b.date))
          .slice(0, 10)
      );
      setLogs(await logsResponse.json());
      setSemester(await semesterResponse.json());
    } catch (error) {
      console.error("Failed to load admin data", error);
      setStatusMessage("Unable to load admin data. Check backend connectivity.");
    }
  };

  const approveEvent = async (id) => {
    await fetch(`http://localhost:5001/event/${id}/approve`, { method: "POST" });
    setStatusMessage("Event approved.");
    loadAdminData();
  };

  const rejectEvent = async (id) => {
    await fetch(`http://localhost:5001/event/${id}/reject`, { method: "POST" });
    setStatusMessage("Event rejected.");
    loadAdminData();
  };

  const saveHoliday = async () => {
    if (!holidayDate || !holidayLabel) {
      setStatusMessage("Please enter a holiday name and date.");
      return;
    }

    const url = editingHolidayId
      ? `http://localhost:5001/semester/holiday/${editingHolidayId}`
      : "http://localhost:5001/semester/holiday";
    const method = editingHolidayId ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: holidayDate, label: holidayLabel })
    });

    if (!response.ok) {
      const data = await response.json();
      setStatusMessage(data.error || "Unable to save holiday.");
      return;
    }

    setHolidayDate("");
    setHolidayLabel("");
    setEditingHolidayId(null);
    setStatusMessage(editingHolidayId ? "Holiday updated." : "Holiday added.");
    loadAdminData();
  };

  const editHoliday = (holiday) => {
    setHolidayDate(holiday.date);
    setHolidayLabel(holiday.label);
    setEditingHolidayId(holiday.id);
    setStatusMessage("");
  };

  const deleteHoliday = async (id) => {
    const response = await fetch(`http://localhost:5001/semester/holiday/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json();
      setStatusMessage(data.error || "Unable to delete holiday.");
      return;
    }
    setStatusMessage("Holiday deleted.");
    loadAdminData();
  };

  const syncExternal = async () => {
    const res = await fetch("http://localhost:5001/sync-external", { method: "POST" });
    const data = await res.json();
    setSyncMessage(data.message || "Sync request completed.");
    loadAdminData();
  };

  const saveSemester = async () => {
    const response = await fetch("http://localhost:5001/semester", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ start: semester.start, end: semester.end, holidays: semester.holidays })
    });

    if (response.ok) {
      setStatusMessage("Semester dates updated.");
      loadAdminData();
    } else {
      const data = await response.json();
      setStatusMessage(data.error || "Unable to save semester dates.");
    }
  };

  const exportJson = async () => {
    const res = await fetch("http://localhost:5001/export");
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "academic-calendar-backup.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const exportICS = async () => {
    const res = await fetch("http://localhost:5001/export-ics");
    const text = await res.text();
    const blob = new Blob([text], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "academic-calendar.ics";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const simpleCount = (value) => (typeof value === "number" ? value : 0);

  return (
    <div className="admin-panel">
      <div className="admin-header">
        <div>
          <h1>Admin Console</h1>
          <p>Manage users, approve faculty events, review logs, and keep the calendar synced.</p>
        </div>
        <div className="admin-actions">
          <button onClick={exportJson}>Backup JSON</button>
          <button onClick={exportICS}>Export ICS</button>
          <button onClick={syncExternal}>Sync External</button>
        </div>
      </div>

      {statusMessage && <div className="admin-status">{statusMessage}</div>}
      {syncMessage && <div className="admin-status">{syncMessage}</div>}

      <div className="admin-grid">
        <div className="panel-card">
          <h3>System Summary</h3>
          <div className="summary-list">
            <div><strong>{simpleCount(summary.userCount)}</strong><span>Users</span></div>
            <div><strong>{simpleCount(summary.eventCount)}</strong><span>Events</span></div>
            <div><strong>{simpleCount(summary.meetingCount)}</strong><span>Meetings</span></div>
            <div><strong>{simpleCount(summary.notificationCount)}</strong><span>Notifications</span></div>
            <div><strong>{simpleCount(summary.pendingEvents)}</strong><span>Pending Events</span></div>
            <div><strong>{simpleCount(summary.totalLogs)}</strong><span>Logs</span></div>
          </div>
        </div>

        <div className="panel-card">
          <h3>Semester Management</h3>
          <label>Start date</label>
          <input type="date" value={semester.start || ""} onChange={(e) => setSemester({ ...semester, start: e.target.value })} />
          <label>End date</label>
          <input type="date" value={semester.end || ""} onChange={(e) => setSemester({ ...semester, end: e.target.value })} />
          <button onClick={saveSemester}>Save Semester</button>
          <div className="semester-holidays">
            <h4>Holidays</h4>
            <div className="holiday-controls">
              <input
                type="date"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
              />
              <input
                type="text"
                value={holidayLabel}
                onChange={(e) => setHolidayLabel(e.target.value)}
                placeholder="Holiday name"
              />
              <button onClick={saveHoliday}>{editingHolidayId ? "Update Holiday" : "Add Holiday"}</button>
            </div>
            {semester.holidays.length === 0 ? <p>No holidays set.</p> : (
              semester.holidays.map((holiday) => (
                <div key={holiday.id} className="holiday-item">
                  <div>
                    <span>{holiday.label}</span>
                    <small>{holiday.date}</small>
                  </div>
                  <div className="holiday-actions">
                    <button onClick={() => editHoliday(holiday)}>Edit</button>
                    <button className="delete" onClick={() => deleteHoliday(holiday.id)}>Delete</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="admin-grid">
        <div className="panel-card large">
          <h3>Pending Faculty Events</h3>
          {pendingEvents.length === 0 ? (
            <p>No pending approvals.</p>
          ) : (
            pendingEvents.map((event) => (
              <div key={event.id} className="pending-item">
                <div>
                  <strong>{event.text}</strong>
                  <p>{event.date} {event.time || "Any time"} • {event.type}</p>
                  <small>Submitted by {event.username} ({event.creatorRole || "unknown"})</small>
                </div>
                <div className="pending-actions">
                  <button onClick={() => approveEvent(event.id)}>Approve</button>
                  <button className="reject" onClick={() => rejectEvent(event.id)}>Reject</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="panel-card large">
          <h3>Upcoming Events</h3>
          {upcomingEvents.length === 0 ? (
            <p>No upcoming events available.</p>
          ) : (
            upcomingEvents.map((event) => (
              <div key={event.id} className="pending-item">
                <div>
                  <strong>{event.text}</strong>
                  <p>{event.date} {event.time || "Any time"} • {event.type}</p>
                  <small>Created by {event.username} ({event.creatorRole || "unknown"})</small>
                  <small>Status: {event.status || "approved"}</small>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="panel-card large">
          <h3>Reports</h3>
          <div className="report-list">
            <div><strong>{simpleCount(summary.approvedEvents)}</strong><span>Approved events</span></div>
            <div><strong>{simpleCount(summary.rejectedEvents)}</strong><span>Rejected events</span></div>
            {summary.eventTypeCounts && Object.entries(summary.eventTypeCounts).map(([type, count]) => (
              <div key={type}><strong>{count}</strong><span>{type}</span></div>
            ))}
          </div>
        </div>
      </div>

      <div className="panel-card">
        <h3>Activity Logs</h3>
        {logs.length === 0 ? (
          <p>No logs available.</p>
        ) : (
          <div className="log-list">
            {logs.slice(0, 12).map((log) => (
              <div key={log.id} className="log-entry">
                <div>
                  <strong>{log.action}</strong>
                  <p>{log.details}</p>
                </div>
                <span>{new Date(log.created_at).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminPanel;
