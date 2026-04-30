const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

const dataFilePath = path.join(__dirname, "data.json");

function loadData() {
  if (!fs.existsSync(dataFilePath)) {
    return {
      events: [],
      meetings: [],
      notifications: [],
      users: [
        {
          id: 1,
          username: "admin",
          password: "admin",
          role: "admin"
        }
      ],
      semester: {
        start: null,
        end: null,
        holidays: []
      }
    };
  }

  try {
    const raw = fs.readFileSync(dataFilePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    console.error("Failed to parse data.json", error);
    return {
      events: [],
      meetings: [],
      notifications: [],
      users: [
        {
          id: 1,
          username: "admin",
          password: "admin",
          role: "admin"
        }
      ],
      semester: {
        start: null,
        end: null,
        holidays: []
      },
      logs: []
    };
  }
}

function saveData(data) {
  fs.writeFileSync(dataFilePath, JSON.stringify(data, null, 2));
}

function nextId(items) {
  if (!Array.isArray(items) || items.length === 0) return 1;
  return Math.max(...items.map((item) => Number(item.id) || 0)) + 1;
}

function createNotification(data, username, message) {
  const notification = {
    id: nextId(data.notifications),
    username,
    message,
    created_at: new Date().toISOString()
  };

  data.notifications.push(notification);
  saveData(data);
  return notification;
}

function getUserRole(username) {
  const data = loadData();
  const user = (data.users || []).find((u) => u.username === username);
  return user ? user.role : null;
}

function createLog(data, action, username, details) {
  const log = {
    id: nextId(data.logs),
    action,
    username: username || "system",
    details: details || "",
    created_at: new Date().toISOString()
  };

  data.logs = data.logs || [];
  data.logs.push(log);
  saveData(data);
  return log;
}

function hasConflict(item, existingItems) {
  if (!item.date || !item.time) return false;
  return existingItems.some((existing) => {
    if (existing.id === item.id) return false;
    return existing.date === item.date && existing.time === item.time;
  });
}

function toICSDate(date, time) {
  if (!date) return "";
  const datePart = date.replace(/-/g, "");
  if (!time) {
    return `${datePart}T000000`;
  }
  const timePart = time.replace(/:/g, "");
  return `${datePart}T${timePart}00`;
}

app.get("/check", (req, res) => {
  res.send("OK WORKING");
});

app.post("/login", (req, res) => {
  const username = req.body.username?.toString().trim();
  const password = req.body.password?.toString().trim();

  if (!username || !password) {
    return res.json({ success: false, error: "Username and password are required." });
  }

  const data = loadData();
  const user = (data.users || []).find(
    (u) => u.username === username && u.password === password
  );

  if (user) {
    createLog(data, "Login", username, `User logged in as ${user.role}`);
    res.json({ success: true, username: user.username, role: user.role });
  } else {
    res.json({ success: false, error: "Invalid username or password." });
  }
});

app.get("/users", (req, res) => {
  const data = loadData();
  res.json(data.users || []);
});

app.post("/users", (req, res) => {
  const { username, password, role } = req.body;
  const data = loadData();

  if (!username || !password || !role) {
    return res.status(400).json({ error: "Username, password, and role are required." });
  }

  if (data.users.some((user) => user.username === username)) {
    return res.status(400).json({ error: "A user with that username already exists." });
  }

  const user = {
    id: nextId(data.users),
    username,
    password,
    role
  };

  data.users.push(user);
  saveData(data);
  createLog(data, "Create User", username, `Created account with role ${role}`);
  res.json(user);
});

app.put("/user/:id", (req, res) => {
  const data = loadData();
  const user = data.users.find((u) => u.id === Number(req.params.id));

  if (!user) {
    return res.status(404).json({ error: "User not found." });
  }

  const { username, password, role } = req.body;
  if (username) user.username = username;
  if (password) user.password = password;
  if (role) user.role = role;

  saveData(data);
  createLog(data, "Update User", user.username, `Updated user to role ${user.role}`);
  res.json(user);
});

app.delete("/user/:id", (req, res) => {
  const data = loadData();
  const deletedUser = data.users.find((u) => u.id === Number(req.params.id));
  data.users = data.users.filter((u) => u.id !== Number(req.params.id));
  saveData(data);
  if (deletedUser) {
    createLog(data, "Delete User", deletedUser.username, `Deleted user with role ${deletedUser.role}`);
  }
  res.json({ success: true });
});

app.get("/semester", (req, res) => {
  const data = loadData();
  res.json(data.semester || { start: null, end: null, holidays: [] });
});

app.post("/semester", (req, res) => {
  const data = loadData();
  const { start, end, holidays } = req.body;

  data.semester = {
    start: start || data.semester.start,
    end: end || data.semester.end,
    holidays: Array.isArray(holidays) ? holidays : data.semester.holidays || []
  };

  saveData(data);
  createLog(data, "Semester Update", "system", `Semester dates set to ${data.semester.start} - ${data.semester.end}`);
  res.json(data.semester);
});

app.post("/semester/holiday", (req, res) => {
  const { date, label } = req.body;
  if (!date || !label) {
    return res.status(400).json({ error: "Holiday date and label are required." });
  }

  const data = loadData();
  const holiday = {
    id: nextId(data.semester.holidays || []),
    date,
    label
  };

  data.semester.holidays = data.semester.holidays || [];
  data.semester.holidays.push(holiday);
  saveData(data);

  createNotification(data, "system", `Holiday added: ${label} (${date})`);
  createLog(data, "Add Holiday", "system", `Holiday added: ${label} on ${date}`);

  res.json(holiday);
});

app.put("/semester/holiday/:id", (req, res) => {
  const { date, label } = req.body;
  if (!date || !label) {
    return res.status(400).json({ error: "Holiday date and label are required." });
  }

  const data = loadData();
  data.semester.holidays = data.semester.holidays || [];
  const holiday = data.semester.holidays.find((h) => Number(h.id) === Number(req.params.id));

  if (!holiday) {
    return res.status(404).json({ error: "Holiday not found." });
  }

  const oldLabel = holiday.label;
  const oldDate = holiday.date;

  holiday.date = date;
  holiday.label = label;
  saveData(data);

  createNotification(data, "system", `Holiday updated: ${label} (${date})`);
  createLog(data, "Update Holiday", "system", `Updated holiday ${oldLabel} (${oldDate}) to ${label} (${date})`);

  res.json(holiday);
});

app.delete("/semester/holiday/:id", (req, res) => {
  const data = loadData();
  data.semester.holidays = data.semester.holidays || [];
  const holidayIndex = data.semester.holidays.findIndex((h) => Number(h.id) === Number(req.params.id));

  if (holidayIndex === -1) {
    return res.status(404).json({ error: "Holiday not found." });
  }

  const [deletedHoliday] = data.semester.holidays.splice(holidayIndex, 1);
  saveData(data);

  createNotification(data, "system", `Holiday deleted: ${deletedHoliday.label} (${deletedHoliday.date})`);
  createLog(data, "Delete Holiday", "system", `Deleted holiday ${deletedHoliday.label} on ${deletedHoliday.date}`);

  res.json({ success: true });
});

app.get("/events", (req, res) => {
  const data = loadData();
  res.json(data.events || []);
});

app.get("/events/:username", (req, res) => {
  const data = loadData();
  const username = req.params.username;
  const role = getUserRole(username);
  const events = data.events.filter((event) => {
    if (role === "admin") return true;
    if (event.username === username) return true;
    const status = event.status || "approved";
    const audience = event.audience || "all";
    const visibleToRole = audience === "all" || audience === role;
    return status === "approved" && visibleToRole;
  });
  const enrichedEvents = events.map((event) => {
    const creator = data.users.find((user) => user.username === event.username);
    return {
      ...event,
      creatorRole: creator ? creator.role : "unknown"
    };
  });
  res.json(enrichedEvents);
});

app.get("/events/pending", (req, res) => {
  const data = loadData();
  const pendingEvents = (data.events || []).filter((event) => event.status === "pending");
  res.json(pendingEvents);
});

app.post("/add-event", (req, res) => {
  const { date, text, username, time, type, recurrence, duration, course, description, audience } = req.body;
  const data = loadData();
  const role = getUserRole(username);
  const status = role === "faculty" ? "pending" : "approved";

  const event = {
    id: nextId(data.events),
    date,
    text,
    username,
    time: time || "",
    type: type || "Class",
    course: course || "",
    description: description || "",
    recurrence: recurrence || "none",
    duration: duration || 60,
    audience: audience || "all",
    status,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const conflict = hasConflict(event, data.events);
  data.events.push(event);
  saveData(data);

  if (status === "pending") {
    createNotification(data, username, `Event submitted for approval: ${text} on ${date}`);
    createLog(data, "Submit Event", username, `Submitted event ${text} for approval`);
  } else {
    createNotification(data, username, `Event created: ${text} on ${date}`);
    createLog(data, "Create Event", username, `Created event ${text}`);
  }

  if (conflict) {
    createNotification(
      data,
      username,
      `Conflict detected for ${text} at ${time} on ${date}`
    );
    createLog(data, "Event Conflict", username, `Conflict for event ${text} on ${date} ${time}`);
  }

  res.json({ event, conflict });
});

app.put("/event/:id", (req, res) => {
  const data = loadData();
  const event = data.events.find((e) => e.id === Number(req.params.id));

  if (!event) {
    return res.status(404).json({ error: "Event not found." });
  }

  const { text, date, time, type, recurrence, duration, course, description, status, audience } = req.body;
  if (text) event.text = text;
  if (date) event.date = date;
  if (time !== undefined) event.time = time;
  if (type) event.type = type;
  if (course !== undefined) event.course = course;
  if (description !== undefined) event.description = description;
  if (recurrence) event.recurrence = recurrence;
  if (duration !== undefined) event.duration = duration;
  if (status) event.status = status;
  if (audience) event.audience = audience;
  event.updated_at = new Date().toISOString();

  const conflict = hasConflict(event, data.events);
  saveData(data);

  createNotification(data, event.username, `Event updated: ${event.text}`);
  createLog(data, "Update Event", event.username, `Updated event ${event.text} (status: ${event.status || "approved"})`);
  if (conflict) {
    createNotification(
      data,
      event.username,
      `Conflict detected after update: ${event.text} at ${event.time} on ${event.date}`
    );
    createLog(data, "Event Conflict", event.username, `Conflict after update for ${event.text}`);
  }

  res.json({ event, conflict });
});

app.delete("/event/:id", (req, res) => {
  const data = loadData();
  const event = data.events.find((e) => e.id === Number(req.params.id));
  data.events = data.events.filter((e) => e.id !== Number(req.params.id));
  saveData(data);

  if (event) {
    createNotification(data, event.username, `Event deleted: ${event.text}`);
    createLog(data, "Delete Event", event.username, `Deleted event ${event.text}`);
  }

  res.json({ success: true });
});

app.post("/event/:id/approve", (req, res) => {
  const data = loadData();
  const event = data.events.find((e) => e.id === Number(req.params.id));
  if (!event) return res.status(404).json({ error: "Event not found." });
  event.status = "approved";
  event.updated_at = new Date().toISOString();
  saveData(data);
  createNotification(data, event.username, `Event approved: ${event.text}`);
  createLog(data, "Approve Event", event.username, `Approved event ${event.text}`);
  res.json({ event });
});

app.post("/event/:id/reject", (req, res) => {
  const data = loadData();
  const event = data.events.find((e) => e.id === Number(req.params.id));
  if (!event) return res.status(404).json({ error: "Event not found." });
  event.status = "rejected";
  event.updated_at = new Date().toISOString();
  saveData(data);
  createNotification(data, event.username, `Event rejected: ${event.text}`);
  createLog(data, "Reject Event", event.username, `Rejected event ${event.text}`);
  res.json({ event });
});

app.get("/meetings", (req, res) => {
  const data = loadData();
  res.json(data.meetings || []);
});

app.get("/meetings/:username", (req, res) => {
  const data = loadData();
  const username = req.params.username;
  const role = getUserRole(username);
  const meetings = data.meetings.filter((meeting) => {
    if (role === "admin") return true;
    if (meeting.username === username) return true;
    const audience = meeting.audience || "all";
    return audience === "all" || audience === role;
  });
  res.json(meetings);
});

app.post("/add-meeting", (req, res) => {
  const { title, description, date, time, username, participants, meeting_link, course, audience } = req.body;
  const data = loadData();

  const meeting = {
    id: nextId(data.meetings),
    title,
    description: description || "",
    date,
    time,
    username,
    participants: participants || "",
    meeting_link: meeting_link || "",
    course: course || "",
    audience: audience || "all",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };

  const conflict = hasConflict(meeting, data.meetings);
  data.meetings.push(meeting);
  saveData(data);

  createNotification(data, username, `Meeting scheduled: ${title} on ${date} ${time}`);
  createLog(data, "Create Meeting", username, `Scheduled meeting ${title} on ${date} ${time}`);
  if (conflict) {
    createNotification(
      data,
      username,
      `Conflict detected for meeting ${title} at ${time} on ${date}`
    );
    createLog(data, "Meeting Conflict", username, `Conflict for meeting ${title} on ${date} ${time}`);
  }

  res.json({ meeting, conflict });
});

app.put("/meeting/:id", (req, res) => {
  const data = loadData();
  const meeting = data.meetings.find((m) => m.id === Number(req.params.id));

  if (!meeting) {
    return res.status(404).json({ error: "Meeting not found." });
  }

  const { title, description, date, time, participants, meeting_link, course, audience } = req.body;
  if (title) meeting.title = title;
  if (description) meeting.description = description;
  if (date) meeting.date = date;
  if (time !== undefined) meeting.time = time;
  if (participants !== undefined) meeting.participants = participants;
  if (meeting_link !== undefined) meeting.meeting_link = meeting_link;
  if (course !== undefined) meeting.course = course;
  if (audience) meeting.audience = audience;
  meeting.updated_at = new Date().toISOString();

  const conflict = hasConflict(meeting, data.meetings);
  saveData(data);

  createNotification(data, meeting.username, `Meeting updated: ${meeting.title}`);
  createLog(data, "Update Meeting", meeting.username, `Updated meeting ${meeting.title}`);
  if (conflict) {
    createNotification(
      data,
      meeting.username,
      `Meeting conflict after update: ${meeting.title} at ${meeting.time} on ${meeting.date}`
    );
    createLog(data, "Meeting Conflict", meeting.username, `Conflict after update for meeting ${meeting.title}`);
  }

  res.json({ meeting, conflict });
});

app.delete("/meeting/:id", (req, res) => {
  const data = loadData();
  const meeting = data.meetings.find((m) => m.id === Number(req.params.id));
  data.meetings = data.meetings.filter((m) => m.id !== Number(req.params.id));
  saveData(data);

  if (meeting) {
    createNotification(data, meeting.username, `Meeting cancelled: ${meeting.title}`);
    createLog(data, "Delete Meeting", meeting.username, `Cancelled meeting ${meeting.title}`);
  }

  res.json({ success: true });
});

app.get("/notifications/:username", (req, res) => {
  const data = loadData();
  const username = req.params.username;
  const notifications = data.notifications
    .filter((n) => n.username === username || n.username === "system")
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  res.json(notifications);
});

app.post("/announcement", (req, res) => {
  const { message, announceTo } = req.body;
  if (!message) {
    return res.status(400).json({ error: "Announcement message is required." });
  }

  const data = loadData();
  const recipients = [];

  if (announceTo === "all") {
    recipients.push(...(data.users || []).map((u) => u.username));
  } else if (announceTo === "students") {
    recipients.push(...(data.users || []).filter((u) => u.role === "student").map((u) => u.username));
  } else if (announceTo === "faculty") {
    recipients.push(...(data.users || []).filter((u) => u.role === "faculty").map((u) => u.username));
  } else if (announceTo) {
    recipients.push(announceTo);
  }

  const uniqueRecipients = Array.from(new Set(recipients));
  uniqueRecipients.forEach((recipient) => createNotification(data, recipient, message));
  createLog(data, "Announcement", "system", `Sent announcement to ${announceTo}: ${message}`);

  res.json({ success: true });
});

app.get("/export", (req, res) => {
  const data = loadData();
  createLog(data, "Export Data", "system", "Exported full application data");
  res.json(data);
});

app.get("/reports/summary", (req, res) => {
  const data = loadData();
  const users = data.users || [];
  const events = data.events || [];
  const meetings = data.meetings || [];
  const notifications = data.notifications || [];

  const eventTypeCounts = events.reduce((acc, event) => {
    const type = event.type || "Other";
    acc[type] = (acc[type] || 0) + 1;
    return acc;
  }, {});

  const statusCounts = events.reduce((acc, event) => {
    const status = event.status || "approved";
    acc[status] = (acc[status] || 0) + 1;
    return acc;
  }, {});

  res.json({
    userCount: users.length,
    eventCount: events.length,
    meetingCount: meetings.length,
    notificationCount: notifications.length,
    pendingEvents: statusCounts.pending || 0,
    approvedEvents: statusCounts.approved || 0,
    rejectedEvents: statusCounts.rejected || 0,
    eventTypeCounts,
    totalLogs: (data.logs || []).length
  });
});

app.get("/logs", (req, res) => {
  const data = loadData();
  const logs = data.logs || [];
  res.json(logs.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)));
});

