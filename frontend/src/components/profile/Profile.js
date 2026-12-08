import React, { useState, useContext, useEffect } from 'react';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import { toast } from 'react-toastify';
import { getApiErrorMessage } from '../../utils/apiError';
import './Profile.css';

const Profile = () => {
  const { user, updateUser } = useContext(AuthContext);
  const [formData, setFormData] = useState({
    name: '',
    companyName: '',
    phone: '',
    taxId: '',
    hourlyRate: '',
    currency: 'USD',
    address: {
      street: '',
      city: '',
      state: '',
      zipCode: '',
      country: ''
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      setFormData({
        name: user.name || '',
        companyName: user.companyName || '',
        phone: user.phone || '',
        taxId: user.taxId || '',
        hourlyRate: user.hourlyRate ?? '',
        currency: user.currency || 'USD',
        address: {
          street: user.address?.street || '',
          city: user.address?.city || '',
          state: user.address?.state || '',
          zipCode: user.address?.zipCode || '',
          country: user.address?.country || ''
        }
      });
      setLoading(false);
    }
  }, [user]);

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
      const payload = {
        ...formData,
        hourlyRate: formData.hourlyRate === '' ? 0 : parseFloat(formData.hourlyRate)
      };
      const res = await axios.put('/api/auth/profile', payload);
      updateUser(res.data.user);
      toast.success('Profile updated successfully!');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to update profile'));
    }
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <h1>Profile Settings</h1>
      <div className="profile-form-card">
        <form onSubmit={handleSubmit}>
          <div className="form-section">
            <h2>Personal Information</h2>
            <div className="form-row">
              <div className="form-group">
                <label>Name *</label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Company Name</label>
                <input type="text" name="companyName" value={formData.companyName} onChange={handleChange} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" value={formData.phone} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Tax ID</label>
                <input type="text" name="taxId" value={formData.taxId} onChange={handleChange} />
              </div>
            </div>
          </div>

          <div className="form-section">
            <h2>Business Settings</h2>
            <div className="form-row">
              <div className="form-group">
                <label>Default Hourly Rate</label>
                <input type="number" name="hourlyRate" value={formData.hourlyRate} onChange={handleChange} step="0.01" min="0" />
              </div>
              <div className="form-group">
                <label>Currency</label>
                <select name="currency" value={formData.currency} onChange={handleChange}>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="CAD">CAD (C$)</option>
                  <option value="AUD">AUD (A$)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="form-section">
            <h2>Address</h2>
            <div className="form-group">
              <label>Street</label>
              <input type="text" name="address.street" value={formData.address.street} onChange={handleChange} />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>City</label>
                <input type="text" name="address.city" value={formData.address.city} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>State</label>
                <input type="text" name="address.state" value={formData.address.state} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Zip Code</label>
                <input type="text" name="address.zipCode" value={formData.address.zipCode} onChange={handleChange} />
              </div>
            </div>
            <div className="form-group">
              <label>Country</label>
              <input type="text" name="address.country" value={formData.address.country} onChange={handleChange} />
            </div>
          </div>

          <button type="submit" className="btn btn-primary">Save Profile</button>
        </form>
      </div>
    </div>
  );
};

export default Profile;

