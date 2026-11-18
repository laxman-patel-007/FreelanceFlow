import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment';
import './Invoices.css';

const Invoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState(null);
  const [formData, setFormData] = useState({
    client: '',
    project: '',
    dueDate: '',
    taxRate: 0,
    discount: 0,
    notes: '',
    terms: '',
    items: [{ description: '', quantity: 1, rate: 0, amount: 0 }]
  });

  useEffect(() => {
    fetchInvoices();
    fetchClients();
    fetchProjects();
  }, []);

  const fetchInvoices = async () => {
    try {
      const res = await axios.get('/api/invoices');
      setInvoices(res.data.invoices);
    } catch (error) {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  };

  const fetchClients = async () => {
    try {
      const res = await axios.get('/api/clients');
      setClients(res.data.clients.filter(c => c.status === 'active'));
    } catch (error) {
      toast.error('Failed to load clients');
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
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    if (field === 'quantity' || field === 'rate') {
      newItems[index].amount = (newItems[index].quantity || 0) * (newItems[index].rate || 0);
    }
    setFormData({ ...formData, items: newItems });
  };

  const addItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { description: '', quantity: 1, rate: 0, amount: 0 }]
    });
  };

  const removeItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const calculateTotal = () => {
    const subtotal = formData.items.reduce((sum, item) => sum + (item.amount || 0), 0);
    const taxAmount = subtotal * (formData.taxRate || 0) / 100;
    return subtotal + taxAmount - (formData.discount || 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const invoiceData = {
        ...formData,
        subtotal: formData.items.reduce((sum, item) => sum + (item.amount || 0), 0),
        taxAmount: formData.items.reduce((sum, item) => sum + (item.amount || 0), 0) * (formData.taxRate || 0) / 100,
        total: calculateTotal()
      };

      if (editingInvoice) {
        await axios.put(`/api/invoices/${editingInvoice._id}`, invoiceData);
        toast.success('Invoice updated!');
      } else {
        await axios.post('/api/invoices', invoiceData);
        toast.success('Invoice created!');
      }
      setShowForm(false);
      setEditingInvoice(null);
      resetForm();
      fetchInvoices();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to save invoice');
    }
  };

  const resetForm = () => {
    setFormData({
      client: '',
      project: '',
      dueDate: '',
      taxRate: 0,
      discount: 0,
      notes: '',
      terms: '',
      items: [{ description: '', quantity: 1, rate: 0, amount: 0 }]
    });
  };

  const handleStatusChange = async (invoiceId, newStatus) => {
    try {
      await axios.put(`/api/invoices/${invoiceId}/status`, { status: newStatus });
      toast.success('Invoice status updated');
      fetchInvoices();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const downloadPDF = async (invoiceId) => {
    try {
      const res = await axios.get(`/api/invoices/${invoiceId}/pdf`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice-${invoiceId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error('Failed to generate PDF');
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      draft: '#6c757d',
      sent: '#3498db',
      paid: '#27ae60',
      overdue: '#e74c3c',
      cancelled: '#95a5a6'
    };
    return colors[status] || '#6c757d';
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <div className="invoices-header">
        <h1>Invoices</h1>
        <button onClick={() => { setShowForm(!showForm); setEditingInvoice(null); resetForm(); }} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Create Invoice'}
        </button>
      </div>

      {showForm && (
        <div className="invoice-form-card">
          <h2>{editingInvoice ? 'Edit Invoice' : 'Create New Invoice'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Client *</label>
                <select name="client" value={formData.client} onChange={handleChange} required>
                  <option value="">Select a client</option>
                  {clients.map(client => (
                    <option key={client._id} value={client._id}>{client.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Project</label>
                <select name="project" value={formData.project} onChange={handleChange}>
                  <option value="">Select a project</option>
                  {projects.filter(p => p.client === formData.client || !formData.client).map(project => (
                    <option key={project._id} value={project._id}>{project.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Due Date *</label>
                <input type="date" name="dueDate" value={formData.dueDate} onChange={handleChange} required />
              </div>
            </div>

            <div className="invoice-items">
              <h3>Items</h3>
              {formData.items.map((item, index) => (
                <div key={index} className="invoice-item-row">
                  <input
                    type="text"
                    placeholder="Description"
                    value={item.description}
                    onChange={(e) => handleItemChange(index, 'description', e.target.value)}
                    className="item-description"
                  />
                  <input
                    type="number"
                    placeholder="Qty"
                    value={item.quantity}
                    onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
                    className="item-quantity"
                    min="0"
                    step="0.25"
                  />
                  <input
                    type="number"
                    placeholder="Rate"
                    value={item.rate}
                    onChange={(e) => handleItemChange(index, 'rate', parseFloat(e.target.value) || 0)}
                    className="item-rate"
                    min="0"
                    step="0.01"
                  />
                  <input
                    type="number"
                    placeholder="Amount"
                    value={item.amount.toFixed(2)}
                    readOnly
                    className="item-amount"
                  />
                  <button type="button" onClick={() => removeItem(index)} className="btn btn-danger btn-sm">Remove</button>
                </div>
              ))}
              <button type="button" onClick={addItem} className="btn btn-secondary">Add Item</button>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Tax Rate (%)</label>
                <input type="number" name="taxRate" value={formData.taxRate} onChange={handleChange} step="0.01" min="0" />
              </div>
              <div className="form-group">
                <label>Discount</label>
                <input type="number" name="discount" value={formData.discount} onChange={handleChange} step="0.01" min="0" />
              </div>
            </div>

            <div className="form-group">
              <label>Notes</label>
              <textarea name="notes" value={formData.notes} onChange={handleChange} rows="2" />
            </div>
            <div className="form-group">
              <label>Terms</label>
              <textarea name="terms" value={formData.terms} onChange={handleChange} rows="2" />
            </div>

            <div className="invoice-total">
              <strong>Total: ${calculateTotal().toFixed(2)}</strong>
            </div>

            <button type="submit" className="btn btn-primary">Save Invoice</button>
          </form>
        </div>
      )}

      <div className="invoices-list">
        {invoices.length === 0 ? (
          <p>No invoices yet. Create your first invoice!</p>
        ) : (
          invoices.map(invoice => (
            <div key={invoice._id} className="invoice-card">
              <div className="invoice-header">
                <div>
                  <h3>{invoice.invoiceNumber}</h3>
                  <p>{invoice.client?.name || 'N/A'}</p>
                </div>
                <div className="invoice-status">
                  <span className="status-badge" style={{ backgroundColor: getStatusColor(invoice.status) }}>
                    {invoice.status}
                  </span>
                </div>
              </div>
              <div className="invoice-details">
                <p><strong>Issue Date:</strong> {moment(invoice.issueDate).format('MMM DD, YYYY')}</p>
                <p><strong>Due Date:</strong> {moment(invoice.dueDate).format('MMM DD, YYYY')}</p>
                <p><strong>Total:</strong> ${invoice.total.toFixed(2)}</p>
                {invoice.paidAmount > 0 && (
                  <p><strong>Paid:</strong> ${invoice.paidAmount.toFixed(2)}</p>
                )}
              </div>
              <div className="invoice-actions">
                <button onClick={() => downloadPDF(invoice._id)} className="btn btn-sm btn-primary">Download PDF</button>
                {invoice.status === 'draft' && (
                  <button onClick={() => handleStatusChange(invoice._id, 'sent')} className="btn btn-sm btn-success">Mark as Sent</button>
                )}
                {invoice.status === 'sent' && (
                  <button onClick={() => handleStatusChange(invoice._id, 'paid')} className="btn btn-sm btn-success">Mark as Paid</button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Invoices;

