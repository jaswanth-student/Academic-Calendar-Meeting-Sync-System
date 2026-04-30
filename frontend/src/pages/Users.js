import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Users.css";

function Users() {
  const navigate = useNavigate();
  const currentRole = localStorage.getItem("role") || "student";
  const [users, setUsers] = useState([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [editId, setEditId] = useState(null);
  const [message, setMessage] = useState("");

  const fetchUsers = async () => {
    try {
      const res = await fetch("http://localhost:5001/users");
      const data = await res.json();
      setUsers(data);
    } catch (error) {
      console.error("Failed to load users", error);
      setMessage("Unable to load users. Check backend connectivity.");
    }
  };

  useEffect(() => {
    if (currentRole !== "admin") {
      navigate("/dashboard");
      return;
    }
    fetchUsers();
  }, [currentRole, navigate]);

  const resetForm = () => {
    setUsername("");
    setPassword("");
    setRole("student");
    setEditId(null);
  };

  const saveUser = async () => {
    if (!username || !password) {
      setMessage("Username and password are required.");
      return;
    }

    const payload = { username, password, role };
    const url = editId ? `http://localhost:5001/user/${editId}` : "http://localhost:5001/users";
    const method = editId ? "PUT" : "POST";

    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const result = await res.json();
      if (res.ok) {
        setMessage(editId ? "User updated." : "User created.");
        fetchUsers();
        resetForm();
      } else {
        setMessage(result.error || "Unable to save user.");
      }
    } catch (error) {
      console.error("User save failed", error);
      setMessage("Unable to connect to the server. Please try again.");
    }
  };

  const editUser = (user) => {
    setUsername(user.username);
    setPassword(user.password);
    setRole(user.role);
    setEditId(user.id);
    setMessage("");
  };

  const deleteUser = async (id) => {
    await fetch(`http://localhost:5001/user/${id}`, { method: "DELETE" });
    setMessage("User deleted.");
    fetchUsers();
  };

  return (
    <div className="users-container">
      <div className="users-header">
        <div>
          <h1>User Management</h1>
          <p>Create student, faculty, or admin accounts and assign roles.</p>
        </div>
      </div>

      <div className="users-main">
        <div className="user-form">
          <h2>{editId ? "Edit User" : "Add New User"}</h2>
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="faculty">Faculty</option>
            <option value="admin">Admin</option>
          </select>
          <button type="button" onClick={saveUser}>{editId ? "Update User" : "Create User"}</button>
          {message && <p className="notice">{message}</p>}
        </div>

        <div className="user-list">
          <h2>Existing Users</h2>
          {users.length === 0 ? (
            <p>No users found.</p>
          ) : (
            <div className="user-table">
              <div className="table-header">
                <span>Username</span>
                <span>Role</span>
                <span>Actions</span>
              </div>
              {users.map((user) => (
                <div key={user.id} className="table-row">
                  <span>{user.username}</span>
                  <span>{user.role}</span>
                  <span>
                    <button onClick={() => editUser(user)}>Edit</button>
                    <button className="delete" onClick={() => deleteUser(user.id)}>
                      Delete
                    </button>
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Users;
