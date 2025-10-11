/**
 * PersonNode component
 * Displays detailed information about a selected person
 */

import React, { useState } from 'react';
import { treeService } from '../../services/tree';
import { toast } from 'react-toastify';

const PersonNode = ({ personData, onClose, onUpdate }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState({
        firstName: personData?.person?.firstName || '',
        lastName: personData?.person?.lastName || '',
        maidenName: personData?.person?.maidenName || '',
        hyphenateName: personData?.person?.hyphenateName || false,
        gender: personData?.person?.gender || '',
        birthDate: personData?.person?.birthDate || '',
        deathDate: personData?.person?.deathDate || ''
    });
    const [isSaving, setIsSaving] = useState(false);

    if (!personData) return null;

    const { person, relationships } = personData;

    // Format display name with maiden name
    const getDisplayName = (p) => {
        const { firstName, lastName, maidenName, hyphenateName } = p;

        if (maidenName && lastName) {
            if (hyphenateName) {
                // Hyphenated: "First Maiden-Last"
                return `${firstName} ${maidenName}-${lastName}`;
            } else {
                // Parentheses: "First (Maiden) Last"
                return `${firstName} (${maidenName}) ${lastName}`;
            }
        } else if (maidenName && !lastName) {
            return `${firstName} ${maidenName}`;
        } else {
            return `${firstName} ${lastName}`;
        }
    };

    // Helper function to get relationship names
    const getRelationshipNames = (type) => {
        // Filter by relationship type
        const filteredRels = relationships.filter(rel => rel.type === type);

        // Deduplicate by person ID (in case of bidirectional relationships)
        const uniqueRels = filteredRels.reduce((acc, rel) => {
            if (!acc.some(r => r.person.id === rel.person.id)) {
                acc.push(rel);
            }
            return acc;
        }, []);

        return uniqueRels
            .map(rel => getDisplayName(rel.person))
            .join(', ');
    };

    const handleInputChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await treeService.updatePerson(person.id, formData);
            toast.success('Person updated successfully!');
            setIsEditing(false);
            if (onUpdate) {
                onUpdate(); // Refresh the tree data
            }
        } catch (error) {
            console.error('Error updating person:', error);
            toast.error('Failed to update person: ' + (error.response?.data?.error || error.message));
        } finally {
            setIsSaving(false);
        }
    };

    const handleCancel = () => {
        setFormData({
            firstName: person.firstName || '',
            lastName: person.lastName || '',
            gender: person.gender || '',
            birthDate: person.birthDate || '',
            deathDate: person.deathDate || ''
        });
        setIsEditing(false);
    };

    const parents = getRelationshipNames('PARENT');
    const children = getRelationshipNames('CHILD');
    const spouses = getRelationshipNames('SPOUSE');
    const siblings = getRelationshipNames('SIBLING');

    return (
        <div className="person-node-overlay">
            <div className="person-node-modal">
                <div className="person-node-header">
                    <h3>{isEditing ? 'Edit Person' : getDisplayName(person)}</h3>
                    <button className="close-btn" onClick={onClose}>
                        <i className="fas fa-times"></i>
                    </button>
                </div>

                <div className="person-node-content">
                    {isEditing ? (
                        <div className="person-edit-form">
                            <div className="form-group">
                                <label>First Name:</label>
                                <input
                                    type="text"
                                    name="firstName"
                                    value={formData.firstName}
                                    onChange={handleInputChange}
                                    className="form-control"
                                />
                            </div>

                            <div className="form-group">
                                <label>Maiden Name:</label>
                                <input
                                    type="text"
                                    name="maidenName"
                                    value={formData.maidenName}
                                    onChange={handleInputChange}
                                    className="form-control"
                                    placeholder="Optional"
                                />
                            </div>

                            <div className="form-group">
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <input
                                        type="checkbox"
                                        name="hyphenateName"
                                        checked={formData.hyphenateName}
                                        onChange={handleInputChange}
                                        id="hyphenateName"
                                    />
                                    <label htmlFor="hyphenateName" style={{ margin: 0, cursor: 'pointer' }}>
                                        Hyphenate
                                    </label>
                                </div>
                            </div>

                            <div className="form-group">
                                <label>Last Name:</label>
                                <input
                                    type="text"
                                    name="lastName"
                                    value={formData.lastName}
                                    onChange={handleInputChange}
                                    className="form-control"
                                />
                            </div>

                            <div className="form-group">
                                <label>Gender:</label>
                                <select
                                    name="gender"
                                    value={formData.gender}
                                    onChange={handleInputChange}
                                    className="form-control"
                                >
                                    <option value="">Select Gender</option>
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>

                            <div className="form-group">
                                <label>Birth Date:</label>
                                <input
                                    type="date"
                                    name="birthDate"
                                    value={formData.birthDate}
                                    onChange={handleInputChange}
                                    className="form-control"
                                />
                            </div>

                            <div className="form-group">
                                <label>Death Date:</label>
                                <input
                                    type="date"
                                    name="deathDate"
                                    value={formData.deathDate}
                                    onChange={handleInputChange}
                                    className="form-control"
                                />
                            </div>
                        </div>
                    ) : (
                        <div className="person-info">
                            <div className="info-group">
                                <label>Gender:</label>
                                <span>{person.gender}</span>
                            </div>

                            {person.birthDate && (
                                <div className="info-group">
                                    <label>Birth Date:</label>
                                    <span>{new Date(person.birthDate).toLocaleDateString()}</span>
                                </div>
                            )}

                            {person.deathDate && (
                                <div className="info-group">
                                    <label>Death Date:</label>
                                    <span>{new Date(person.deathDate).toLocaleDateString()}</span>
                                </div>
                            )}

                            <div className="info-group">
                                <label>ID:</label>
                                <span>{person.id}</span>
                            </div>

                            {person.createdAt && (
                                <div className="info-group">
                                    <label>Added:</label>
                                    <span>{new Date(person.createdAt).toLocaleDateString()}</span>
                                </div>
                            )}

                            {/* Relationship Information */}
                            {parents && (
                                <div className="info-group">
                                    <label>Parents:</label>
                                    <span>{parents}</span>
                                </div>
                            )}

                            {spouses && (
                                <div className="info-group">
                                    <label>Spouse{spouses.includes(',') ? 's' : ''}:</label>
                                    <span>{spouses}</span>
                                </div>
                            )}

                            {siblings && (
                                <div className="info-group">
                                    <label>Siblings:</label>
                                    <span>{siblings}</span>
                                </div>
                            )}

                            {children && (
                                <div className="info-group">
                                    <label>Children:</label>
                                    <span>{children}</span>
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <div className="person-node-actions">
                    {isEditing ? (
                        <>
                            <button
                                className="btn btn-secondary"
                                onClick={handleCancel}
                                disabled={isSaving}
                            >
                                Cancel
                            </button>
                            <button
                                className="btn btn-primary"
                                onClick={handleSave}
                                disabled={isSaving}
                            >
                                {isSaving ? 'Saving...' : 'Save'}
                            </button>
                        </>
                    ) : (
                        <>
                            <button className="btn btn-secondary" onClick={() => setIsEditing(true)}>
                                Update
                            </button>
                            <button className="btn btn-primary" onClick={onClose}>
                                Close
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default PersonNode;