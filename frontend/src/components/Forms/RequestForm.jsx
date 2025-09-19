/**
 * Form for submitting family data requests
 * Includes document upload functionality
 */

import React, { useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { requestService } from '../../services/api';
import { toast } from 'react-toastify';
import './RequestForm.css';

const RequestForm = ({ onSuccess }) => {
    const [formData, setFormData] = useState({
        type: 'add_person',
        firstName: '',
        lastName: '',
        birthDate: '',
        deathDate: '',
        gender: 'male',
        relationshipType: '',
        relatedPersonId: '',
        description: ''
    });
    const [documents, setDocuments] = useState([]);
    const [submitting, setSubmitting] = useState(false);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        accept: {
            'image/*': ['.png', '.jpg', '.jpeg', '.gif'],
            'application/pdf': ['.pdf']
        },
        maxSize: 10485760, // 10MB
        onDrop: acceptedFiles => {
            setDocuments([...documents, ...acceptedFiles]);
        }
    });

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);

        try {
            // Create request
            const requestData = new FormData();
            Object.keys(formData).forEach(key => {
                requestData.append(key, formData[key]);
            });

            // Add documents
            documents.forEach(doc => {
                requestData.append('documents', doc);
            });

            const response = await requestService.createRequest(requestData);
            toast.success('Request submitted successfully!');
            
            // Reset form
            setFormData({
                type: 'add_person',
                firstName: '',
                lastName: '',
                birthDate: '',
                deathDate: '',
                gender: 'male',
                relationshipType: '',
                relatedPersonId: '',
                description: ''
            });
            setDocuments([]);
            
            if (onSuccess) {
                onSuccess(response);
            }
        } catch (error) {
            toast.error('Failed to submit request');
            console.error(error);
        } finally {
            setSubmitting(false);
        }
    };

    const removeDocument = (index) => {
        setDocuments(documents.filter((_, i) => i !== index));
    };

    return (
        <form className="request-form" onSubmit={handleSubmit}>
            <h2>Submit Family Data Request</h2>
            
            <div className="form-section">
                <h3>Request Type</h3>
                <div className="form-group">
                    <label className="form-label">Type</label>
                    <select
                        name="type"
                        value={formData.type}
                        onChange={handleChange}
                        className="form-control"
                        required
                    >
                        <option value="add_person">Add New Person</option>
                        <option value="update_person">Update Existing Person</option>
                        <option value="add_relationship">Add Relationship</option>
                    </select>
                </div>
            </div>

            <div className="form-section">
                <h3>Person Information</h3>
                <div className="form-row">
                    <div className="form-group">
                        <label className="form-label">First Name</label>
                        <input
                            type="text"
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleChange}
                            className="form-control"
                            required
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Last Name</label>
                        <input
                            type="text"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleChange}
                            className="form-control"
                            required
                        />
                    </div>
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label className="form-label">Birth Date</label>
                        <input
                            type="date"
                            name="birthDate"
                            value={formData.birthDate}
                            onChange={handleChange}
                            className="form-control"
                        />
                    </div>
                    <div className="form-group">
                        <label className="form-label">Death Date (if applicable)</label>
                        <input
                            type="date"
                            name="deathDate"
                            value={formData.deathDate}
                            onChange={handleChange}
                            className="form-control"
                        />
                    </div>
                </div>

                <div className="form-group">
                    <label className="form-label">Gender</label>
                    <select
                        name="gender"
                        value={formData.gender}
                        onChange={handleChange}
                        className="form-control"
                        required
                    >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                        <option value="other">Other</option>
                    </select>
                </div>
            </div>

            <div className="form-section">
                <h3>Additional Information</h3>
                <div className="form-group">
                    <label className="form-label">Description/Notes</label>
                    <textarea
                        name="description"
                        value={formData.description}
                        onChange={handleChange}
                        className="form-control"
                        rows="4"
                        placeholder="Provide any additional information about this request..."
                        required
                    />
                </div>
            </div>

            <div className="form-section">
                <h3>Supporting Documents</h3>
                <div {...getRootProps()} className="dropzone">
                    <input {...getInputProps()} />
                    {isDragActive ? (
                        <p>Drop the files here...</p>
                    ) : (
                        <div>
                            <i className="fas fa-cloud-upload-alt"></i>
                            <p>Drag & drop documents here, or click to select</p>
                            <small>Accepted: Images (PNG, JPG, GIF) and PDFs (max 10MB)</small>
                        </div>
                    )}
                </div>

                {documents.length > 0 && (
                    <div className="document-list">
                        <h4>Selected Documents:</h4>
                        {documents.map((doc, index) => (
                            <div key={index} className="document-item">
                                <span>{doc.name} ({(doc.size / 1024 / 1024).toFixed(2)} MB)</span>
                                <button
                                    type="button"
                                    onClick={() => removeDocument(index)}
                                    className="btn-remove"
                                >
                                    Remove
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <div className="form-actions">
                <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={submitting}
                >
                    {submitting ? 'Submitting...' : 'Submit Request'}
                </button>
            </div>
        </form>
    );
};

export default RequestForm;
