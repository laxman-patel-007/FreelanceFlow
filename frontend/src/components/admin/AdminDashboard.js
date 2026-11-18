import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import './AdminDashboard.css';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAdminData();
  }, []);

  const fetchAdminData = async () => {
    try {
      const [statsRes, usersRes] = await Promise.all([
        axios.get('/api/admin/stats'),
        axios.get('/api/admin/users')
      ]);
      setStats(statsRes.data.stats);
      setUsers(usersRes.data.users);
    } catch (error) {
      toast.error('Failed to load admin data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <h1>Admin Dashboard</h1>

      {stats && (
        <div className="admin-stats-grid">
          <div className="stat-card">
            <h3>Total Users</h3>
            <p className="stat-number">{stats.users.total}</p>
            <p className="stat-detail">Freelancers: {stats.users.freelancers} | Admins: {stats.users.admins}</p>
            <p className="stat-recent">+{stats.users.recent} new (last 30 days)</p>
          </div>

          <div className="stat-card">
            <h3>Total Invoices</h3>
            <p className="stat-number">{stats.invoices.total}</p>
            <p className="stat-detail">Total Amount: ${stats.invoices.totalAmount.toFixed(2)}</p>
            <p className="stat-recent">+{stats.invoices.recent} new (last 30 days)</p>
          </div>

          <div className="stat-card">
            <h3>Total Payments</h3>
            <p className="stat-number">{stats.payments.total}</p>
            <p className="stat-detail">Total Revenue: ${stats.payments.totalRevenue.toFixed(2)}</p>
            <p className="stat-recent">+{stats.payments.recent} new (last 30 days)</p>
          </div>

          <div className="stat-card">
            <h3>Time Entries</h3>
            <p className="stat-number">{stats.timeEntries.total}</p>
          </div>

          <div className="stat-card">
            <h3>Expenses</h3>
            <p className="stat-number">{stats.expenses.total}</p>
          </div>
        </div>
      )}

      <div className="users-section">
        <h2>All Users</h2>
        <div className="users-table">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map(user => (
                <tr key={user._id}>
                  <td>{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <span className={`role-badge ${user.role}`}>{user.role}</span>
                  </td>
                  <td>{new Date(user.createdAt).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;

