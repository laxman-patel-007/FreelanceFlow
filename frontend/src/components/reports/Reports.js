import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import moment from 'moment';
import './Reports.css';

const Reports = () => {
  const [earnings, setEarnings] = useState(null);
  const [taxEstimate, setTaxEstimate] = useState(null);
  const [timeSummary, setTimeSummary] = useState(null);
  const [invoiceSummary, setInvoiceSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState({
    startDate: moment().startOf('month').format('YYYY-MM-DD'),
    endDate: moment().endOf('month').format('YYYY-MM-DD')
  });
  const [taxYear, setTaxYear] = useState(moment().year());
  const [taxRate, setTaxRate] = useState(25);

  const fetchReports = useCallback(async () => {
    const safeYear = parseInt(taxYear, 10) || moment().year();
    const safeTaxRate = Number.isNaN(parseFloat(taxRate)) ? 0 : parseFloat(taxRate);
    setLoading(true);
    try {
      const [earningsRes, taxRes, timeRes, invoiceRes] = await Promise.all([
        axios.get('/api/reports/earnings', { params: dateRange }),
        axios.get('/api/reports/tax-estimate', { params: { year: safeYear, taxRate: safeTaxRate / 100 } }),
        axios.get('/api/reports/time-summary', { params: dateRange }),
        axios.get('/api/reports/invoice-summary', { params: dateRange })
      ]);

      setEarnings(earningsRes.data.report);
      setTaxEstimate(taxRes.data.report);
      setTimeSummary(timeRes.data.report);
      setInvoiceSummary(invoiceRes.data.report);
    } catch (error) {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [dateRange, taxYear, taxRate]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const prepareMonthlyData = () => {
    if (!earnings?.monthlyEarnings) return [];
    return Object.entries(earnings.monthlyEarnings).map(([month, amount]) => ({
      month: moment(month, 'YYYY-MM').format('MMM YYYY'),
      earnings: amount
    }));
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <h1>Reports & Analytics</h1>

      <div className="reports-filters">
        <div className="filter-group">
          <label>Start Date</label>
          <input
            type="date"
            value={dateRange.startDate}
            onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
          />
        </div>
        <div className="filter-group">
          <label>End Date</label>
          <input
            type="date"
            value={dateRange.endDate}
            onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
          />
        </div>
      </div>

      <div className="reports-grid">
        <div className="report-card">
          <h2>Earnings Report</h2>
          {earnings && (
            <div className="report-content">
              <div className="stat-large">
                <span className="stat-label">Total Earnings</span>
                <span className="stat-value">${earnings.totalEarnings.toFixed(2)}</span>
              </div>
              <div className="stat-large">
                <span className="stat-label">Payment Count</span>
                <span className="stat-value">{earnings.paymentCount}</span>
              </div>
              {earnings.monthlyEarnings && Object.keys(earnings.monthlyEarnings).length > 0 && (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={200}>
                    <LineChart data={prepareMonthlyData()}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="month" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="earnings" stroke="#3498db" name="Earnings ($)" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="report-card">
          <h2>Tax Estimate</h2>
          <div className="tax-filters">
            <div className="filter-group">
              <label>Year</label>
              <input
                type="number"
                value={taxYear}
                onChange={(e) => setTaxYear(e.target.value === '' ? '' : parseInt(e.target.value, 10))}
                min="2020"
                max={moment().year() + 1}
              />
            </div>
            <div className="filter-group">
              <label>Tax Rate (%)</label>
              <input
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value === '' ? '' : parseFloat(e.target.value))}
                min="0"
                max="100"
                step="0.1"
              />
            </div>
          </div>
          {taxEstimate && (
            <div className="report-content">
              <div className="stat-item">
                <span className="stat-label">Total Earnings</span>
                <span className="stat-value">${taxEstimate.totalEarnings.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Total Expenses</span>
                <span className="stat-value">${taxEstimate.totalExpenses.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Taxable Income</span>
                <span className="stat-value">${taxEstimate.taxableIncome.toFixed(2)}</span>
              </div>
              <div className="stat-item highlight">
                <span className="stat-label">Estimated Tax ({taxEstimate.taxRate}%)</span>
                <span className="stat-value">${taxEstimate.estimatedTax.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">After Tax Income</span>
                <span className="stat-value">${taxEstimate.afterTaxIncome.toFixed(2)}</span>
              </div>
            </div>
          )}
        </div>

        <div className="report-card">
          <h2>Time Summary</h2>
          {timeSummary && (
            <div className="report-content">
              <div className="stat-item">
                <span className="stat-label">Total Hours</span>
                <span className="stat-value">{timeSummary.totalHours.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Billable Hours</span>
                <span className="stat-value">{timeSummary.billableHours.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Non-Billable Hours</span>
                <span className="stat-value">{timeSummary.nonBillableHours.toFixed(2)}</span>
              </div>
              {timeSummary.projectHours && Object.keys(timeSummary.projectHours).length > 0 && (
                <div className="chart-container">
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={Object.entries(timeSummary.projectHours).map(([name, hours]) => ({ name, hours }))}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" interval={0} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="hours" fill="#27ae60" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="report-card">
          <h2>Invoice Summary</h2>
          {invoiceSummary && (
            <div className="report-content">
              <div className="stat-item">
                <span className="stat-label">Total Invoiced</span>
                <span className="stat-value">${invoiceSummary.totalInvoiced.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Total Paid</span>
                <span className="stat-value">${invoiceSummary.totalPaid.toFixed(2)}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Outstanding</span>
                <span className="stat-value">${invoiceSummary.totalOutstanding.toFixed(2)}</span>
              </div>
              <div className="stat-item highlight">
                <span className="stat-label">Overdue</span>
                <span className="stat-value">${invoiceSummary.totalOverdue.toFixed(2)}</span>
              </div>
              <div className="status-breakdown">
                <h3>Status Breakdown</h3>
                <div className="status-item">
                  <span>Draft: {invoiceSummary.statusCounts.draft}</span>
                  <span>Sent: {invoiceSummary.statusCounts.sent}</span>
                  <span>Paid: {invoiceSummary.statusCounts.paid}</span>
                  <span>Overdue: {invoiceSummary.statusCounts.overdue}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Reports;

