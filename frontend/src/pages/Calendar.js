import React, { useEffect, useState } from "react";
import Calendar from "react-calendar";
import "react-calendar/dist/Calendar.css";
import "./Calendar.css";

const eventTypes = ["Class", "Assignment", "Exam", "Workshop", "Reminder", "Holiday", "Meeting", "Other"];
const recurrenceOptions = [
  { value: "none", label: "None" },
  { value: "daily", label: "Daily" },
  { value: "weekly", label: "Weekly" },
  { value: "monthly", label: "Monthly" }
];

const toISODate = (value) => {
  if (!value) return "";
  if (typeof value === "string") {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }
  }
  const date = value instanceof Date ? value : new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const parseISO = (value) => {
  if (!value) return null;
  if (typeof value === "string") {
    const [year, month, day] = value.split("-").map(Number);
    if (year && month && day) {
      return new Date(year, month - 1, day);
    }
  }
  return new Date(value);
};

const addInterval = (date, recurrence) => {
  const next = new Date(date);
  if (recurrence === "daily") next.setDate(next.getDate() + 1);
  if (recurrence === "weekly") next.setDate(next.getDate() + 7);
  if (recurrence === "monthly") next.setMonth(next.getMonth() + 1);
  return next;
};

const getWeekDays = (activeDate) => {
  const date = new Date(activeDate);
  const start = new Date(date);
  start.setDate(start.getDate() - date.getDay());

  return Array.from({ length: 7 }, (_, idx) => {
    const day = new Date(start);
    day.setDate(start.getDate() + idx);
    return day;
  });
};

const expandRecurringEvents = (events, from, to) => {
  const expanded = [];
  const rangeStart = parseISO(from);
  const rangeEnd = parseISO(to);

  events.forEach((event) => {
    expanded.push(event);
    if (event.recurrence && event.recurrence !== "none") {
      let current = parseISO(event.date);
      let count = 0;

      while (count < 52) {
        current = addInterval(current, event.recurrence);
        if (current > rangeEnd) break;
        if (current >= rangeStart) {
          expanded.push({
            ...event,
            id: `${event.id}-${toISODate(current)}`,
            date: toISODate(current),
            isRecurring: true
          });
        }
        count += 1;
      }
    }
  });

  return expanded;
};

