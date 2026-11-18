import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import './Dashboard.css';

const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const [stats, setStats] = useState({
    totalClients: 0,
    activeProjects: 0,
    totalInvoiced: 0,
    totalPaid: 0,
    pendingInvoices: 0,
    overdueInvoices: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [clientsRes, projectsRes, invoicesRes, paymentsRes] = await Promise.all([
        axios.get('/api/clients'),
        axios.get('/api/projects'),
        axios.get('/api/invoices'),
        axios.get('/api/payments')
      ]);

      const clients = clientsRes.data.clients || [];
      const projects = projectsRes.data.projects || [];
      const invoices = invoicesRes.data.invoices || [];
      const payments = paymentsRes.data.payments || [];

      const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total, 0);
      const totalPaid = payments.reduce((sum, p) => sum + p.amount, 0);
      const pendingInvoices = invoices.filter(inv => inv.status === 'sent').length;
      const overdueInvoices = invoices.filter(inv => inv.status === 'overdue').length;

      setStats({
        totalClients: clients.length,
        activeProjects: projects.filter(p => p.status === 'active').length,
        totalInvoiced,
        totalPaid,
        pendingInvoices,
        overdueInvoices
      });
    } catch (error) {
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="container">Loading...</div>;
  }

  return (
    <div className="container">
      <div className="dashboard-header">
        <h1>Welcome back, {user?.name}!</h1>
        <p>Here's an overview of your freelance business</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon clients">👥</div>
          <div className="stat-content">
            <h3>{stats.totalClients}</h3>
            <p>Total Clients</p>
            <Link to="/clients">View all →</Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon projects">📁</div>
          <div className="stat-content">
            <h3>{stats.activeProjects}</h3>
            <p>Active Projects</p>
            <Link to="/projects">View all →</Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon invoices">📄</div>
          <div className="stat-content">
            <h3>${stats.totalInvoiced.toFixed(2)}</h3>
            <p>Total Invoiced</p>
            <Link to="/invoices">View all →</Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon payments">💰</div>
          <div className="stat-content">
            <h3>${stats.totalPaid.toFixed(2)}</h3>
            <p>Total Paid</p>
            <Link to="/payments">View all →</Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon pending">⏳</div>
          <div className="stat-content">
            <h3>{stats.pendingInvoices}</h3>
            <p>Pending Invoices</p>
            <Link to="/invoices">View all →</Link>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon overdue">⚠️</div>
          <div className="stat-content">
            <h3>{stats.overdueInvoices}</h3>
            <p>Overdue Invoices</p>
            <Link to="/invoices">View all →</Link>
          </div>
        </div>
      </div>

      <div className="quick-actions">
        <h2>Quick Actions</h2>
        <div className="actions-grid">
          <Link to="/time-tracker" className="action-card">
            <span className="action-icon">⏱️</span>
            <h3>Start Timer</h3>
            <p>Track your work hours</p>
          </Link>
          <Link to="/invoices/new" className="action-card">
            <span className="action-icon">📝</span>
            <h3>Create Invoice</h3>
            <p>Generate a new invoice</p>
          </Link>
          <Link to="/clients/new" className="action-card">
            <span className="action-icon">➕</span>
            <h3>Add Client</h3>
            <p>Add a new client</p>
          </Link>
          <Link to="/expenses/new" className="action-card">
            <span className="action-icon">💳</span>
            <h3>Log Expense</h3>
            <p>Record an expense</p>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;

