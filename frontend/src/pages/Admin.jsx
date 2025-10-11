/**
 * Admin page component
 * Allows admins to review and manage family data requests
 */

import React, { useState, useEffect } from 'react';
import { Routes, Route, Link } from 'react-router-dom';
import { adminService } from '../services/api';
import { toast } from 'react-toastify';
import UserManagement from '../components/UserManagement';

const AdminDashboard = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(false);
    const [filter, setFilter] = useState('all');

    useEffect(() => {
        loadRequests();
    }, []);

    const loadRequests = async () => {
        setLoading(true);
        try {
            const response = await adminService.getAllRequests();
            setRequests(response.data);
        } catch (error) {
            toast.error('Failed to load requests');
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (requestId) => {
        try {
            await adminService.approveRequest(requestId);
            toast.success('Request approved successfully');
            loadRequests();
        } catch (error) {
            toast.error('Failed to approve request');
        }
    };

    const handleReject = async (requestId, reason) => {
        if (!reason) {
            reason = prompt('Please provide a reason for rejection:');
            if (!reason) return;
        }
        
        try {
            await adminService.rejectRequest(requestId, reason);
            toast.success('Request rejected');
            loadRequests();
        } catch (error) {
            toast.error('Failed to reject request');
        }
    };

    const addAdminComment = async (requestId, comment) => {
        if (!comment) {
            comment = prompt('Add a comment:');
            if (!comment) return;
        }

        try {
            await adminService.commentOnRequest(requestId, comment);
            toast.success('Comment added');
            loadRequests();
        } catch (error) {
            toast.error('Failed to add comment');
        }
    };

    const filteredRequests = requests.filter(request => {
        if (filter === 'all') return true;
        return request.status === filter;
    });

    const getStatusColor = (status) => {
        switch (status) {
            case 'pending': return '#f39c12';
            case 'approved': return '#27ae60';
            case 'rejected': return '#e74c3c';
            default: return '#95a5a6';
        }
    };

    return (
        <div className="admin-dashboard">
            <div className="admin-header">
                <h2>Admin Dashboard</h2>
                <div className="filter-controls">
                    <label>Filter by status:</label>
                    <select value={filter} onChange={(e) => setFilter(e.target.value)}>
                        <option value="all">All Requests</option>
                        <option value="pending">Pending</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                    </select>
                </div>
            </div>

            {loading ? (
                <div className="loading">Loading requests...</div>
            ) : (
                <div className="requests-admin-grid">
                    {filteredRequests.map(request => (
                        <div key={request.id} className="admin-request-card">
                            <div className="request-header">
                                <h4>{request.type.replace('_', ' ').toUpperCase()}</h4>
                                <span 
                                    className="status-badge"
                                    style={{ backgroundColor: getStatusColor(request.status) }}
                                >
                                    {request.status.toUpperCase()}
                                </span>
                            </div>
                            
                            <div className="request-details">
                                <p><strong>Submitted by:</strong> {request.submittedBy}</p>
                                <p><strong>Name:</strong> {request.firstName} {request.lastName}</p>
                                <p><strong>Gender:</strong> {request.gender}</p>
                                {request.birthDate && (
                                    <p><strong>Birth Date:</strong> {new Date(request.birthDate).toLocaleDateString()}</p>
                                )}
                                {request.deathDate && (
                                    <p><strong>Death Date:</strong> {new Date(request.deathDate).toLocaleDateString()}</p>
                                )}
                                <p><strong>Submitted:</strong> {new Date(request.createdAt).toLocaleDateString()}</p>
                                {request.description && (
                                    <p><strong>Description:</strong> {request.description}</p>
                                )}
                            </div>

                            {request.documents && request.documents.length > 0 && (
                                <div className="request-documents">
                                    <h5>Documents:</h5>
                                    <ul>
                                        {request.documents.map((doc, index) => (
                                            <li key={index}>
                                                <a href={doc.url} target="_blank" rel="noopener noreferrer">
                                                    {doc.name}
                                                </a>
                                            </li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {request.comments && request.comments.length > 0 && (
                                <div className="request-comments">
                                    <h5>Comments:</h5>
                                    {request.comments.map((comment, index) => (
                                        <div key={index} className="comment">
                                            <div className="comment-header">
                                                <strong>{comment.author}</strong>
                                                <span className="comment-date">
                                                    {new Date(comment.createdAt).toLocaleDateString()}
                                                </span>
                                            </div>
                                            <p>{comment.text}</p>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="admin-actions">
                                {request.status === 'pending' && (
                                    <>
                                        <button 
                                            className="btn btn-success"
                                            onClick={() => handleApprove(request.id)}
                                        >
                                            Approve
                                        </button>
                                        <button 
                                            className="btn btn-danger"
                                            onClick={() => handleReject(request.id)}
                                        >
                                            Reject
                                        </button>
                                    </>
                                )}
                                <button 
                                    className="btn btn-secondary"
                                    onClick={() => addAdminComment(request.id)}
                                >
                                    Add Comment
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {filteredRequests.length === 0 && !loading && (
                <div className="no-requests">
                    <p>No {filter === 'all' ? '' : filter} requests found.</p>
                </div>
            )}
        </div>
    );
};

const Admin = () => {
    return (
        <div className="admin-page">
            <nav className="admin-nav">
                <Link to="/admin" className="admin-nav-link">Dashboard</Link>
                <Link to="/admin/users" className="admin-nav-link">Users</Link>
                <Link to="/admin/settings" className="admin-nav-link">Settings</Link>
            </nav>
            
            <div className="admin-content">
                <Routes>
                    <Route path="/" element={<AdminDashboard />} />
                    <Route path="/users" element={<UserManagement />} />
                    <Route path="/settings" element={<div>Admin Settings (Coming Soon)</div>} />
                </Routes>
            </div>
        </div>
    );
};

export default Admin;