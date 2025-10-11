/**
 * AddPersonForm Component
 * Reusable form for adding family members (siblings, spouses, parents, children)
 */

import React, { useState } from 'react';
import './AddPersonForm.css';

const AddPersonForm = ({ 
    isOpen, 
    onClose, 
    onSubmit, 
    relationshipType, 
    relatedPerson,
    title 
}) => {
    const [formData, setFormData] = useState({
        firstName: '',
        lastName: '',
        birthDate: '',
        deathDate: '',
        gender: 'male'
    });

    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleInputChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            await onSubmit({
                ...formData,
                relationshipType,
                relatedPersonId: relatedPerson.id
            });
            
            // Reset form
            setFormData({
                firstName: '',
                lastName: '',
                birthDate: '',
                deathDate: '',
                gender: 'male'
            });
            
            onClose();
        } catch (error) {
            console.error('Error adding person:', error);
            alert('Failed to add person. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const getDefaultLastName = () => {
        switch (relationshipType) {
            case 'sibling':
                return relatedPerson.lastName;
            case 'child':
                return relatedPerson.lastName;
            case 'parent':
                return relatedPerson.lastName;
            case 'spouse':
                return ''; // Let user decide
            default:
                return '';
        }
    };

    // Set default last name when form opens
    React.useEffect(() => {
        if (isOpen && relatedPerson) {
            setFormData(prev => ({
                ...prev,
                lastName: getDefaultLastName()
            }));
        }
    }, [isOpen, relatedPerson, relationshipType]);

    if (!isOpen) return null;

    return (
        <div className="add-person-overlay">
            <div className="add-person-modal">
                <div className="add-person-header">
                    <h3>{title || `Add ${relationshipType}`}</h3>
                    <button 
                        className="close-btn" 
                        onClick={onClose}
                        disabled={isSubmitting}
                    >
                        ×
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="add-person-form">
                    <div className="form-group">
                        <label htmlFor="firstName">First Name *</label>
                        <input
                            type="text"
                            id="firstName"
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleInputChange}
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="lastName">Last Name *</label>
                        <input
                            type="text"
                            id="lastName"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleInputChange}
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="gender">Gender *</label>
                        <select
                            id="gender"
                            name="gender"
                            value={formData.gender}
                            onChange={handleInputChange}
                            required
                            disabled={isSubmitting}
                        >
                            <option value="male">Male</option>
                            <option value="female">Female</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label htmlFor="birthDate">Birth Date</label>
                        <input
                            type="date"
                            id="birthDate"
                            name="birthDate"
                            value={formData.birthDate}
                            onChange={handleInputChange}
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="deathDate">Death Date</label>
                        <input
                            type="date"
                            id="deathDate"
                            name="deathDate"
                            value={formData.deathDate}
                            onChange={handleInputChange}
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="relationship-info">
                        <p>
                            Adding {relationshipType} for: 
                            <strong> {relatedPerson.firstName} {relatedPerson.lastName}</strong>
                        </p>
                    </div>

                    <div className="form-actions">
                        <button 
                            type="button" 
                            onClick={onClose}
                            className="btn btn-secondary"
                            disabled={isSubmitting}
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit" 
                            className="btn btn-primary"
                            disabled={isSubmitting}
                        >
                            {isSubmitting ? 'Adding...' : `Add ${relationshipType}`}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default AddPersonForm;