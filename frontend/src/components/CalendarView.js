import React from "react";
import { Link } from "react-router-dom";

function Navbar() {
  return (
    <nav>
      <h2>Academic Scheduler</h2>
      <div>
        <Link to="/">Home</Link>
        <Link to="/calendar">Calendar</Link>
        <Link to="/meeting">Meeting</Link>
      </div>
    </nav>
  );
}

export default Navbar;