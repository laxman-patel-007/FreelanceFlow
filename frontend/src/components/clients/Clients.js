import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import { getApiErrorMessage } from '../../utils/apiError';
import './Clients.css';

const Clients = () => {
  const location = useLocation();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(location.pathname.endsWith('/new'));
  const [editingClient, setEditingClient] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    address: {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: ''
    },
    taxId: '',
    notes: ''
  });

  useEffect(() => {
    fetchClients();
  }, []);

  const fetchClients = async () => {
    try {
      const res = await axios.get('/api/clients');
      setClients(res.data.clients);
    } catch (error) {
      toast.error('Failed to load clients');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    if (e.target.name.startsWith('address.')) {
      const field = e.target.name.split('.')[1];
      setFormData({
        ...formData,
        address: { ...formData.address, [field]: e.target.value }
      });
    } else {
      setFormData({ ...formData, [e.target.name]: e.target.value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (editingClient) {
        await axios.put(`/api/clients/${editingClient._id}`, formData);
        toast.success('Client updated!');
      } else {
        await axios.post('/api/clients', formData);
        toast.success('Client added!');
      }
      setShowForm(false);
      setEditingClient(null);
      resetForm();
      fetchClients();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save client'));
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      email: '',
      phone: '',
      company: '',
      address: { street: '', city: '', state: '', zipCode: '', country: '' },
      taxId: '',
      notes: ''
    });
  };

  const handleEdit = (client) => {
    setEditingClient(client);
    setFormData({
      name: client.name || '',
      email: client.email || '',
      phone: client.phone || '',
      company: client.company || '',
      address: client.address || { street: '', city: '', state: '', zipCode: '', country: '' },
      taxId: client.taxId || '',
      notes: client.notes || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this client?')) {
      try {
        await axios.delete(`/api/clients/${id}`);
        toast.success('Client deleted');
        fetchClients();
      } catch (error) {
        toast.error('Failed to delete client');
      }
    }
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <div className="clients-header">
        <h1>Clients</h1>
        <button onClick={() => { setShowForm(!showForm); setEditingClient(null); resetForm(); }} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Add Client'}
        </button>
      </div>

      {showForm && (
        <div className="client-form-card">
          <h2>{editingClient ? 'Edit Client' : 'Add New Client'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Name *</label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Email *</label>
                <input type="email" name="email" value={formData.email} onChange={handleChange} required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" value={formData.phone} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Company</label>
                <input type="text" name="company" value={formData.company} onChange={handleChange} />
              </div>
            </div>
            <div className="form-group">
              <label>Address</label>
              <input type="text" name="address.street" value={formData.address.street} onChange={handleChange} placeholder="Street" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <input type="text" name="address.city" value={formData.address.city} onChange={handleChange} placeholder="City" />
              </div>
              <div className="form-group">
                <input type="text" name="address.state" value={formData.address.state} onChange={handleChange} placeholder="State" />
              </div>
              <div className="form-group">
                <input type="text" name="address.zipCode" value={formData.address.zipCode} onChange={handleChange} placeholder="Zip Code" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Tax ID</label>
                <input type="text" name="taxId" value={formData.taxId} onChange={handleChange} />
              </div>
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea name="notes" value={formData.notes} onChange={handleChange} rows="3" />
            </div>
            <button type="submit" className="btn btn-primary">Save Client</button>
          </form>
        </div>
      )}

      <div className="clients-grid">
        {clients.length === 0 ? (
          <p>No clients yet. Add your first client!</p>
        ) : (
          clients.map(client => (
            <div key={client._id} className="client-card">
              <div className="client-header">
                <h3>{client.name}</h3>
                <div className="client-actions">
                  <button onClick={() => handleEdit(client)} className="btn btn-sm btn-secondary">Edit</button>
                  <button onClick={() => handleDelete(client._id)} className="btn btn-sm btn-danger">Delete</button>
                </div>
              </div>
              <div className="client-info">
                <p><strong>Email:</strong> {client.email}</p>
                {client.phone && <p><strong>Phone:</strong> {client.phone}</p>}
                {client.company && <p><strong>Company:</strong> {client.company}</p>}
                {client.address?.city && (
                  <p><strong>Location:</strong> {client.address.city}, {client.address.state}</p>
                )}
                <p><strong>Status:</strong> <span className={`status-badge ${client.status}`}>{client.status}</span></p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Clients;

