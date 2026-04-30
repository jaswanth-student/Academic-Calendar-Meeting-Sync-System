import React, { useEffect, useState } from "react";
import "./Meetings.css";

function Meetings() {
  const [meetings, setMeetings] = useState([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [participants, setParticipants] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [course, setCourse] = useState("");
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState("");

  const username = localStorage.getItem("username") || "guest";

  const fetchMeetings = async () => {
    const res = await fetch(`http://localhost:5001/meetings/${username}`);
    const data = await res.json();
    setMeetings(data || []);
  };

  useEffect(() => {
    fetchMeetings();
  }, []);

  const saveMeeting = async () => {
    if (!title || !date || !time) {
      setMessage("Please fill in title, date, and time.");
      return;
    }

    const payload = {
      title,
      description,
      date,
      time,
      username,
      participants,
      meeting_link: meetingLink,
      course
    };

    const url = editId ? `http://localhost:5001/meeting/${editId}` : "http://localhost:5001/add-meeting";
    const method = editId ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const result = await res.json();

    setMessage(result.conflict ? "?? Meeting saved; potential schedule conflict." : editId ? "Meeting updated." : "Meeting scheduled.");
    setTitle("");
    setDescription("");
    setDate("");
    setTime("");
    setParticipants("");
    setMeetingLink("");
    setCourse("");
    setEditId(null);
    fetchMeetings();
  };

  const editMeeting = (meeting) => {
    setTitle(meeting.title);
    setDescription(meeting.description);
    setDate(meeting.date);
    setTime(meeting.time);
    setParticipants(meeting.participants || "");
    setMeetingLink(meeting.meeting_link || "");
    setCourse(meeting.course || "");
    setEditId(meeting.id);
    setMessage("");
  };

  const deleteMeeting = async (id) => {
    await fetch(`http://localhost:5001/meeting/${id}`, { method: "DELETE" });
    setMessage("Meeting removed.");
    fetchMeetings();
  };

  const upcomingCount = meetings.filter((m) => new Date(`${m.date}T${m.time}`) >= new Date()).length;
  const nextMeeting = meetings
    .filter((m) => new Date(`${m.date}T${m.time}`) >= new Date())
    .sort((a, b) => new Date(`${a.date}T${a.time}`) - new Date(`${b.date}T${b.time}`))[0];

  return (
    <div className="meetings-container">
      <div className="meetings-header">
        <div>
          <h1>Meetings</h1>
          <p>Schedule, update, and cancel meetings with faculty or students.</p>
        </div>
        <div className="meeting-summary">
          <div>
            <h4>{meetings.length}</h4>
            <p>All meetings</p>
          </div>
          <div>
            <h4>{upcomingCount}</h4>
            <p>Upcoming</p>
          </div>
          <div>
            <h4>{nextMeeting ? `${nextMeeting.date} ${nextMeeting.time}` : "�"}</h4>
            <p>Next meeting</p>
          </div>
        </div>
      </div>

      <div className="meetings-grid">
        <div className="meetings-form">
          <h2>{editId ? "Update Meeting" : "Schedule Meeting"}</h2>
          <input
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <input
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />
          <input
            placeholder="Participants (comma separated)"
            value={participants}
            onChange={(e) => setParticipants(e.target.value)}
          />
          <input
            placeholder="Course code (optional)"
            value={course}
            onChange={(e) => setCourse(e.target.value)}
          />
          <input
            placeholder="Meeting link (Zoom/Google Meet)"
            value={meetingLink}
            onChange={(e) => setMeetingLink(e.target.value)}
          />
          <button onClick={saveMeeting}>{editId ? "Update Meeting" : "Add Meeting"}</button>
          {message && <p className="meeting-note">{message}</p>}
        </div>

        <div className="meeting-list">
          {meetings.length === 0 ? (
            <p className="empty">No meetings scheduled.</p>
          ) : (
            meetings.map((meeting) => (
              <div className="meeting-card" key={meeting.id}>
                <div>
                  <h3>{meeting.title}</h3>
                  <p>{meeting.description}</p>
                  <p>{meeting.date} � {meeting.time}</p>
                  {meeting.course && <p>Course: {meeting.course}</p>}
                  <p>{meeting.participants || "No participants listed"}</p>
                  {meeting.meeting_link && (
                    <p>
                      <a href={meeting.meeting_link} target="_blank" rel="noreferrer">
                        Join meeting
                      </a>
                    </p>
                  )}
                </div>
                <div className="actions">
                  <button onClick={() => editMeeting(meeting)}>Edit</button>
                  <button className="delete" onClick={() => deleteMeeting(meeting.id)}>Delete</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export default Meetings;