function AcademicCalendar() {
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [viewMode, setViewMode] = useState("month");
  const [events, setEvents] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [semester, setSemester] = useState({ holidays: [] });
  const [title, setTitle] = useState("");
  const [type, setType] = useState("Class");
  const [time, setTime] = useState("");
  const [course, setCourse] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState(60);
  const [recurrence, setRecurrence] = useState("none");
  const [audience, setAudience] = useState("all");
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState("");
  const [holidayMessage, setHolidayMessage] = useState("");
  const [holidayName, setHolidayName] = useState("");
  const [holidayDate, setHolidayDate] = useState("");
  const [editingHolidayId, setEditingHolidayId] = useState(null);
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const username = localStorage.getItem("username") || "guest";
  const role = localStorage.getItem("role") || "student";

  const loadEvents = async () => {
    const url = username && username !== "null" ? `http://localhost:5001/events/${username}` : "http://localhost:5001/events";
    const res = await fetch(url);
    const data = await res.json();
    setEvents(data || []);
  };

  const loadMeetings = async () => {
    const url = username && username !== "null" ? `http://localhost:5001/meetings/${username}` : "http://localhost:5001/meetings";
    const res = await fetch(url);
    const data = await res.json();
    setMeetings(data || []);
  };

  const loadSemester = async () => {
    const res = await fetch("http://localhost:5001/semester");
    const data = await res.json();
    setSemester({ holidays: data.holidays || [] });
  };

  useEffect(() => {
    loadEvents();
    loadMeetings();
    loadSemester();
    const stored = localStorage.getItem("calendarRemindersEnabled");
    setRemindersEnabled(stored !== "false");
  }, []);

  const selectedDateObj = selectedDate instanceof Date ? selectedDate : new Date(selectedDate || undefined);
  const monthStart = new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth(), 1);
  const monthEnd = new Date(selectedDateObj.getFullYear(), selectedDateObj.getMonth() + 1, 0);
  const visibleEvents = expandRecurringEvents(events, monthStart, monthEnd);
  const formattedMeetings = meetings.map((meeting) => ({
    ...meeting,
    text: meeting.title || "Meeting",
    type: "Meeting",
    date: toISODate(meeting.date)
  }));
  const holidayItems = semester.holidays.map((holiday) => ({
    id: `holiday-${holiday.id}`,
    date: holiday.date,
    text: holiday.label,
    type: "Holiday"
  }));

  const calendarItems = [...visibleEvents, ...formattedMeetings, ...holidayItems];
  const selectedISO = toISODate(selectedDateObj);

  const dayEvents = calendarItems
    .filter((item) => item.date === selectedISO)
    .sort((a, b) => (a.time || "").localeCompare(b.time || ""));

  const nonHolidayEvents = dayEvents;

  const weekDays = getWeekDays(selectedDate);
  const weekEvents = weekDays.map((day) => {
    const iso = toISODate(day);
    return {
      date: iso,
      label: day.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }),
      events: calendarItems.filter((item) => item.date === iso)
    };
  });

  const eventDates = calendarItems.reduce((map, item) => {
    map[item.date] = (map[item.date] || 0) + 1;
    return map;
  }, {});

  const busyDays = Object.keys(eventDates).filter((date) => eventDates[date] >= 2);

  const saveEvent = async () => {
    if (!title || !selectedISO) {
      setMessage("Please enter an event title and date.");
      return;
    }

    const payload = {
      date: selectedISO,
      text: title,
      username,
      role: localStorage.getItem("role") || "student",
      time,
      type,
      course,
      description,
      recurrence,
      duration
    };

    const url = editId ? `http://localhost:5001/event/${editId}` : "http://localhost:5001/add-event";
    const method = editId ? "PUT" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await res.json();
    setMessage(result.conflict ? "?? Event saved, but there is a conflict." : editId ? "Event updated." : "Event added.");
    setTitle("");
    setTime("");
    setCourse("");
    setDescription("");
    setType("Class");
    setRecurrence("none");
    setDuration(60);
    setEditId(null);
    loadEvents();
  };

  const getBaseId = (id) => {
    const stringId = String(id);
    const match = stringId.match(/^(\d+)/);
    return match ? Number(match[1]) : id;
  };

  const editHoliday = (holiday) => {
    setHolidayDate(holiday.date);
    setHolidayName(holiday.label);
    setEditingHolidayId(holiday.id);
    setHolidayMessage("");
  };

  const deleteHoliday = async (id) => {
    const response = await fetch(`http://localhost:5001/semester/holiday/${id}`, { method: "DELETE" });
    if (!response.ok) {
      const data = await response.json();
      setHolidayMessage(data.error || "Unable to delete holiday.");
      return;
    }
    setHolidayMessage("Holiday deleted.");
    loadSemester();
  };

  const removeItem = async (item) => {
    if (item.type === "Meeting") {
      await fetch(`http://localhost:5001/meeting/${getBaseId(item.id)}`, { method: "DELETE" });
      setMessage("Meeting deleted.");
      loadMeetings();
      loadEvents();
      return;
    }

    if (item.type === "Holiday") {
      setMessage("Holiday deletion is not supported from this view.");
      return;
    }

    await fetch(`http://localhost:5001/event/${getBaseId(item.id)}`, { method: "DELETE" });
    setMessage("Event deleted.");
    loadEvents();
  };

  const startEdit = (event) => {
    setEditId(event.id);
    setTitle(event.text);
    setType(event.type || "Class");
    setTime(event.time || "");
    setCourse(event.course || "");
    setDescription(event.description || "");
    setRecurrence(event.recurrence || "none");
    setDuration(event.duration || 60);
    setMessage("");
    setSelectedDate(parseISO(event.date) || new Date());
  };

  const addHoliday = async () => {
    if (!holidayDate || !holidayName) {
      setHolidayMessage("Please enter a holiday name and date.");
      return;
    }

    const url = editingHolidayId
      ? `http://localhost:5001/semester/holiday/${editingHolidayId}`
      : "http://localhost:5001/semester/holiday";
    const method = editingHolidayId ? "PUT" : "POST";

    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: holidayDate, label: holidayName })
    });

    if (!response.ok) {
      const data = await response.json();
      setHolidayMessage(data.error || "Unable to save holiday.");
      return;
    }

    setHolidayDate("");
    setHolidayName("");
    setEditingHolidayId(null);
    setHolidayMessage(editingHolidayId ? "Holiday updated." : "Holiday added.");
    loadSemester();
  };

  const exportData = async () => {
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

  const importData = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    await fetch("http://localhost:5001/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: text
    });
    setMessage("Calendar imported successfully.");
    loadEvents();
    loadSemester();
  };

  const toggleReminders = () => {
    localStorage.setItem("calendarRemindersEnabled", JSON.stringify(!remindersEnabled));
    setRemindersEnabled((prev) => !prev);
  };

  const formatMinutes = (minutes) => {
    const h = String(Math.floor(minutes / 60)).padStart(2, "0");
    const m = String(minutes % 60).padStart(2, "0");
    return `${h}:${m}`;
  };

  const freeSlots = () => {
    const sorted = dayEvents
      .filter((event) => event.time)
      .sort((a, b) => a.time.localeCompare(b.time));

    let cursor = 8 * 60;
    const suggestions = [];

    sorted.forEach((event) => {
      const [hour, minute] = event.time.split(":").map(Number);
      const start = hour * 60 + minute;
      if (start > cursor) {
        suggestions.push(`${formatMinutes(cursor)} - ${formatMinutes(start)}`);
      }
      cursor = Math.max(cursor, start + (event.duration || 60));
    });

    if (cursor < 18 * 60) {
      suggestions.push(`${formatMinutes(cursor)} - ${formatMinutes(18 * 60)}`);
    }
    return suggestions.length ? suggestions : ["No booked slots. All day is available."];
  };

  const tileClassName = ({ date, view }) => {
    if (view !== "month") return null;
    const iso = toISODate(date);
    if (semester.holidays.some((holiday) => holiday.date === iso)) return "holiday-tile";
    if (eventDates[iso] >= 2) return "busy-day";
    if (eventDates[iso]) return "event-day";
    return null;
  };

  const tileContent = ({ date, view }) => {
    if (view !== "month") return null;
    const iso = toISODate(date);
    const holiday = semester.holidays.find((holiday) => holiday.date === iso);
    const count = eventDates[iso] || 0;
    return (
      <>
        {holiday && <span className="holiday-dot" title={holiday.label}>H</span>}
        {count > 0 && <span className="day-dot">{count}</span>}
      </>
    );
  };

  return (
    <div className="calendar-container">
      <div className="calendar-header">
        <div>
          <h1>Academic Calendar</h1>
          <p>Manage semester dates, holidays, events, reminders, and schedule conflicts.</p>
        </div>
        <div className="calendar-actions">
          <button onClick={exportData}>Export Data</button>
          <label className="import-button">
            Import Data
            <input type="file" accept="application/json" onChange={importData} hidden />
          </label>
          <button onClick={loadEvents}>Refresh</button>
        </div>
      </div>

      <div className="calendar-toolbar">
        <button className={viewMode === "month" ? "active" : ""} onClick={() => setViewMode("month")}>Month View</button>
        <button className={viewMode === "week" ? "active" : ""} onClick={() => setViewMode("week")}>Week View</button>
        <button className={viewMode === "day" ? "active" : ""} onClick={() => setViewMode("day")}>Day View</button>
        <button className={remindersEnabled ? "active" : ""} onClick={toggleReminders}>
          {remindersEnabled ? "Notifications On" : "Notifications Off"}
        </button>
      </div>

      <div className="calendar-layout">
        <div className="calendar-panel">
          {viewMode === "month" ? (
            <Calendar
              onChange={(date) => {
                setSelectedDate(date);
              }}
              onClickDay={(date) => {
                setSelectedDate(date);
                setViewMode("day");
              }}
              value={selectedDateObj}
              tileContent={tileContent}
              tileClassName={tileClassName}
            />
          ) : viewMode === "week" ? (
            <div className="week-view">
              {weekEvents.map((day) => (
                <div key={day.date} className="week-day-card">
                  <h4>{day.label}</h4>
                  {day.events.length === 0 ? (
                    <p className="empty">No events</p>
                  ) : (
                    day.events.map((event) => (
                      <div key={event.id} className="week-event-card">
                        <strong>{event.text}</strong>
                        <span>{event.time || "Any time"}</span>
                      </div>
                    ))
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="day-view">
              <h3>{new Date(selectedDateObj).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</h3>
              {dayEvents.length === 0 ? (
                <p className="empty">No events scheduled today.</p>
              ) : (
                dayEvents.map((event) => (
                  <div key={event.id} className="day-event-card">
                    <div>
                      <strong>{event.text}</strong>
                      <p>{event.type} � {event.time || "All day"}</p>
                    </div>
                    <button onClick={() => startEdit(event)}>Edit</button>
                  </div>
                ))
              )}
              <div className="free-slot-box">
                <h4>Suggested Free Slots</h4>
                {freeSlots().map((slot, idx) => (
                  <p key={idx}>{slot}</p>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="event-panel">
          <div className="holiday-panel">
            <h2>Holidays</h2>
            {role !== "admin" && (
              <p className="holiday-note">Admin users can edit or delete holidays here. Log in as an administrator to manage holidays.</p>
            )}
            <div className="holiday-form">
              <h3>{editingHolidayId ? "Edit Holiday" : "Add Holiday"}</h3>
              <input
                type="date"
                value={holidayDate}
                onChange={(e) => setHolidayDate(e.target.value)}
              />
              <input
                type="text"
                value={holidayName}
                onChange={(e) => setHolidayName(e.target.value)}
                placeholder="Holiday name"
              />
              <button className="small-button" onClick={addHoliday}>
                {editingHolidayId ? "Update Holiday" : "Add Holiday"}
              </button>
              {holidayMessage && <p className="success-msg">{holidayMessage}</p>}
            </div>
            <div className="holiday-list">
              <h3>Holidays</h3>
              {semester.holidays.length === 0 ? (
                <p>No holidays set.</p>
              ) : (
                semester.holidays.map((holiday) => (
                  <div key={holiday.id} className="holiday-item">
                    <div>
                      <span>{holiday.label}</span>
                      <small>{holiday.date}</small>
                    </div>
                    {role === "admin" && (
                      <div className="holiday-actions">
                        <button onClick={() => editHoliday(holiday)}>Edit</button>
                        <button className="delete" onClick={() => deleteHoliday(holiday.id)}>Delete</button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="event-form">
            <h2>{editId ? "Update Event" : "Add Event"}</h2>
            <label>
              Date
              <input
                type="date"
                value={selectedISO}
                onChange={(e) => setSelectedDate(parseISO(e.target.value))}
              />
            </label>
            <input
              type="text"
              placeholder="Event title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <label>
              Type
              <select value={type} onChange={(e) => setType(e.target.value)}>
                {eventTypes.map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </label>
            <label>
              Time
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </label>
            <label>
              Duration
              <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={60}>60 mins</option>
                <option value={90}>90 mins</option>
                <option value={120}>120 mins</option>
              </select>
            </label>
            <label>
              Course
              <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="e.g. CS101" />
            </label>
            <label>
              Description
              <textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional notes" />
            </label>
            <label>
              Recurrence
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value)}>
                {recurrenceOptions.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>
            <button onClick={saveEvent}>{editId ? "Update Event" : "Save Event"}</button>
            {message && <p className="success-msg">{message}</p>}
          </div>

          <div className="event-list">
            <h3>Events on {new Date(selectedDateObj).toLocaleDateString()}</h3>
            {nonHolidayEvents.length === 0 ? (
              <p className="empty">No items for the selected day.</p>
            ) : (
              nonHolidayEvents.map((event) => (
                <div key={event.id} className="event-item">
                  <div>
                    <strong>{event.text}</strong>
                    <p>{event.type} {event.course ? `• ${event.course}` : ""} � {event.time || "Any time"}</p>
                    {event.description && <small>{event.description}</small>}
                    {event.status && event.status !== "approved" && (
                      <small>Status: {event.status.charAt(0).toUpperCase() + event.status.slice(1)}</small>
                    )}
                    {event.isRecurring && <small>Recurring</small>}
                  </div>
                  <div className="event-actions">
                    <button onClick={() => startEdit(event)}>Edit</button>
                    <button className="delete" onClick={() => removeItem(event)}>Delete</button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      <div className="calendar-summary">
        <div>
          <h3>Today's schedule</h3>
          <p>{dayEvents.length} event(s) scheduled.</p>
        </div>
        <div>
          <h3>Busy days</h3>
          <p>{busyDays.length} days with two or more events.</p>
        </div>
      </div>
    </div>
  );
}

export default AcademicCalendar;
