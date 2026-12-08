import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment';
import { getApiErrorMessage } from '../../utils/apiError';
import './TimeTracker.css';

const TimeTracker = () => {
  const [projects, setProjects] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedTime, setElapsedTime] = useState(0);
  const startTimeRef = useRef(null);
  const [currentEntry, setCurrentEntry] = useState({
    project: '',
    description: '',
    date: moment().format('YYYY-MM-DD')
  });
  const [formData, setFormData] = useState({
    project: '',
    description: '',
    hours: '',
    date: moment().format('YYYY-MM-DD')
  });
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    fetchProjects();
    fetchTimeEntries();
  }, []);

  useEffect(() => {
    if (!isRunning) return undefined;
    const interval = setInterval(() => {
      if (startTimeRef.current) {
        setElapsedTime(Math.floor((Date.now() - startTimeRef.current) / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data.projects.filter(p => p.status === 'active'));
    } catch (error) {
      toast.error('Failed to load projects');
    }
  };

  const fetchTimeEntries = async () => {
    try {
      const res = await axios.get('/api/time-entries');
      setTimeEntries(res.data.timeEntries);
    } catch (error) {
      toast.error('Failed to load time entries');
    }
  };

  const startTimer = () => {
    if (!currentEntry.project || !currentEntry.description) {
      toast.error('Please select a project and enter a description');
      return;
    }
    startTimeRef.current = Date.now() - elapsedTime * 1000;
    setIsRunning(true);
  };

  const stopTimer = async () => {
    const finalElapsed = startTimeRef.current
      ? Math.max(elapsedTime, Math.floor((Date.now() - startTimeRef.current) / 1000))
      : elapsedTime;
    setIsRunning(false);
    startTimeRef.current = null;

    if (finalElapsed > 0) {
      const hours = Math.max(0.01, parseFloat((finalElapsed / 3600).toFixed(2)));
      try {
        await axios.post('/api/time-entries', {
          project: currentEntry.project,
          description: currentEntry.description,
          hours,
          date: currentEntry.date
        });
        toast.success('Time entry saved!');
        setElapsedTime(0);
        setCurrentEntry({ project: '', description: '', date: moment().format('YYYY-MM-DD') });
        fetchTimeEntries();
      } catch (error) {
        setElapsedTime(finalElapsed);
        toast.error(getApiErrorMessage(error, 'Failed to save time entry'));
      }
    }
  };

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/api/time-entries', {
        ...formData,
        hours: parseFloat(formData.hours)
      });
      toast.success('Time entry added!');
      setFormData({ project: '', description: '', hours: '', date: moment().format('YYYY-MM-DD') });
      setShowForm(false);
      fetchTimeEntries();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to add time entry'));
    }
  };

  const deleteEntry = async (id) => {
    if (window.confirm('Are you sure you want to delete this time entry?')) {
      try {
        await axios.delete(`/api/time-entries/${id}`);
        toast.success('Time entry deleted');
        fetchTimeEntries();
      } catch (error) {
        toast.error('Failed to delete time entry');
      }
    }
  };

  return (
    <div className="container">
      <div className="time-tracker-header">
        <h1>Time Tracker</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Add Manual Entry'}
        </button>
      </div>

      {showForm && (
        <div className="manual-entry-form">
          <h2>Add Manual Time Entry</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label>Project</label>
              <select
                value={formData.project}
                onChange={(e) => setFormData({ ...formData, project: e.target.value })}
                required
              >
                <option value="">Select a project</option>
                {projects.map(project => (
                  <option key={project._id} value={project._id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Hours</label>
              <input
                type="number"
                step="0.25"
                min="0"
                value={formData.hours}
                onChange={(e) => setFormData({ ...formData, hours: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Date</label>
              <input
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary">Add Entry</button>
          </form>
        </div>
      )}

      <div className="timer-section">
        <h2>Timer</h2>
        <div className="timer-container">
          <div className="timer-display">{formatTime(elapsedTime)}</div>
          <div className="timer-controls">
            <div className="form-group">
              <label>Project</label>
              <select
                value={currentEntry.project}
                onChange={(e) => setCurrentEntry({ ...currentEntry, project: e.target.value })}
                disabled={isRunning}
              >
                <option value="">Select a project</option>
                {projects.map(project => (
                  <option key={project._id} value={project._id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label>Description</label>
              <input
                type="text"
                value={currentEntry.description}
                onChange={(e) => setCurrentEntry({ ...currentEntry, description: e.target.value })}
                disabled={isRunning}
                placeholder="What are you working on?"
              />
            </div>
            <div className="form-group">
              <label>Date</label>
              <input
                type="date"
                value={currentEntry.date}
                onChange={(e) => setCurrentEntry({ ...currentEntry, date: e.target.value })}
                disabled={isRunning}
              />
            </div>
            {!isRunning ? (
              <button onClick={startTimer} className="btn btn-success btn-large">
                Start Timer
              </button>
            ) : (
              <button onClick={stopTimer} className="btn btn-danger btn-large">
                Stop & Save
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="time-entries-section">
        <h2>Recent Time Entries</h2>
        <div className="time-entries-list">
          {timeEntries.length === 0 ? (
            <p>No time entries yet</p>
          ) : (
            timeEntries.slice(0, 20).map(entry => (
              <div key={entry._id} className="time-entry-card">
                <div className="entry-info">
                  <h3>{entry.description}</h3>
                  <p>{entry.project?.name || 'No project'}</p>
                  <p className="entry-date">{moment(entry.date).format('MMM DD, YYYY')}</p>
                </div>
                <div className="entry-hours">
                  <span className="hours-badge">{entry.hours} hrs</span>
                  <button
                    onClick={() => deleteEntry(entry._id)}
                    className="btn btn-danger btn-sm"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default TimeTracker;

