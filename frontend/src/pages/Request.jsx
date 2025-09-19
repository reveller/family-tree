/**
 * Request page component
 * Allows users to submit and view their family data requests
 */

import React, { useState, useEffect } from 'react';
import RequestForm from '../components/Forms/RequestForm';
import { requestService } from '../services/api';
import { toast } from 'react-toastify';

const Request = () => {
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showForm, setShowForm] = useState(false);

    useEffect(() => {
        loadRequests();
    }, []);

    const loadRequests = async () => {
        setLoading(true);
        try {
            const response = await requestService.getRequests();
            setRequests(response.data);
        } catch (error) {
            toast.error('Failed to load requests');
        } finally {
            setLoading(false);
        }
    };

    const handleRequestSuccess = (response) => {
        setShowForm(false);
        loadRequests();
    };

    // const addComment = async (requestId, comment) => {
    //     try {
    //         await requestService.addComment(requestId, comment);
    //         toast.success('Comment added successfully');
    //         loadRequests();
    //     } catch (error) {
    //         toast.error('Failed to add comment');
    //     }
    // };

    const getStatusColor = (status) => {
        switch (status) {
            case 'pending': return '#f39c12';
            case 'approved': return '#27ae60';
            case 'rejected': return '#e74c3c';
            default: return '#95a5a6';
        }
    };

    return (
        <div className="request-page">
            <div className="request-header">
                <h2>Family Data Requests</h2>
                <button 
                    className="btn btn-primary"
                    onClick={() => setShowForm(!showForm)}
                >
                    {showForm ? 'Cancel' : 'New Request'}
                </button>
            </div>

            {showForm && (
                <div className="request-form-container">
                    <RequestForm onSuccess={handleRequestSuccess} />
                </div>
            )}

            <div className="requests-list">
                <h3>Your Requests</h3>
                
                {loading ? (
                    <div className="loading">Loading requests...</div>
                ) : requests.length === 0 ? (
                    <div className="no-requests">
                        <p>You haven't submitted any requests yet.</p>
                        <button 
                            className="btn btn-primary"
                            onClick={() => setShowForm(true)}
                        >
                            Submit Your First Request
                        </button>
                    </div>
                ) : (
                    <div className="requests-grid">
                        {requests.map(request => (
                            <div key={request.id} className="request-card">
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
                                    <p><strong>Name:</strong> {request.firstName} {request.lastName}</p>
                                    {request.birthDate && (
                                        <p><strong>Birth Date:</strong> {new Date(request.birthDate).toLocaleDateString()}</p>
                                    )}
                                    <p><strong>Submitted:</strong> {new Date(request.createdAt).toLocaleDateString()}</p>
                                    {request.description && (
                                        <p><strong>Description:</strong> {request.description}</p>
                                    )}
                                </div>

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

                                {request.status === 'rejected' && request.rejectionReason && (
                                    <div className="rejection-reason">
                                        <strong>Rejection Reason:</strong> {request.rejectionReason}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Request;