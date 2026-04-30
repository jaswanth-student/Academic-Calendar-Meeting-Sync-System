import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import "./Dashboard.css";

function Dashboard() {
  const navigate = useNavigate();
  const username = localStorage.getItem("username") || "";
  const role = localStorage.getItem("role") || "student";

  const [events, setEvents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [userCount, setUserCount] = useState(0);
  const [activeSection, setActiveSection] = useState("upcoming");

  useEffect(() => {
    if (!localStorage.getItem("loggedIn")) {
      navigate("/");
      return;
    }
    fetchData();
  }, [navigate]);

  const fetchData = async () => {
    const [eventsRes, meetingsRes, notificationsRes] = await Promise.all([
      fetch(`http://localhost:5001/events/${username}`),
      fetch(`http://localhost:5001/meetings/${username}`),
      fetch(`http://localhost:5001/notifications/${username}`)
    ]);

    const eventsJson = await eventsRes.json();
    const meetingsJson = await meetingsRes.json();
    const notificationsJson = await notificationsRes.json();

    setEvents(eventsJson);
    setMeetings(meetingsJson);
    setNotifications(notificationsJson);

    if (role === "admin") {
      const usersRes = await fetch("http://localhost:5001/users");
      const usersJson = await usersRes.json();
      setUserCount(usersJson.length);
    }
  };

  const today = new Date().toISOString().slice(0, 10);
  const nextWeek = new Date();
  nextWeek.setDate(nextWeek.getDate() + 7);
  const nextWeekDate = nextWeek.toISOString().slice(0, 10);

  const todaysEvents = events.filter((event) => event.date === today);
  const todaysMeetings = meetings.filter((meeting) => meeting.date === today);
  const upcomingEvents = events
    .filter((event) => event.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  const parseTimeToMinutes = (time) => {
    if (!time) return null;
    const [hours, minutes] = time.split(":").map(Number);
    if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
    return hours * 60 + minutes;
  };

  const timedEvents = events
    .filter((event) => event.date && event.time)
    .map((event) => {
      const startMinutes = parseTimeToMinutes(event.time);
      const durationMinutes = Number(event.duration) || 60;
      return {
        ...event,
        startMinutes,
        endMinutes: startMinutes !== null ? startMinutes + durationMinutes : null
      };
    })
    .filter((event) => event.startMinutes !== null && event.endMinutes !== null);

  const overlaps = (a, b) => {
    if (a.date !== b.date) return false;
    return a.startMinutes < b.endMinutes && b.startMinutes < a.endMinutes;
  };

  const eventById = Object.fromEntries(timedEvents.map((event) => [event.id, event]));
  const adjacency = timedEvents.reduce((acc, event) => {
    acc[event.id] = new Set();
    return acc;
  }, {});

  for (let i = 0; i < timedEvents.length; i += 1) {
    for (let j = i + 1; j < timedEvents.length; j += 1) {
      const first = timedEvents[i];
      const second = timedEvents[j];
      if (overlaps(first, second)) {
        adjacency[first.id].add(second.id);
        adjacency[second.id].add(first.id);
      }
    }
  }

  const conflictGroups = [];
  const visitedConflictIds = new Set();

  timedEvents.forEach((event) => {
    if (visitedConflictIds.has(event.id) || adjacency[event.id].size === 0) return;
    const group = [];
    const stack = [event.id];

    while (stack.length) {
      const currentId = stack.pop();
      if (visitedConflictIds.has(currentId)) continue;
      visitedConflictIds.add(currentId);
      group.push(eventById[currentId]);
      adjacency[currentId].forEach((neighborId) => {
        if (!visitedConflictIds.has(neighborId)) {
          stack.push(neighborId);
        }
      });
    }

    conflictGroups.push(group);
  });

  const conflictCount = conflictGroups.reduce((sum, group) => sum + group.length, 0);

  const busyFlaggedCount = events.filter((event, index, self) => self.filter((e) => e.date === event.date).length > 1).length;
  const busyDates = Array.from(
    new Set(
      events
        .filter((event, index, self) => self.filter((e) => e.date === event.date).length > 1)
        .map((event) => event.date)
    )
  );

  const upcomingAssignments = events.filter((event) => event.type === "Assignment" && event.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const upcomingExams = events.filter((event) => event.type === "Exam" && event.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const pendingTasks = events.filter((event) => event.status === "pending");
  const dueSoonTasks = events
    .filter((event) => event.date >= today && event.date <= nextWeekDate && event.status !== "pending")
    .sort((a, b) => a.date.localeCompare(b.date));

  const totalItems = events.length + meetings.length;

  const handleLogout = () => {
    localStorage.clear();
    navigate("/");
  };

  const roleTitle = role === "student" ? "Student Dashboard" : role === "faculty" ? "Faculty Dashboard" : "Admin Dashboard";
  const roleSubtitle =
    role === "student"
      ? "Personal student schedule, tasks, and alerts."
      : role === "faculty"
      ? "Your teaching schedule, approvals, and classroom agenda."
      : "Admin overview with approvals, site activity, and system status.";

  return (
    <div className="dashboard">
      <div className="sidebar">
        <h2>Academic System</h2>
        <ul>
          <NavLink to="/dashboard" className="nav-item">
            <li>Dashboard</li>
          </NavLink>
          <NavLink to="/calendar" className="nav-item">
            <li>Academic Calendar</li>
          </NavLink>
          <NavLink to="/meeting" className="nav-item">
            <li>Meetings</li>
          </NavLink>
          <NavLink to="/notifications" className="nav-item">
            <li>Notifications</li>
          </NavLink>
          {role === "admin" && (
            <>
              <NavLink to="/admin" className="nav-item">
                <li>Admin</li>
              </NavLink>
              <NavLink to="/users" className="nav-item">
                <li>Users</li>
              </NavLink>
            </>
          )}
        </ul>
      </div>

      <div className="main-content">
        <div className="topbar">
          <div>
            <h1>{roleTitle}</h1>
            <p>{roleSubtitle}</p>
          </div>
          <div className="user-info">
            <span>{username}</span>
            <button className="admin-btn" onClick={handleLogout}>Logout</button>
          </div>
        </div>

        <div className="dashboard-stats">
          <div className="stat-box">
            <span>Total schedule items</span>
            <strong>{totalItems}</strong>
          </div>
          <div className="stat-box">
            <span>Pending tasks</span>
            <strong>{pendingTasks.length}</strong>
          </div>
          <div className="stat-box">
            <span>Conflicts detected</span>
            <strong>{conflictCount}</strong>
          </div>
          <div className="stat-box">
            <span>{role === "admin" ? "Users in system" : "Meetings today"}</span>
            <strong>{role === "admin" ? userCount : todaysMeetings.length}</strong>
          </div>
        </div>

        <div className="card-container">
          <div
            className={`card clickable${activeSection === "upcoming" ? " active" : ""}`}
            onClick={() => setActiveSection("upcoming")}
          >
            <h3>Upcoming Events</h3>
            <p>{events.length} scheduled</p>
          </div>
          <div
            className={`card clickable${activeSection === "tasks" ? " active" : ""}`}
            onClick={() => setActiveSection("tasks")}
          >
            <h3>Pending Approvals</h3>
            <p>{pendingTasks.length} items</p>
          </div>
          <div
            className={`card clickable${activeSection === "today" ? " active" : ""}`}
            onClick={() => setActiveSection("today")}
          >
            <h3>Meetings Today</h3>
            <p>{todaysMeetings.length} meetings</p>
          </div>
          <div
            className={`card clickable${activeSection === "notifications" ? " active" : ""}`}
            onClick={() => setActiveSection("notifications")}
          >
            <h3>Notifications</h3>
            <p>{notifications.length} alerts</p>
          </div>
          <div
            className={`card clickable${activeSection === "conflicts" ? " active" : ""}`}
            onClick={() => setActiveSection("conflicts")}
          >
            <h3>Conflicts</h3>
            <p>{conflictCount} items</p>
          </div>
          <div
            className={`card clickable${activeSection === "assignments" ? " active" : ""}`}
            onClick={() => setActiveSection("assignments")}
          >
            <h3>Assignments</h3>
            <p>{upcomingAssignments.length} upcoming</p>
          </div>
          <div
            className={`card clickable${activeSection === "exams" ? " active" : ""}`}
            onClick={() => setActiveSection("exams")}
          >
            <h3>Exams</h3>
            <p>{upcomingExams.length} upcoming</p>
          </div>
        </div>

        <div className="detail-panel">
          {activeSection === "upcoming" && (
            <>
              <h3>Upcoming Events</h3>
              {upcomingEvents.length === 0 ? (
                <p>No upcoming events scheduled.</p>
              ) : (
                upcomingEvents.slice(0, 5).map((event) => (
                  <div key={event.id} className="list-item">
                    <strong>{event.text}</strong>
                    <p>{event.date} {event.time ? `at ${event.time}` : ""}</p>
                    {event.course && <p>Course: {event.course}</p>}
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "tasks" && (
            <>
              <h3>Pending Approvals</h3>
              {pendingTasks.length === 0 && dueSoonTasks.length === 0 ? (
                <p>No pending tasks at the moment.</p>
              ) : (
                <>
                  {pendingTasks.length > 0 && (
                    <>
                      <h4>Awaiting approval</h4>
                      {pendingTasks.map((task) => (
                        <div key={task.id} className="list-item">
                          <strong>{task.text}</strong>
                          <p>{task.date} {task.time ? `at ${task.time}` : ""}</p>
                          <p>Status: {task.status}</p>
                          {task.username && <p>Owner: {task.username}</p>}
                        </div>
                      ))}
                    </>
                  )}
                  {dueSoonTasks.length > 0 && (
                    <>
                      <h4>Due soon</h4>
                      {dueSoonTasks.map((task) => (
                        <div key={`${task.id}-${task.date}`} className="list-item">
                          <strong>{task.text}</strong>
                          <p>{task.date} {task.time ? `at ${task.time}` : ""}</p>
                          {task.type && <p>Type: {task.type}</p>}
                        </div>
                      ))}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {activeSection === "today" && (
            <>
              <h3>Today's Meetings</h3>
              {todaysMeetings.length === 0 ? (
                <p>No meetings today.</p>
              ) : (
                todaysMeetings.map((meeting) => (
                  <div key={meeting.id} className="list-item">
                    <strong>{meeting.title}</strong>
                    <p>{meeting.time}</p>
                    {meeting.participants && <p>Participants: {meeting.participants}</p>}
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "notifications" && (
            <>
              <h3>Notifications</h3>
              {notifications.length === 0 ? (
                <p>No alerts yet.</p>
              ) : (
                notifications.slice(0, 6).map((notification) => (
                  <div key={notification.id} className="list-item">
                    {notification.message}
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "conflicts" && (
            <>
              <h3>Conflict Alerts</h3>
              {conflictGroups.length === 0 ? (
                <p>No schedule conflicts detected.</p>
              ) : (
                conflictGroups.map((group, index) => (
                  <div key={`group-${index}`} className="list-item">
                    <strong>{group[0].date}</strong>
                    <p>{group.length} overlapping items</p>
                    {group.sort((a, b) => a.startMinutes - b.startMinutes).map((event) => {
                      const clashes = group
                        .filter((other) => other.id !== event.id && overlaps(event, other))
                        .map((other) => `${other.text} (${other.time})`)
                        .join(", ");

                      return (
                        <div key={event.id} style={{ marginTop: 10, paddingLeft: 12 }}>
                          <strong>{event.text}</strong>
                          <p>{event.time} – {event.duration || 60} mins</p>
                          <p style={{ marginTop: 4, color: "#475569" }}>
                            Clashing with: {clashes || "None"}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "busy" && (
            <>
              <h3>Busy Days</h3>
              {busyDates.length === 0 ? (
                <p>No busy days found.</p>
              ) : (
                busyDates.map((date) => (
                  <div key={date} className="list-item">
                    <strong>{date}</strong>
                    <p>{events.filter((event) => event.date === date).length} items</p>
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "assignments" && (
            <>
              <h3>Upcoming Assignments</h3>
              {upcomingAssignments.length === 0 ? (
                <p>No assignments coming up.</p>
              ) : (
                upcomingAssignments.map((event) => (
                  <div key={event.id} className="list-item">
                    <strong>{event.text}</strong>
                    <p>{event.date} {event.time ? `at ${event.time}` : ""}</p>
                    {event.course && <p>Course: {event.course}</p>}
                  </div>
                ))
              )}
            </>
          )}
          {activeSection === "exams" && (
            <>
              <h3>Upcoming Exams</h3>
              {upcomingExams.length === 0 ? (
                <p>No exams coming up.</p>
              ) : (
                upcomingExams.map((event) => (
                  <div key={event.id} className="list-item">
                    <strong>{event.text}</strong>
                    <p>{event.date} {event.time ? `at ${event.time}` : ""}</p>
                    {event.course && <p>Course: {event.course}</p>}
                  </div>
                ))
              )}
            </>
          )}
        </div>

        <div className="dashboard-grid">
          <div className="card large">
            <h3>Today's Schedule</h3>
            {todaysEvents.length === 0 && todaysMeetings.length === 0 ? (
              <p>No items for today.</p>
            ) : (
              <div>
                {todaysMeetings.map((meeting) => (
                  <div key={meeting.id} className="list-item">
                    <strong>{meeting.title}</strong> at {meeting.time}
                    {meeting.participants && <p>Participants: {meeting.participants}</p>}
                  </div>
                ))}
                {todaysEvents.map((event) => (
                  <div key={event.id} className="list-item">
                    {event.text} {event.time ? `at ${event.time}` : ""}
                    {event.course && <p>Course: {event.course}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h3>Recent Activity</h3>
            {notifications.slice(0, 6).map((notification) => (
              <div key={notification.id} className="list-item">
                {notification.message}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
