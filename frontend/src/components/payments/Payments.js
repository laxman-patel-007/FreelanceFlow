import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment';
import { getApiErrorMessage } from '../../utils/apiError';
import './Payments.css';

const Payments = () => {
  const [payments, setPayments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    invoice: '',
    amount: '',
    paymentDate: moment().format('YYYY-MM-DD'),
    paymentMethod: 'bank-transfer',
    reference: '',
    notes: ''
  });

  useEffect(() => {
    fetchPayments();
    fetchInvoices();
  }, []);

  const fetchPayments = async () => {
    try {
      const res = await axios.get('/api/payments');
      setPayments(res.data.payments);
    } catch (error) {
      toast.error('Failed to load payments');
    } finally {
      setLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      const res = await axios.get('/api/invoices');
      setInvoices(
        res.data.invoices.filter(
          inv => inv.status !== 'paid' && inv.status !== 'cancelled' && (inv.paidAmount || 0) < inv.total
        )
      );
    } catch (error) {
      toast.error('Failed to load invoices');
    }
  };

  const handleChange = (e) => {
    if (e.target.name === 'invoice') {
      const selected = invoices.find(inv => inv._id === e.target.value);
      const due = selected ? Math.max(0, selected.total - (selected.paidAmount || 0)) : '';
      setFormData({
        ...formData,
        invoice: e.target.value,
        amount: selected && !formData.amount ? due.toFixed(2) : formData.amount
      });
      return;
    }
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/payments', {
        ...formData,
        amount: parseFloat(formData.amount)
      });
      toast.success('Payment recorded!');
      setShowForm(false);
      resetForm();
      fetchPayments();
      fetchInvoices();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save payment'));
    }
  };

  const resetForm = () => {
    setFormData({
      invoice: '',
      amount: '',
      paymentDate: moment().format('YYYY-MM-DD'),
      paymentMethod: 'bank-transfer',
      reference: '',
      notes: ''
    });
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this payment?')) {
      try {
        await axios.delete(`/api/payments/${id}`);
        toast.success('Payment deleted');
        fetchPayments();
        fetchInvoices();
      } catch (error) {
        toast.error('Failed to delete payment');
      }
    }
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <div className="payments-header">
        <h1>Payments</h1>
        <button onClick={() => { setShowForm(!showForm); resetForm(); }} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Record Payment'}
        </button>
      </div>

      {showForm && (
        <div className="payment-form-card">
          <h2>Record Payment</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Invoice *</label>
                <select name="invoice" value={formData.invoice} onChange={handleChange} required>
                  <option value="">Select an invoice</option>
                  {invoices.map(invoice => (
                    <option key={invoice._id} value={invoice._id}>
                      {invoice.invoiceNumber} - ${invoice.total.toFixed(2)} (Due: ${(invoice.total - (invoice.paidAmount || 0)).toFixed(2)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Amount *</label>
                <input type="number" name="amount" value={formData.amount} onChange={handleChange} step="0.01" min="0.01" required />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Payment Date *</label>
                <input type="date" name="paymentDate" value={formData.paymentDate} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Payment Method *</label>
                <select name="paymentMethod" value={formData.paymentMethod} onChange={handleChange} required>
                  <option value="bank-transfer">Bank Transfer</option>
                  <option value="credit-card">Credit Card</option>
                  <option value="paypal">PayPal</option>
                  <option value="check">Check</option>
                  <option value="cash">Cash</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Reference</label>
              <input type="text" name="reference" value={formData.reference} onChange={handleChange} placeholder="Transaction ID, Check #, etc." />
            </div>
            <div className="form-group">
              <label>Notes</label>
              <textarea name="notes" value={formData.notes} onChange={handleChange} rows="2" />
            </div>
            <button type="submit" className="btn btn-primary">Record Payment</button>
          </form>
        </div>
      )}

      <div className="payments-table">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Invoice</th>
              <th>Client</th>
              <th>Amount</th>
              <th>Method</th>
              <th>Reference</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 ? (
              <tr>
                <td colSpan="7" style={{ textAlign: 'center' }}>No payments recorded yet</td>
              </tr>
            ) : (
              payments.map(payment => (
                <tr key={payment._id}>
                  <td>{moment(payment.paymentDate).format('MMM DD, YYYY')}</td>
                  <td>{payment.invoice?.invoiceNumber || 'N/A'}</td>
                  <td>{payment.client?.name || 'N/A'}</td>
                  <td>${payment.amount.toFixed(2)}</td>
                  <td>{payment.paymentMethod}</td>
                  <td>{payment.reference || '-'}</td>
                  <td>
                    <button onClick={() => handleDelete(payment._id)} className="btn btn-sm btn-danger">Delete</button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Payments;