app.get("/export-ics", (req, res) => {
  const data = loadData();
  const items = [
    ...(data.events || []),
    ...(data.meetings || []).map((meeting) => ({
      id: meeting.id,
      date: meeting.date,
      time: meeting.time,
      text: meeting.title,
      description: meeting.description || meeting.participants || "",
      meeting_link: meeting.meeting_link || "",
      type: "Meeting"
    }))
  ];

  const events = items.map((item) => {
    const dtstart = toICSDate(item.date, item.time);
    const dtend = item.time ? toICSDate(item.date, item.time) : dtstart;
    const descriptionParts = [item.description || "", item.meeting_link ? `Join: ${item.meeting_link}` : ""].filter(Boolean);
    return [
      "BEGIN:VEVENT",
      `UID:${item.id}-${item.date}@academic-calendar`,
      `SUMMARY:${item.text}`,
      `DTSTART:${dtstart}`,
      `DTEND:${dtend}`,
      `DESCRIPTION:${descriptionParts.join("\\n")}`,
      "END:VEVENT"
    ].join("\r\n");
  });

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Academic Calendar//EN",
    ...events,
    "END:VCALENDAR"
  ].join("\r\n");

  res.setHeader("Content-Type", "text/calendar;charset=utf-8");
  res.setHeader("Content-Disposition", "attachment; filename=academic-calendar.ics");
  res.send(icsContent);
});

app.post("/import", (req, res) => {
  const payload = req.body;
  if (!payload || typeof payload !== "object") {
    return res.status(400).json({ error: "Valid JSON import payload required." });
  }

  const data = {
    events: Array.isArray(payload.events) ? payload.events : [],
    meetings: Array.isArray(payload.meetings) ? payload.meetings : [],
    notifications: Array.isArray(payload.notifications) ? payload.notifications : [],
    users: Array.isArray(payload.users)
      ? payload.users
      : [
          {
            id: 1,
            username: "admin",
            password: "admin",
            role: "admin"
          }
        ],
    semester:
      payload.semester && typeof payload.semester === "object"
        ? payload.semester
        : { start: null, end: null, holidays: [] },
    logs: Array.isArray(payload.logs) ? payload.logs : []
  };

  saveData(data);
  createLog(data, "Import Data", "system", "Imported backup payload into the system");
  res.json({ success: true });
});

app.post("/sync-external", (req, res) => {
  const data = loadData();
  createLog(data, "External Sync", "system", "External calendar/email sync requested");
  res.json({ success: true, message: "External sync feature is available in the next release." });
});

app.listen(5001, () => {
  console.log("Server running on port 5001");
});
