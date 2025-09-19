/**
 * PersonNode component
 * Displays detailed information about a selected person
 */

import React from 'react';

const PersonNode = ({ person, onClose }) => {
    if (!person) return null;

    return (
        <div className="person-node-overlay">
            <div className="person-node-modal">
                <div className="person-node-header">
                    <h3>{person.firstName} {person.lastName}</h3>
                    <button className="close-btn" onClick={onClose}>
                        <i className="fas fa-times"></i>
                    </button>
                </div>
                
                <div className="person-node-content">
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
                    </div>
                </div>
                
                <div className="person-node-actions">
                    <button className="btn btn-primary" onClick={onClose}>
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

export default PersonNode;