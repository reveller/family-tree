/**
 * Family tree visualization component
 * Renders proper generational hierarchy with connecting lines
 */

import React, { useRef, useState, useEffect } from 'react';
import PersonNode from './PersonNode';
import { treeService } from '../../services/tree';
import { toast } from 'react-toastify';
import './TreeVisualization.css';

const TreeVisualization = ({ treeData, onDataUpdate }) => {
    const [selectedPersonData, setSelectedPersonData] = useState(null);
    const [showAddForm, setShowAddForm] = useState(false);
    const [addFormData, setAddFormData] = useState({
        relationshipType: '',
        relatedPerson: null,
        relatedPersonId: null,
        firstName: '',
        lastName: '',
        maidenName: '',
        gender: '',
        birthDate: '',
        deathDate: ''
    });
    const treeRef = useRef(null);
    const containerRef = useRef(null);

    // Pan and zoom state
    const [scale, setScale] = useState(1);
    const [position, setPosition] = useState({ x: 0, y: 0 });
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

    // Zoom and pan handlers
    const handleZoomIn = () => {
        setScale(prevScale => Math.min(prevScale + 0.2, 3));
    };

    const handleZoomOut = () => {
        setScale(prevScale => Math.max(prevScale - 0.2, 0.3));
    };

    const handleZoomReset = () => {
        setScale(1);
        setPosition({ x: 0, y: 0 });
    };

    const handleMouseDown = (e) => {
        // Only start dragging if clicking on the background, not on person cards
        if (e.target === containerRef.current || e.target === treeRef.current) {
            setIsDragging(true);
            setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
        }
    };

    const handleMouseMove = (e) => {
        if (isDragging) {
            setPosition({
                x: e.clientX - dragStart.x,
                y: e.clientY - dragStart.y
            });
        }
    };

    const handleMouseUp = () => {
        setIsDragging(false);
    };

    const handleWheel = (e) => {
        e.preventDefault();
        const delta = e.deltaY * -0.001;
        setScale(prevScale => Math.min(Math.max(prevScale + delta, 0.3), 3));
    };

    // Add event listeners for pan functionality
    useEffect(() => {
        const container = containerRef.current;
        if (container) {
            container.addEventListener('wheel', handleWheel, { passive: false });
            return () => {
                container.removeEventListener('wheel', handleWheel);
            };
        }
    }, []);

    // Function to handle person click and fetch detailed data
    const handlePersonClick = async (personId) => {
        try {
            const detailedPersonData = await treeService.getPerson(personId);
            setSelectedPersonData(detailedPersonData);
        } catch (error) {
            console.error('Error fetching person details:', error);
            toast.error('Failed to load person details');
        }
    };

    // Function to handle person update and refresh tree
    const handlePersonUpdate = () => {
        if (onDataUpdate) {
            onDataUpdate(); // Refresh the tree data
        }
        setSelectedPersonData(null); // Close the modal
    };

    // Function to open add person form
    const handleOpenAddForm = (relationshipType, relatedPerson) => {
        setAddFormData({
            relationshipType,
            relatedPerson,
            relatedPersonId: relatedPerson.id,
            firstName: '',
            lastName: '',
            maidenName: '',
            gender: '',
            birthDate: '',
            deathDate: ''
        });
        setShowAddForm(true);
    };

    // Function to handle add form input changes
    const handleAddFormChange = (e) => {
        const { name, value } = e.target;
        setAddFormData(prev => ({
            ...prev,
            [name]: value
        }));
    };

    // Function to submit add person form
    const handleAddPersonSubmit = async (e) => {
        e.preventDefault();

        // Validate required fields
        if (!addFormData.firstName || !addFormData.lastName || !addFormData.gender) {
            toast.error('First name, last name, and gender are required');
            return;
        }

        try {
            // Strip 'add-' prefix from relationship type for API
            const cleanRelationshipType = addFormData.relationshipType.replace('add-', '');

            await treeService.addPersonWithRelationship({
                firstName: addFormData.firstName.trim(),
                lastName: addFormData.lastName.trim(),
                maidenName: addFormData.maidenName ? addFormData.maidenName.trim() : null,
                gender: addFormData.gender,
                birthDate: addFormData.birthDate || null,
                deathDate: addFormData.deathDate || null,
                relationshipType: cleanRelationshipType,
                relatedPersonId: addFormData.relatedPersonId
            });

            toast.success(`${cleanRelationshipType.charAt(0).toUpperCase() + cleanRelationshipType.slice(1)} added successfully!`);
            setShowAddForm(false);

            // Reset form
            setAddFormData({
                relationshipType: '',
                relatedPerson: null,
                relatedPersonId: null,
                firstName: '',
                lastName: '',
                maidenName: '',
                gender: '',
                birthDate: '',
                deathDate: ''
            });

            // Refresh tree data
            if (onDataUpdate) {
                onDataUpdate();
            }
        } catch (error) {
            console.error('Error adding person:', error);
            toast.error('Failed to add person: ' + (error.response?.data?.error || error.message));
        }
    };

    if (!treeData || treeData.length === 0) {
        return (
            <div className="tree-visualization">
                <div className="tree-controls">
                    <div className="zoom-controls">
                        <button onClick={handleZoomIn} title="Zoom In">
                            <i className="fas fa-plus"></i>
                        </button>
                        <button onClick={handleZoomOut} title="Zoom Out">
                            <i className="fas fa-minus"></i>
                        </button>
                        <button onClick={handleZoomReset} title="Reset View">
                            <i className="fas fa-expand"></i>
                        </button>
                        <span className="zoom-level">{Math.round(scale * 100)}%</span>
                    </div>
                    <div className="legend">
                        <span className="legend-item">
                            <span className="legend-color male"></span> Male
                        </span>
                        <span className="legend-item">
                            <span className="legend-color female"></span> Female
                        </span>
                    </div>
                </div>
                <div style={{padding: '20px', backgroundColor: '#f0f0f0', minHeight: '400px'}}>
                    <p>No tree data available</p>
                </div>
            </div>
        );
    }

    // Organize data by generation based on family relationships
    const organizeByGeneration = (data) => {
        const generations = {};
        const processed = new Set();
        const familyUnits = new Map();
        const personGenerations = new Map(); // Track each person's generation number

        // Build a map of person data for quick lookup
        const personDataMap = new Map();
        data.forEach(personData => {
            personDataMap.set(personData.person.id, personData);
        });

        // Calculate depth (number of descendant generations) for each person
        const calculateDepth = (personId, visited = new Set()) => {
            if (visited.has(personId)) return 0;
            visited.add(personId);

            const personData = personDataMap.get(personId);
            if (!personData) return 0;

            const children = personData.relationships.filter(r => r.type === 'PARENT');
            if (children.length === 0) return 0;

            let maxChildDepth = 0;
            children.forEach(child => {
                const childDepth = calculateDepth(child.person.id, visited);
                maxChildDepth = Math.max(maxChildDepth, childDepth);
            });

            return maxChildDepth + 1;
        };

        // Find root people (those with no parents in the system)
        // Note: In outgoing relationship model, CHILD relationships point TO parents
        // Exclude people who married into a family (their spouse has parents but they don't)
        const findRoots = () => {
            const potentialRoots = [];

            data.forEach(personData => {
                const parents = personData.relationships.filter(r => r.type === 'CHILD');
                if (parents.length === 0) {
                    // Check if this person's spouse has parents
                    const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
                    let isMarriedIn = false;

                    spouses.forEach(spouseRel => {
                        const spouseData = personDataMap.get(spouseRel.person.id);
                        if (spouseData) {
                            const spouseParents = spouseData.relationships.filter(r => r.type === 'CHILD');
                            if (spouseParents.length > 0) {
                                // This person married into a family, not a root
                                isMarriedIn = true;
                            }
                        }
                    });

                    if (!isMarriedIn) {
                        const depth = calculateDepth(personData.person.id);
                        potentialRoots.push({ id: personData.person.id, depth });
                    }
                }
            });

            // Find the maximum depth
            const maxDepth = Math.max(...potentialRoots.map(r => r.depth), 0);

            // Only return people with maximum depth as true roots
            return potentialRoots.filter(r => r.depth === maxDepth).map(r => r.id);
        };

        // Assign generations starting from roots using BFS
        const assignGenerations = () => {
            const roots = findRoots();
            const queue = [];

            // Start with all roots at generation 1
            roots.forEach(rootId => {
                personGenerations.set(rootId, 1);
                queue.push(rootId);
            });

            // BFS to assign generations
            // Note: In outgoing model, PARENT relationships point TO children
            while (queue.length > 0) {
                const personId = queue.shift();
                const currentGen = personGenerations.get(personId);
                const personData = personDataMap.get(personId);

                if (!personData) continue;

                // Find all children (PARENT relationships in outgoing model)
                const children = personData.relationships.filter(r => r.type === 'PARENT');

                children.forEach(child => {
                    const childId = child.person.id;

                    // If child hasn't been assigned yet, or if this would be a higher generation
                    if (!personGenerations.has(childId)) {
                        personGenerations.set(childId, currentGen + 1);
                        queue.push(childId);
                    } else {
                        // Take the max generation (in case child has multiple parents)
                        const existingGen = personGenerations.get(childId);
                        if (currentGen + 1 > existingGen) {
                            personGenerations.set(childId, currentGen + 1);
                        }
                    }
                });

                // Also ensure spouses are in the same generation
                const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
                spouses.forEach(spouse => {
                    const spouseId = spouse.person.id;
                    if (!personGenerations.has(spouseId)) {
                        personGenerations.set(spouseId, currentGen);
                    }
                });
            }

            // Handle any remaining unassigned people by working backwards from their children
            // This handles cases like Mark (parent of Jennie) who wasn't reached in the forward BFS
            let changed = true;
            while (changed) {
                changed = false;
                data.forEach(personData => {
                    if (!personGenerations.has(personData.person.id)) {
                        // This person hasn't been assigned yet
                        // Check if they have any children with assigned generations
                        const children = personData.relationships.filter(r => r.type === 'PARENT');

                        if (children.length > 0) {
                            // Find the minimum generation among children
                            let minChildGen = Infinity;
                            let hasAssignedChild = false;

                            children.forEach(child => {
                                if (personGenerations.has(child.person.id)) {
                                    hasAssignedChild = true;
                                    minChildGen = Math.min(minChildGen, personGenerations.get(child.person.id));
                                }
                            });

                            if (hasAssignedChild) {
                                // Parent should be one generation before earliest child
                                personGenerations.set(personData.person.id, minChildGen - 1);
                                changed = true;
                            }
                        }
                    }
                });
            }

            // Final fallback for any truly orphaned nodes
            data.forEach(personData => {
                if (!personGenerations.has(personData.person.id)) {
                    personGenerations.set(personData.person.id, 1);
                }
            });
        };

        assignGenerations();

        // Now organize into generation structures
        data.forEach(personData => {
            // Skip if this person has already been processed
            if (processed.has(personData.person.id)) return;

            const generation = personGenerations.get(personData.person.id) || 1;

            if (!generations[generation]) generations[generation] = [];

            // Check for spouse relationships
            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');

            if (spouses.length > 0) {
                // Use the first spouse relationship (deduplicate)
                const spouse = spouses[0];

                // Only create family unit if spouse hasn't been processed yet
                if (!processed.has(spouse.person.id)) {
                    // Mark both as processed immediately to prevent duplicate processing
                    processed.add(personData.person.id);
                    processed.add(spouse.person.id);

                    // Create family unit with spouse data from relationship
                    const familyUnit = {
                        type: 'family',
                        person1: personData,
                        person2: {
                            person: spouse.person,
                            relationships: [] // Spouse data from relationship doesn't need relationships
                        },
                        id: `family-${generation}-${generations[generation].length}`
                    };
                    generations[generation].push(familyUnit);

                    // Store family unit for parent-child lookup
                    familyUnits.set(personData.person.id, familyUnit);
                    familyUnits.set(spouse.person.id, familyUnit);
                } else {
                    // Spouse was already processed, just mark this person as processed
                    processed.add(personData.person.id);
                }
            } else {
                // Single person
                processed.add(personData.person.id);

                const singleUnit = {
                    type: 'single',
                    person: personData,
                    id: `single-${generation}-${generations[generation].length}`
                };
                generations[generation].push(singleUnit);
                familyUnits.set(personData.person.id, singleUnit);
            }
        });

        return { generations, familyUnits };
    };

    // Find parent-child relationships for connecting lines
    // Note: In outgoing model, PARENT relationships point TO children
    const findParentChildConnections = (data, familyUnits) => {
        const connections = [];

        data.forEach(personData => {
            const children = personData.relationships.filter(r => r.type === 'PARENT');

            children.forEach(child => {
                const childUnit = familyUnits.get(child.person.id);
                const parentUnit = familyUnits.get(personData.person.id);

                if (childUnit && parentUnit) {
                    connections.push({
                        parentUnit,
                        childUnit,
                        parentId: personData.person.id,
                        childId: child.person.id
                    });
                }
            });
        });

        return connections;
    };

    const { generations, familyUnits } = organizeByGeneration(treeData);
    const generationKeys = Object.keys(generations).sort((a, b) => parseInt(a) - parseInt(b));
    const parentChildConnections = findParentChildConnections(treeData, familyUnits);

    // Debug logging
    console.log('TreeVisualization Debug:', {
        treeData: treeData,
        generations: generations,
        generationKeys: generationKeys,
        familyUnits: familyUnits
    });

    return (
        <div className="tree-visualization">
            <div className="tree-controls">
                <div className="zoom-controls">
                    <button onClick={handleZoomIn} title="Zoom In">
                        <i className="fas fa-plus"></i>
                    </button>
                    <button onClick={handleZoomOut} title="Zoom Out">
                        <i className="fas fa-minus"></i>
                    </button>
                    <button onClick={handleZoomReset} title="Reset View">
                        <i className="fas fa-expand"></i>
                    </button>
                    <span className="zoom-level">{Math.round(scale * 100)}%</span>
                </div>
                <div className="legend">
                    <span className="legend-item">
                        <span className="legend-color male"></span> Male
                    </span>
                    <span className="legend-item">
                        <span className="legend-color female"></span> Female
                    </span>
                    <span className="legend-item">
                        <span className="legend-color other"></span> Other
                    </span>
                </div>
            </div>

            <div
                ref={containerRef}
                className="tree-container"
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                style={{
                    cursor: isDragging ? 'grabbing' : 'grab',
                    overflow: 'auto',
                    width: '100%',
                    height: 'calc(100vh - 80px)',
                    position: 'relative'
                }}
            >
                <div
                    ref={treeRef}
                    style={{
                        padding: '20px',
                        backgroundColor: '#f8f9fa',
                        minHeight: '600px',
                        position: 'relative',
                        transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                        transformOrigin: 'top left',
                        transition: isDragging ? 'none' : 'transform 0.1s ease-out'
                    }}
                >
                <h3 style={{textAlign: 'center', marginBottom: '40px', color: '#2c3e50'}}>
                    Family Tree ({treeData.length} people) - Generational Layout Active
                </h3>

                {/* Generations */}
                {generationKeys.map((genKey, genIndex) => {
                    const generation = generations[genKey];

                    return (
                        <div key={genKey} style={{
                            marginBottom: '60px',
                            padding: '20px',
                            backgroundColor: '#ffffff',
                            borderRadius: '12px',
                            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                        }}>
                            <h4 style={{
                                textAlign: 'center',
                                color: '#495057',
                                marginBottom: '30px',
                                fontSize: '16px'
                            }}>
                                Generation {parseInt(genKey)}
                            </h4>

                            <div style={{
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: '80px',
                                flexWrap: 'wrap'
                            }}>
                                {generation.map((unit, unitIndex) => {
                                    if (unit.type === 'family') {
                                        return (
                                            <div key={unit.id} id={unit.id} style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '20px',
                                                padding: '15px',
                                                backgroundColor: '#fff5f5',
                                                borderRadius: '12px',
                                                border: '2px solid #ffebee'
                                            }}>
                                                <div id={`person-${unit.person1.person.id}`}>
                                                    <PersonCard
                                                        person={unit.person1.person}
                                                        personData={unit.person1}
                                                        onClick={() => handlePersonClick(unit.person1.person.id)}
                                                        onAddRelationship={handleOpenAddForm}
                                                    />
                                                </div>

                                                <div style={{
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    gap: '5px'
                                                }}>
                                                    <div style={{
                                                        width: '30px',
                                                        height: '4px',
                                                        backgroundColor: '#E74C3C',
                                                        borderRadius: '2px'
                                                    }}></div>
                                                    <div style={{
                                                        backgroundColor: '#E74C3C',
                                                        color: 'white',
                                                        fontSize: '12px',
                                                        padding: '3px 6px',
                                                        borderRadius: '8px',
                                                        fontWeight: 'bold'
                                                    }}>
                                                        ❤️
                                                    </div>
                                                    <div style={{
                                                        width: '30px',
                                                        height: '4px',
                                                        backgroundColor: '#E74C3C',
                                                        borderRadius: '2px'
                                                    }}></div>
                                                </div>

                                                <div id={`person-${unit.person2.person.id}`}>
                                                    <PersonCard
                                                        person={unit.person2.person}
                                                        personData={unit.person2}
                                                        onClick={() => handlePersonClick(unit.person2.person.id)}
                                                        onAddRelationship={handleOpenAddForm}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    } else {
                                        return (
                                            <div key={unit.id} id={unit.id}>
                                                <div id={`person-${unit.person.person.id}`}>
                                                    <PersonCard
                                                        person={unit.person.person}
                                                        personData={unit.person}
                                                        onClick={() => handlePersonClick(unit.person.person.id)}
                                                        onAddRelationship={handleOpenAddForm}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    }
                                })}
                            </div>
                        </div>
                    );
                })}

                {/* SVG overlay for parent-child connecting lines */}
                <svg
                    style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        pointerEvents: 'none',
                        zIndex: 1
                    }}
                >
                    {parentChildConnections.map((connection, index) => {
                        // Get DOM elements for the parent family unit and specific child person
                        const parentUnitElement = document.getElementById(connection.parentUnit.id);
                        const childPersonElement = document.getElementById(`person-${connection.childId}`);

                        if (!parentUnitElement || !childPersonElement || !treeRef.current) {
                            return null;
                        }

                        const treeRect = treeRef.current.getBoundingClientRect();
                        const parentRect = parentUnitElement.getBoundingClientRect();
                        const childRect = childPersonElement.getBoundingClientRect();

                        // Calculate relative positions within the tree container
                        const parentX = parentRect.left - treeRect.left + parentRect.width / 2;
                        const parentY = parentRect.bottom - treeRect.top;
                        const childX = childRect.left - treeRect.left + childRect.width / 2;
                        const childY = childRect.top - treeRect.top;

                        // Create a path from parent to child
                        const midY = parentY + (childY - parentY) / 2;

                        return (
                            <g key={`connection-${index}`}>
                                <path
                                    d={`M ${parentX} ${parentY}
                                        L ${parentX} ${midY}
                                        L ${childX} ${midY}
                                        L ${childX} ${childY}`}
                                    stroke="#4A90E2"
                                    strokeWidth="3"
                                    fill="none"
                                    strokeDasharray="none"
                                />
                                <circle
                                    cx={childX}
                                    cy={childY}
                                    r="4"
                                    fill="#4A90E2"
                                />
                            </g>
                        );
                    })}
                </svg>

                    <div style={{
                        textAlign: 'center',
                        marginTop: '30px',
                        padding: '15px',
                        backgroundColor: '#e9ecef',
                        borderRadius: '8px',
                        color: '#495057'
                    }}>
                        Click on any person to view detailed information • Drag to pan • Scroll to zoom
                    </div>
                </div>
            </div>

            {selectedPersonData && (
                <PersonNode
                    personData={selectedPersonData}
                    onClose={() => setSelectedPersonData(null)}
                    onUpdate={handlePersonUpdate}
                />
            )}

            {showAddForm && (
                <div className="person-node-overlay">
                    <div className="person-node-modal">
                        <div className="person-node-header">
                            <h3>Add {addFormData.relationshipType.replace('add-', '').charAt(0).toUpperCase() + addFormData.relationshipType.replace('add-', '').slice(1)}</h3>
                            <button className="close-btn" onClick={() => setShowAddForm(false)}>
                                <i className="fas fa-times"></i>
                            </button>
                        </div>

                        <form onSubmit={handleAddPersonSubmit}>
                            <div className="person-node-content">
                                <div className="person-edit-form">
                                    <div className="form-group">
                                        <label>Related To:</label>
                                        <input
                                            type="text"
                                            value={`${addFormData.relatedPerson?.firstName || ''} ${addFormData.relatedPerson?.lastName || ''}`}
                                            disabled
                                            className="form-control"
                                            style={{ backgroundColor: '#f8f9fa', cursor: 'not-allowed' }}
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>First Name: *</label>
                                        <input
                                            type="text"
                                            name="firstName"
                                            value={addFormData.firstName}
                                            onChange={handleAddFormChange}
                                            required
                                            className="form-control"
                                            placeholder="Enter first name"
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Last Name: *</label>
                                        <input
                                            type="text"
                                            name="lastName"
                                            value={addFormData.lastName}
                                            onChange={handleAddFormChange}
                                            required
                                            className="form-control"
                                            placeholder="Enter last name"
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Maiden Name:</label>
                                        <input
                                            type="text"
                                            name="maidenName"
                                            value={addFormData.maidenName}
                                            onChange={handleAddFormChange}
                                            className="form-control"
                                            placeholder="Enter maiden name (optional)"
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Gender: *</label>
                                        <select
                                            name="gender"
                                            value={addFormData.gender}
                                            onChange={handleAddFormChange}
                                            required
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
                                            value={addFormData.birthDate}
                                            onChange={handleAddFormChange}
                                            className="form-control"
                                        />
                                    </div>

                                    <div className="form-group">
                                        <label>Death Date:</label>
                                        <input
                                            type="date"
                                            name="deathDate"
                                            value={addFormData.deathDate}
                                            onChange={handleAddFormChange}
                                            className="form-control"
                                        />
                                    </div>
                                </div>
                            </div>

                            <div className="person-node-actions">
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => setShowAddForm(false)}
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="btn btn-primary"
                                >
                                    Add {addFormData.relationshipType.replace('add-', '').charAt(0).toUpperCase() + addFormData.relationshipType.replace('add-', '').slice(1)}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

// PersonCard component
const PersonCard = ({ person, onClick, personData, onAddRelationship }) => {
    const birthYear = person.birthDate ? new Date(person.birthDate).getFullYear() : '?';
    const gender = person.gender ? person.gender.toLowerCase() : 'other';
    const isMale = gender === 'male';
    const isFemale = gender === 'female';
    const isOther = gender === 'other';

    // Format display name with maiden name
    const getDisplayName = () => {
        const { firstName, lastName, maidenName, hyphenateName } = person;

        if (maidenName && lastName) {
            if (hyphenateName) {
                // Hyphenated: "First Maiden-Last"
                return `${firstName} ${maidenName}-${lastName}`;
            } else {
                // Parentheses: "First (Maiden) Last"
                return `${firstName} (${maidenName}) ${lastName}`;
            }
        } else if (maidenName && !lastName) {
            // Only maiden name, no last name: "First Maiden"
            return `${firstName} ${maidenName}`;
        } else {
            // Standard: "First Last"
            return `${firstName} ${lastName}`;
        }
    };

    const handleActionClick = (e, action) => {
        e.stopPropagation(); // Prevent card click when clicking action buttons

        if (onAddRelationship) {
            onAddRelationship(action, person);
        }
    };

    // Get border color based on gender
    const getBorderColor = () => {
        if (isMale) return '#4A90E2';
        if (isFemale) return '#E24A90';
        return '#9B59B6'; // Purple for other
    };

    // Get gender icon and color
    const getGenderIcon = () => {
        if (isMale) return '♂';
        if (isFemale) return '♀';
        return '⚧'; // Transgender symbol for other
    };

    const getGenderColor = () => {
        if (isMale) return '#4A90E2';
        if (isFemale) return '#E24A90';
        return '#9B59B6'; // Purple for other
    };

    return (
        <div
            style={{
                border: '2px solid #dee2e6',
                padding: '15px',
                borderRadius: '12px',
                backgroundColor: 'white',
                minWidth: '160px',
                textAlign: 'center',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
                borderColor: getBorderColor(),
                position: 'relative'
            }}
            onClick={onClick}
            onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 4px 8px rgba(0,0,0,0.15)';
                // Show all action buttons on hover
                const actionButtons = e.currentTarget.querySelectorAll('.action-button');
                actionButtons.forEach(button => button.style.opacity = '1');
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
                // Hide all action buttons when not hovering
                const actionButtons = e.currentTarget.querySelectorAll('.action-button');
                actionButtons.forEach(button => button.style.opacity = '0');
            }}
        >
            {/* Add Parent - Top Center */}
            <button
                className="action-button add-parent"
                onClick={(e) => handleActionClick(e, 'add-parent')}
                style={{
                    position: 'absolute',
                    top: '-12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: '#8e44ad',
                    border: '2px solid white',
                    borderRadius: '50%',
                    width: '24px',
                    height: '24px',
                    color: 'white',
                    fontSize: '12px',
                    cursor: 'pointer',
                    opacity: '0',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
                onMouseEnter={(e) => e.target.style.background = '#732d91'}
                onMouseLeave={(e) => e.target.style.background = '#8e44ad'}
                title="Add Parent"
            >
                ⬆️
            </button>

            {/* Add Spouse - Left Center */}
            <button
                className="action-button add-spouse"
                onClick={(e) => handleActionClick(e, 'add-spouse')}
                style={{
                    position: 'absolute',
                    left: '-12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: '#e74c3c',
                    border: '2px solid white',
                    borderRadius: '50%',
                    width: '24px',
                    height: '24px',
                    color: 'white',
                    fontSize: '12px',
                    cursor: 'pointer',
                    opacity: '0',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
                onMouseEnter={(e) => e.target.style.background = '#c0392b'}
                onMouseLeave={(e) => e.target.style.background = '#e74c3c'}
                title="Add Spouse"
            >
                ❤️
            </button>

            {/* Add Sibling - Right Center */}
            <button
                className="action-button add-sibling"
                onClick={(e) => handleActionClick(e, 'add-sibling')}
                style={{
                    position: 'absolute',
                    right: '-12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    background: '#3498db',
                    border: '2px solid white',
                    borderRadius: '50%',
                    width: '24px',
                    height: '24px',
                    color: 'white',
                    fontSize: '12px',
                    cursor: 'pointer',
                    opacity: '0',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
                onMouseEnter={(e) => e.target.style.background = '#2980b9'}
                onMouseLeave={(e) => e.target.style.background = '#3498db'}
                title="Add Sibling"
            >
                👫
            </button>

            {/* Add Child - Bottom Center */}
            <button
                className="action-button add-child"
                onClick={(e) => handleActionClick(e, 'add-child')}
                style={{
                    position: 'absolute',
                    bottom: '-12px',
                    left: '50%',
                    transform: 'translateX(-50%)',
                    background: '#27ae60',
                    border: '2px solid white',
                    borderRadius: '50%',
                    width: '24px',
                    height: '24px',
                    color: 'white',
                    fontSize: '12px',
                    cursor: 'pointer',
                    opacity: '0',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
                onMouseEnter={(e) => e.target.style.background = '#229954'}
                onMouseLeave={(e) => e.target.style.background = '#27ae60'}
                title="Add Child"
            >
                ⬇️
            </button>

            {/* Gender icon */}
            <div style={{
                width: '40px',
                height: '40px',
                borderRadius: '50%',
                backgroundColor: getGenderColor(),
                color: 'white',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '18px',
                fontWeight: 'bold',
                margin: '0 auto 10px'
            }}>
                {getGenderIcon()}
            </div>

            <h4 style={{margin: '0 0 8px 0', color: '#2c3e50', fontSize: '16px'}}>
                {getDisplayName()}
            </h4>
            <p style={{margin: '0', color: '#666', fontSize: '14px'}}>
                {person.deathDate ? (
                    <>
                        {birthYear} - {new Date(person.deathDate).getFullYear()}
                    </>
                ) : (
                    <>b. {birthYear}</>
                )}
            </p>
        </div>
    );
};

export default TreeVisualization;