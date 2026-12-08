import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment';
import { getApiErrorMessage } from '../../utils/apiError';
import './Expenses.css';

const Expenses = () => {
  const location = useLocation();
  const [expenses, setExpenses] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(location.pathname.endsWith('/new'));
  const [editingExpense, setEditingExpense] = useState(null);
  const [formData, setFormData] = useState({
    project: '',
    description: '',
    amount: '',
    category: 'other',
    date: moment().format('YYYY-MM-DD'),
    billable: false,
    receipt: ''
  });

  useEffect(() => {
    fetchExpenses();
    fetchProjects();
  }, []);

  const fetchExpenses = async () => {
    try {
      const res = await axios.get('/api/expenses');
      setExpenses(res.data.expenses);
    } catch (error) {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  };

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data.projects);
    } catch (error) {
      toast.error('Failed to load projects');
    }
  };

  const handleChange = (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFormData({ ...formData, [e.target.name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        project: formData.project || null,
        amount: parseFloat(formData.amount)
      };
      if (editingExpense) {
        await axios.put(`/api/expenses/${editingExpense._id}`, payload);
        toast.success('Expense updated!');
      } else {
        await axios.post('/api/expenses', payload);
        toast.success('Expense added!');
      }
      setShowForm(false);
      setEditingExpense(null);
      resetForm();
      fetchExpenses();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save expense'));
    }
  };

  const resetForm = () => {
    setFormData({
      project: '',
      description: '',
      amount: '',
      category: 'other',
      date: moment().format('YYYY-MM-DD'),
      billable: false,
      receipt: ''
    });
  };

  const handleEdit = (expense) => {
    setEditingExpense(expense);
    setFormData({
      project: expense.project?._id || expense.project || '',
      description: expense.description || '',
      amount: expense.amount || '',
      category: expense.category || 'other',
      date: expense.date ? moment(expense.date).format('YYYY-MM-DD') : moment().format('YYYY-MM-DD'),
      billable: expense.billable || false,
      receipt: expense.receipt || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this expense?')) {
      try {
        await axios.delete(`/api/expenses/${id}`);
        toast.success('Expense deleted');
        fetchExpenses();
      } catch (error) {
        toast.error('Failed to delete expense');
      }
    }
  };

  const categories = ['travel', 'supplies', 'software', 'equipment', 'meals', 'other'];

  if (loading) return <div className="container">Loading...</div>;

  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const billableExpenses = expenses.filter(exp => exp.billable).reduce((sum, exp) => sum + exp.amount, 0);

  return (
    <div className="container">
      <div className="expenses-header">
        <h1>Expenses</h1>
        <button onClick={() => { setShowForm(!showForm); setEditingExpense(null); resetForm(); }} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Add Expense'}
        </button>
      </div>

      <div className="expenses-summary">
        <div className="summary-card">
          <h3>Total Expenses</h3>
          <p className="summary-amount">${totalExpenses.toFixed(2)}</p>
        </div>
        <div className="summary-card">
          <h3>Billable Expenses</h3>
          <p className="summary-amount">${billableExpenses.toFixed(2)}</p>
        </div>
      </div>

      {showForm && (
        <div className="expense-form-card">
          <h2>{editingExpense ? 'Edit Expense' : 'Add New Expense'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Project</label>
                <select name="project" value={formData.project} onChange={handleChange}>
                  <option value="">No project</option>
                  {projects.map(project => (
                    <option key={project._id} value={project._id}>{project.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Category</label>
                <select name="category" value={formData.category} onChange={handleChange}>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Description *</label>
              <input type="text" name="description" value={formData.description} onChange={handleChange} required />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Amount *</label>
                <input type="number" name="amount" value={formData.amount} onChange={handleChange} step="0.01" min="0" required />
              </div>
              <div className="form-group">
                <label>Date *</label>
                <input type="date" name="date" value={formData.date} onChange={handleChange} required />
              </div>
            </div>
            <div className="form-group">
              <label>Receipt URL</label>
              <input type="url" name="receipt" value={formData.receipt} onChange={handleChange} placeholder="Link to receipt image/document" />
            </div>
            <div className="form-group">
              <label>
                <input type="checkbox" name="billable" checked={formData.billable} onChange={handleChange} />
                Billable to client
              </label>
            </div>
            <button type="submit" className="btn btn-primary">Save Expense</button>
          </form>
        </div>
      )}

      <div className="expenses-list">
        {expenses.length === 0 ? (
          <p>No expenses yet. Add your first expense!</p>
        ) : (
          expenses.map(expense => (
            <div key={expense._id} className="expense-card">
              <div className="expense-header">
                <div>
                  <h3>{expense.description}</h3>
                  <p>{expense.project?.name || 'No project'} • {expense.category}</p>
                </div>
                <div className="expense-amount">
                  ${expense.amount.toFixed(2)}
                  {expense.billable && <span className="billable-badge">Billable</span>}
                </div>
              </div>
              <div className="expense-details">
                <p><strong>Date:</strong> {moment(expense.date).format('MMM DD, YYYY')}</p>
                {expense.receipt && (
                  <p><a href={expense.receipt} target="_blank" rel="noopener noreferrer">View Receipt</a></p>
                )}
              </div>
              <div className="expense-actions">
                <button onClick={() => handleEdit(expense)} className="btn btn-sm btn-secondary">Edit</button>
                <button onClick={() => handleDelete(expense._id)} className="btn btn-sm btn-danger">Delete</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Expenses;

