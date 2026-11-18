import React, { useContext } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../../context/AuthContext';
import './Navbar.css';

const Navbar = () => {
  const { user, logout, isAdmin } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };


  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="navbar-left">
          <Link to="/" className="navbar-brand">
            <span className="navbar-logo-dot" />
            <span className="navbar-logo-text">FreelanceFlow</span>
          </Link>
        </div>
        <div className="navbar-right">
          {user && (
            <div className="navbar-menu">
              <Link to="/dashboard" className="nav-link">Dashboard</Link>
              <Link to="/clients" className="nav-link">Clients</Link>
              <Link to="/projects" className="nav-link">Projects</Link>
              <Link to="/time-tracker" className="nav-link">Time Tracker</Link>
              <Link to="/invoices" className="nav-link">Invoices</Link>
              <Link to="/payments" className="nav-link">Payments</Link>
              <Link to="/expenses" className="nav-link">Expenses</Link>
              <Link to="/reports" className="nav-link">Reports</Link>
              {isAdmin && (
                <Link to="/admin" className="nav-link">Admin</Link>
              )}
              <Link to="/profile" className="nav-link">Profile</Link>
              <button onClick={handleLogout} className="logout-btn">
                Logout
              </button>
            </div>
          )}
          {!user && (
            <div className="navbar-auth">
              <Link to="/login" className="nav-link auth-link">
                Sign in
              </Link>
              <Link to="/register" className="nav-link auth-cta">
                Join
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;

