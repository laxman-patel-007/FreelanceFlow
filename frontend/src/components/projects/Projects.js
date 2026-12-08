import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import moment from 'moment';
import { getApiErrorMessage } from '../../utils/apiError';
import './Projects.css';

const Projects = () => {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    client: '',
    description: '',
    hourlyRate: '',
    budget: '',
    startDate: '',
    endDate: '',
    status: 'active'
  });

  useEffect(() => {
    fetchProjects();
    fetchClients();
  }, []);

  const fetchProjects = async () => {
    try {
      const res = await axios.get('/api/projects');
      setProjects(res.data.projects);
    } catch (error) {
      toast.error('Failed to load projects');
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

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        hourlyRate: formData.hourlyRate === '' ? 0 : Number(formData.hourlyRate),
        budget: formData.budget === '' ? null : Number(formData.budget),
        startDate: formData.startDate || null,
        endDate: formData.endDate || null
      };
      if (editingProject) {
        await axios.put(`/api/projects/${editingProject._id}`, payload);
        toast.success('Project updated!');
      } else {
        await axios.post('/api/projects', payload);
        toast.success('Project added!');
      }
      setShowForm(false);
      setEditingProject(null);
      resetForm();
      fetchProjects();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Failed to save project'));
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      client: '',
      description: '',
      hourlyRate: '',
      budget: '',
      startDate: '',
      endDate: '',
      status: 'active'
    });
  };

  const handleEdit = (project) => {
    setEditingProject(project);
    setFormData({
      name: project.name || '',
      client: project.client?._id || project.client || '',
      description: project.description || '',
      hourlyRate: project.hourlyRate ?? '',
      budget: project.budget ?? '',
      startDate: project.startDate ? moment(project.startDate).format('YYYY-MM-DD') : '',
      endDate: project.endDate ? moment(project.endDate).format('YYYY-MM-DD') : '',
      status: project.status || 'active'
    });
    setShowForm(true);
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this project?')) {
      try {
        await axios.delete(`/api/projects/${id}`);
        toast.success('Project deleted');
        fetchProjects();
      } catch (error) {
        toast.error('Failed to delete project');
      }
    }
  };

  if (loading) return <div className="container">Loading...</div>;

  return (
    <div className="container">
      <div className="projects-header">
        <h1>Projects</h1>
        <button onClick={() => { setShowForm(!showForm); setEditingProject(null); resetForm(); }} className="btn btn-primary">
          {showForm ? 'Cancel' : 'Add Project'}
        </button>
      </div>

      {showForm && (
        <div className="project-form-card">
          <h2>{editingProject ? 'Edit Project' : 'Add New Project'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-row">
              <div className="form-group">
                <label>Project Name *</label>
                <input type="text" name="name" value={formData.name} onChange={handleChange} required />
              </div>
              <div className="form-group">
                <label>Client *</label>
                <select name="client" value={formData.client} onChange={handleChange} required>
                  <option value="">Select a client</option>
                  {clients.map(client => (
                    <option key={client._id} value={client._id}>{client.name}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="form-group">
              <label>Description</label>
              <textarea name="description" value={formData.description} onChange={handleChange} rows="3" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Hourly Rate</label>
                <input type="number" name="hourlyRate" value={formData.hourlyRate} onChange={handleChange} step="0.01" />
              </div>
              <div className="form-group">
                <label>Budget</label>
                <input type="number" name="budget" value={formData.budget} onChange={handleChange} step="0.01" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label>Start Date</label>
                <input type="date" name="startDate" value={formData.startDate} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>End Date</label>
                <input type="date" name="endDate" value={formData.endDate} onChange={handleChange} />
              </div>
              <div className="form-group">
                <label>Status</label>
                <select name="status" value={formData.status} onChange={handleChange}>
                  <option value="active">Active</option>
                  <option value="on-hold">On Hold</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn btn-primary">Save Project</button>
          </form>
        </div>
      )}

      <div className="projects-grid">
        {projects.length === 0 ? (
          <p>No projects yet. Add your first project!</p>
        ) : (
          projects.map(project => (
            <div key={project._id} className="project-card">
              <div className="project-header">
                <h3>{project.name}</h3>
                <span className={`status-badge ${project.status}`}>{project.status}</span>
              </div>
              <div className="project-info">
                <p><strong>Client:</strong> {project.client?.name || 'N/A'}</p>
                {project.description && <p>{project.description}</p>}
                {project.hourlyRate > 0 && <p><strong>Rate:</strong> ${project.hourlyRate}/hr</p>}
                {project.budget && <p><strong>Budget:</strong> ${project.budget}</p>}
                {project.startDate && (
                  <p><strong>Start:</strong> {moment(project.startDate).format('MMM DD, YYYY')}</p>
                )}
                {project.endDate && (
                  <p><strong>End:</strong> {moment(project.endDate).format('MMM DD, YYYY')}</p>
                )}
              </div>
              <div className="project-actions">
                <button onClick={() => handleEdit(project)} className="btn btn-sm btn-secondary">Edit</button>
                <button onClick={() => handleDelete(project._id)} className="btn btn-sm btn-danger">Delete</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Projects;

