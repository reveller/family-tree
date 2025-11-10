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
    const [expandedSiblings, setExpandedSiblings] = useState(new Set()); // Track which people have their siblings expanded
    const [expandedAncestors, setExpandedAncestors] = useState(new Set()); // Track which people have their ancestors expanded
    const [visibleLineages, setVisibleLineages] = useState(new Set(['Feltner'])); // Track which family lineages are visible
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

    // Toggle sibling expansion for a person
    const toggleSiblingExpansion = (personId) => {
        setExpandedSiblings(prev => {
            const newSet = new Set(prev);
            if (newSet.has(personId)) {
                newSet.delete(personId);
            } else {
                newSet.add(personId);
            }
            return newSet;
        });
    };

    // Check if a person has siblings
    const hasSiblings = (personData) => {
        if (!personData || !personData.relationships) return false;
        return personData.relationships.some(r => r.type === 'SIBLING');
    };

    // Toggle ancestor expansion for a person
    const toggleAncestorExpansion = (personId) => {
        setExpandedAncestors(prev => {
            const newSet = new Set(prev);
            if (newSet.has(personId)) {
                newSet.delete(personId);
            } else {
                newSet.add(personId);
            }
            return newSet;
        });
    };

    // Check if a person has parents
    const hasParents = (personData) => {
        if (!personData || !personData.relationships) return false;
        const result = personData.relationships.some(r => r.type === 'CHILD');

        // Debug logging for Dawn and Jennie
        if (personData.person && (personData.person.firstName === 'Dawn' || personData.person.firstName === 'Jennie')) {
            console.log(`hasParents for ${personData.person.firstName}:`, result,
                'Parent relationships:', personData.relationships.filter(r => r.type === 'CHILD').map(r => r.person.firstName));
        }

        return result;
    };

    // Get ancestors up to N generations - will be redefined with filtered data
    const getAncestors = (personData, generations = 2, dataSource = treeData) => {
        const ancestors = [];
        const visited = new Set();

        const collectAncestors = (data, currentGen) => {
            if (currentGen > generations || !data || visited.has(data.person.id)) return;
            visited.add(data.person.id);

            const parents = data.relationships.filter(r => r.type === 'CHILD');

            if (parents.length > 0) {
                const parentLevel = [];
                parents.forEach(parentRel => {
                    const parentData = dataSource.find(p => p.person.id === parentRel.person.id);
                    if (parentData) {
                        parentLevel.push(parentData);
                        collectAncestors(parentData, currentGen + 1);
                    }
                });

                if (parentLevel.length > 0) {
                    ancestors.push({ generation: currentGen, people: parentLevel });
                }
            }
        };

        collectAncestors(personData, 1);
        return ancestors;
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

                    // Only process if child exists in our dataset
                    if (!personDataMap.has(childId)) return;

                    // If child hasn't been assigned yet, or if this would be a higher generation
                    if (!personGenerations.has(childId)) {
                        personGenerations.set(childId, currentGen + 1);
                        queue.push(childId);
                    } else {
                        // Take the min generation (children should be at earliest possible generation)
                        const existingGen = personGenerations.get(childId);
                        if (currentGen + 1 < existingGen) {
                            personGenerations.set(childId, currentGen + 1);
                            queue.push(childId); // Re-queue to update their descendants
                        }
                    }
                });

                // Also ensure spouses are in the same generation
                const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
                spouses.forEach(spouse => {
                    const spouseId = spouse.person.id;
                    // Only process if spouse exists in our dataset
                    if (!personDataMap.has(spouseId)) return;

                    if (!personGenerations.has(spouseId)) {
                        personGenerations.set(spouseId, currentGen);
                        queue.push(spouseId); // Add spouse to queue to process their children
                    }
                });
            }

            // Handle any remaining unassigned people by working backwards from their children
            // This handles cases like Mark (parent of Jennie) who wasn't reached in the forward BFS
            let changed = true;
            let iterations = 0;
            while (changed && iterations < 10) {
                changed = false;
                iterations++;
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
                                const parentGen = minChildGen - 1;
                                personGenerations.set(personData.person.id, parentGen);
                                console.log(`Backward assignment: ${personData.person.firstName} ${personData.person.lastName} -> Generation ${parentGen} (child in Gen ${minChildGen})`);
                                changed = true;

                                // Also assign spouse to same generation
                                const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
                                spouses.forEach(spouse => {
                                    if (!personGenerations.has(spouse.person.id)) {
                                        personGenerations.set(spouse.person.id, parentGen);
                                        console.log(`Assigning spouse ${spouse.person.firstName} ${spouse.person.lastName} -> Generation ${parentGen}`);
                                    }
                                });

                                // Now process this parent's OTHER children who may not have been assigned yet
                                children.forEach(child => {
                                    const childPersonData = personDataMap.get(child.person.id);
                                    if (childPersonData) {
                                        // Check if this child has siblings (other children of same parent) who need assignment
                                        const childSiblings = childPersonData.relationships.filter(r => r.type === 'SIBLING');
                                        childSiblings.forEach(sibling => {
                                            if (!personGenerations.has(sibling.person.id)) {
                                                personGenerations.set(sibling.person.id, minChildGen);
                                                console.log(`Assigning sibling ${sibling.person.firstName} ${sibling.person.lastName} -> Generation ${minChildGen}`);
                                                changed = true;
                                            }
                                        });
                                    }
                                });
                            }
                        }
                    }
                });
            }

            // Final fallback for any truly orphaned nodes
            data.forEach(personData => {
                if (!personGenerations.has(personData.person.id)) {
                    console.log(`ORPHANED NODE: ${personData.person.firstName} ${personData.person.lastName} - assigning to Generation 1`);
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

                    // Find spouse's full data to preserve their relationships
                    const spouseFullData = data.find(p => p.person.id === spouse.person.id);

                    // Create family unit with spouse data from relationship
                    const familyUnit = {
                        type: 'family',
                        person1: personData,
                        person2: spouseFullData || {
                            person: spouse.person,
                            relationships: [] // Fallback if spouse data not found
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

    // Assign lineage colors based on root family units
    const assignLineageColors = (data, generations, familyUnits) => {
        const lineageColors = new Map(); // personId -> color
        const rootColors = ['#4A90E2', '#E74C3C', '#27AE60', '#9B59B6', '#F39C12', '#1ABC9C', '#E67E22', '#3498DB'];
        let colorIndex = 0;

        // Find all root people (those with no parents who aren't married into another family)
        const rootPeople = data.filter(personData => {
            const parents = personData.relationships.filter(r => r.type === 'CHILD');
            if (parents.length > 0) return false; // Has parents, not a root

            // Check if this person married into a family (their spouse has parents)
            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
            for (const spouseRel of spouses) {
                const spouseData = data.find(d => d.person.id === spouseRel.person.id);
                if (spouseData) {
                    const spouseParents = spouseData.relationships.filter(r => r.type === 'CHILD');
                    if (spouseParents.length > 0) {
                        // Spouse has parents, so this person married into that family
                        return false;
                    }
                }
            }

            return true; // No parents and didn't marry into a family
        });

        console.log('Root people (no parents, not married in):', rootPeople.map(p => `${p.person.firstName} ${p.person.lastName}`));

        // Group root people into family units
        const processedRoots = new Set();
        const rootFamilies = [];

        rootPeople.forEach(personData => {
            if (processedRoots.has(personData.person.id)) return;

            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');

            if (spouses.length > 0) {
                // Check if spouse is also a root
                const spouseData = rootPeople.find(p => p.person.id === spouses[0].person.id);
                if (spouseData) {
                    // Both are roots - create family unit
                    rootFamilies.push({
                        type: 'family',
                        person1: personData,
                        person2: spouseData
                    });
                    processedRoots.add(personData.person.id);
                    processedRoots.add(spouseData.person.id);
                } else {
                    // Only this person is a root (married into another family)
                    rootFamilies.push({
                        type: 'single',
                        person: personData
                    });
                    processedRoots.add(personData.person.id);
                }
            } else {
                // Single root person
                rootFamilies.push({
                    type: 'single',
                    person: personData
                });
                processedRoots.add(personData.person.id);
            }
        });

        rootFamilies.forEach(unit => {
            const color = rootColors[colorIndex % rootColors.length];
            colorIndex++;

            // Assign color to this root family unit
            if (unit.type === 'family') {
                lineageColors.set(unit.person1.person.id, color);
                lineageColors.set(unit.person2.person.id, color);
            } else {
                lineageColors.set(unit.person.person.id, color);
            }
        });

        // BFS to propagate colors down to descendants
        const queue = [];

        // Start with all root families
        rootFamilies.forEach(unit => {
            if (unit.type === 'family') {
                queue.push(unit.person1.person.id);
                queue.push(unit.person2.person.id);
            } else {
                queue.push(unit.person.person.id);
            }
        });

        const visited = new Set();

        while (queue.length > 0) {
            const personId = queue.shift();

            if (visited.has(personId)) continue;
            visited.add(personId);

            const parentColor = lineageColors.get(personId);
            if (!parentColor) continue;

            // Find this person's data
            const personData = data.find(d => d.person.id === personId);
            if (!personData) continue;

            // Propagate color to all children
            const children = personData.relationships.filter(r => r.type === 'PARENT');
            children.forEach(child => {
                if (!lineageColors.has(child.person.id)) {
                    lineageColors.set(child.person.id, parentColor);
                    queue.push(child.person.id);
                }
            });

            // Also propagate to spouse if they don't have a color yet
            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
            spouses.forEach(spouse => {
                if (!lineageColors.has(spouse.person.id)) {
                    lineageColors.set(spouse.person.id, parentColor);
                    queue.push(spouse.person.id);
                }
            });
        }

        return lineageColors;
    };

    // Filter to show selected lineages (and their spouses)
    const filterByLineages = (data, lineageNames) => {
        if (lineageNames.size === 0) return data; // Show all if no filter

        const includedPeople = new Set();

        // For each lineage name, find roots and trace descendants
        lineageNames.forEach(lineageName => {
            // Find all people with this lastName who have no parents (true roots)
            const lineageRoots = data.filter(p =>
                p.person.lastName === lineageName &&
                !p.relationships.some(r => r.type === 'CHILD')
            );

            // If no roots found, try to find any person with this name and work up to their root
            let rootsToUse = lineageRoots;

            if (rootsToUse.length === 0) {
                const anyPerson = data.find(p => p.person.lastName === lineageName);
                if (!anyPerson) return; // No people with this name

                // Work up to find their root ancestor
                let current = anyPerson;
                while (true) {
                    const parents = current.relationships.filter(r => r.type === 'CHILD');
                    if (parents.length === 0) {
                        rootsToUse = [current];
                        break;
                    }
                    const parentData = data.find(p => p.person.id === parents[0].person.id);
                    if (!parentData) {
                        rootsToUse = [current];
                        break;
                    }
                    current = parentData;
                }
            }

            // BFS to add all descendants and spouses
            const queue = rootsToUse.map(r => r.person.id);

            while (queue.length > 0) {
                const personId = queue.shift();
                if (includedPeople.has(personId)) continue;

                includedPeople.add(personId);
                const personData = data.find(p => p.person.id === personId);

                if (personData) {
                    // Add children
                    personData.relationships
                        .filter(r => r.type === 'PARENT')
                        .forEach(child => queue.push(child.person.id));

                    // Add spouses
                    personData.relationships
                        .filter(r => r.type === 'SPOUSE')
                        .forEach(spouse => queue.push(spouse.person.id));
                }
            }
        });

        return data.filter(p => includedPeople.has(p.person.id));
    };

    const filteredData = filterByLineages(treeData, visibleLineages);

    // Debug: Check Dawn and Jennie's relationships
    const dawnData = filteredData.find(p => p.person.firstName === 'Dawn');
    const jennieData = filteredData.find(p => p.person.firstName === 'Jennie');
    if (dawnData) {
        console.log('Dawn in filtered data:', dawnData.person.firstName, dawnData.person.lastName,
            'Parent rels:', dawnData.relationships.filter(r => r.type === 'CHILD').map(r => `${r.person.firstName} ${r.person.lastName}`));
    }
    if (jennieData) {
        console.log('Jennie in filtered data:', jennieData.person.firstName, jennieData.person.lastName,
            'Parent rels:', jennieData.relationships.filter(r => r.type === 'CHILD').map(r => `${r.person.firstName} ${r.person.lastName}`));
    }

    // Keep original relationships intact - we'll need them for ancestor expansion
    // But we still need to track which people are currently displayed for filtering duplicate ancestors
    const filteredIds = new Set(filteredData.map(p => p.person.id));
    const cleanedFilteredData = filteredData; // No longer cleaning relationships!

    // Now organize the filtered data (which will use the same generation logic but only on Feltner lineage)
    const { generations, familyUnits } = organizeByGeneration(cleanedFilteredData);
    const generationKeys = Object.keys(generations).sort((a, b) => parseInt(a) - parseInt(b));
    const lineageColors = assignLineageColors(cleanedFilteredData, generations, familyUnits);
    const parentChildConnections = findParentChildConnections(cleanedFilteredData, familyUnits);

    // Build legend data for root families
    const buildLineageLegend = () => {
        // Find all root people (those with no parents who aren't married into another family)
        const rootPeople = cleanedFilteredData.filter(personData => {
            const parents = personData.relationships.filter(r => r.type === 'CHILD');
            if (parents.length > 0) return false; // Has parents, not a root

            // Check if this person married into a family (their spouse has parents)
            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
            for (const spouseRel of spouses) {
                const spouseData = cleanedFilteredData.find(d => d.person.id === spouseRel.person.id);
                if (spouseData) {
                    const spouseParents = spouseData.relationships.filter(r => r.type === 'CHILD');
                    if (spouseParents.length > 0) {
                        // Spouse has parents, so this person married into that family
                        return false;
                    }
                }
            }

            return true; // No parents and didn't marry into a family
        });

        // Group root people into family units
        const processedRoots = new Set();
        const legend = [];
        const usedColors = new Set();

        rootPeople.forEach(personData => {
            if (processedRoots.has(personData.person.id)) return;

            const spouses = personData.relationships.filter(r => r.type === 'SPOUSE');
            const color = lineageColors.get(personData.person.id);

            if (!color || usedColors.has(color)) return;
            usedColors.add(color);

            if (spouses.length > 0) {
                // Check if spouse is also a root
                const spouseData = rootPeople.find(p => p.person.id === spouses[0].person.id);
                if (spouseData) {
                    // Both are roots - create family label
                    const name1 = personData.person.firstName;
                    const name2 = spouseData.person.firstName;
                    legend.push({ color, label: `${name1} & ${name2} Family` });
                    processedRoots.add(personData.person.id);
                    processedRoots.add(spouseData.person.id);
                } else {
                    // Only this person is a root
                    legend.push({ color, label: `${personData.person.firstName} Family` });
                    processedRoots.add(personData.person.id);
                }
            } else {
                // Single root person
                legend.push({ color, label: `${personData.person.firstName} Family` });
                processedRoots.add(personData.person.id);
            }
        });

        return legend;
    };

    const lineageLegend = buildLineageLegend();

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
                    <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <span style={{ fontWeight: '600', fontSize: '0.875rem', color: '#2c3e50' }}>Gender:</span>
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
                    {lineageLegend.length > 1 && (
                        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #dee2e6' }}>
                            <span style={{ fontWeight: '600', fontSize: '0.875rem', color: '#2c3e50' }}>Family Lines:</span>
                            {lineageLegend.map((item, index) => (
                                <span key={index} className="legend-item">
                                    <span className="legend-color" style={{ backgroundColor: item.color, border: '2px solid #fff', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' }}></span>
                                    {item.label}
                                </span>
                            ))}
                        </div>
                    )}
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
                    Family Tree ({cleanedFilteredData.length} people) - Generational Layout Active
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
                                        // Check if either person in family has ancestors expanded
                                        // Filter out ancestors already displayed in main tree
                                        const getFilteredAncestors = (personData) => {
                                            const allAncestors = getAncestors(personData, 2, treeData);

                                            // Get all person IDs already displayed in main generations
                                            const displayedIds = new Set();
                                            Object.values(generations).forEach(gen => {
                                                gen.forEach(u => {
                                                    if (u.type === 'family') {
                                                        displayedIds.add(u.person1.person.id);
                                                        displayedIds.add(u.person2.person.id);
                                                    } else {
                                                        displayedIds.add(u.person.person.id);
                                                    }
                                                });
                                            });
                                            console.log('displayedIds:', Array.from(displayedIds));

                                            // Filter out levels where all people are already displayed
                                            const filtered = allAncestors.filter(level =>
                                                level.people.some(p => !displayedIds.has(p.person.id))
                                            ).map(level => ({
                                                ...level,
                                                people: level.people.filter(p => !displayedIds.has(p.person.id))
                                            }));
                                            return filtered;
                                        };

                                        const person1Ancestors = expandedAncestors.has(unit.person1.person.id) ? getFilteredAncestors(unit.person1) : [];
                                        const person2Ancestors = expandedAncestors.has(unit.person2.person.id) ? getFilteredAncestors(unit.person2) : [];

                                        return (
                                            <div key={unit.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '40px' }}>
                                                {/* Display person1's ancestors above if expanded */}
                                                {person1Ancestors.length > 0 && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px', alignItems: 'center' }}>
                                                        {person1Ancestors.reverse().map((ancestorLevel, idx) => (
                                                            <div key={idx} style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
                                                                {ancestorLevel.people.map(ancestorData => {
                                                                    const ancestorSpouse = ancestorData.relationships.find(r => r.type === 'SPOUSE');
                                                                    const spouseData = ancestorSpouse ? treeData.find(p => p.person.id === ancestorSpouse.person.id) : null;

                                                                    if (spouseData) {
                                                                        return (
                                                                            <div key={ancestorData.person.id} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                                <PersonCard
                                                                                    person={ancestorData.person}
                                                                                    personData={ancestorData}
                                                                                    onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                    hasParents={hasParents(ancestorData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                                <div style={{ fontSize: '16px' }}>❤️</div>
                                                                                <PersonCard
                                                                                    person={spouseData.person}
                                                                                    personData={spouseData}
                                                                                    onClick={() => handlePersonClick(spouseData.person.id)}
                                                                                    hasParents={hasParents(spouseData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(spouseData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                            </div>
                                                                        );
                                                                    } else {
                                                                        return (
                                                                            <PersonCard
                                                                                key={ancestorData.person.id}
                                                                                person={ancestorData.person}
                                                                                personData={ancestorData}
                                                                                onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                hasParents={hasParents(ancestorData)}
                                                                                isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                onToggleAncestors={toggleAncestorExpansion}
                                                                            />
                                                                        );
                                                                    }
                                                                })}
                                                            </div>
                                                        ))}
                                                        {/* Connecting line down */}
                                                        <div style={{ width: '2px', height: '30px', backgroundColor: '#27ae60' }}></div>
                                                    </div>
                                                )}

                                                {/* Display person2's ancestors above if expanded */}
                                                {person2Ancestors.length > 0 && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px', alignItems: 'center' }}>
                                                        {person2Ancestors.reverse().map((ancestorLevel, idx) => (
                                                            <div key={idx} style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
                                                                {ancestorLevel.people.map(ancestorData => {
                                                                    const ancestorSpouse = ancestorData.relationships.find(r => r.type === 'SPOUSE');
                                                                    const spouseData = ancestorSpouse ? treeData.find(p => p.person.id === ancestorSpouse.person.id) : null;

                                                                    if (spouseData) {
                                                                        return (
                                                                            <div key={ancestorData.person.id} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                                <PersonCard
                                                                                    person={ancestorData.person}
                                                                                    personData={ancestorData}
                                                                                    onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                    hasParents={hasParents(ancestorData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                                <div style={{ fontSize: '16px' }}>❤️</div>
                                                                                <PersonCard
                                                                                    person={spouseData.person}
                                                                                    personData={spouseData}
                                                                                    onClick={() => handlePersonClick(spouseData.person.id)}
                                                                                    hasParents={hasParents(spouseData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(spouseData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                            </div>
                                                                        );
                                                                    } else {
                                                                        return (
                                                                            <PersonCard
                                                                                key={ancestorData.person.id}
                                                                                person={ancestorData.person}
                                                                                personData={ancestorData}
                                                                                onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                hasParents={hasParents(ancestorData)}
                                                                                isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                onToggleAncestors={toggleAncestorExpansion}
                                                                            />
                                                                        );
                                                                    }
                                                                })}
                                                            </div>
                                                        ))}
                                                        {/* Connecting line down */}
                                                        <div style={{ width: '2px', height: '30px', backgroundColor: '#27ae60' }}></div>
                                                    </div>
                                                )}

                                                {/* Main family unit */}
                                                <div id={unit.id} style={{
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
                                                            hasSiblings={hasSiblings(unit.person1)}
                                                            isExpanded={expandedSiblings.has(unit.person1.person.id)}
                                                            onToggleSiblings={toggleSiblingExpansion}
                                                            isLeftPerson={true}
                                                            hasParents={hasParents(unit.person1)}
                                                            isAncestorsExpanded={expandedAncestors.has(unit.person1.person.id)}
                                                            onToggleAncestors={toggleAncestorExpansion}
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
                                                            hasSiblings={hasSiblings(unit.person2)}
                                                            isExpanded={expandedSiblings.has(unit.person2.person.id)}
                                                            onToggleSiblings={toggleSiblingExpansion}
                                                            isLeftPerson={false}
                                                            hasParents={hasParents(unit.person2)}
                                                            isAncestorsExpanded={expandedAncestors.has(unit.person2.person.id)}
                                                            onToggleAncestors={toggleAncestorExpansion}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    } else {
                                        // Single person
                                        // Filter out ancestors already displayed in main tree
                                        const getFilteredAncestors = (personData) => {
                                            const allAncestors = getAncestors(personData, 2, treeData);
                                            // Get all person IDs already displayed in main generations
                                            const displayedIds = new Set();
                                            Object.values(generations).forEach(gen => {
                                                gen.forEach(u => {
                                                    if (u.type === 'family') {
                                                        displayedIds.add(u.person1.person.id);
                                                        displayedIds.add(u.person2.person.id);
                                                    } else {
                                                        displayedIds.add(u.person.person.id);
                                                    }
                                                });
                                            });

                                            // Filter out levels where all people are already displayed
                                            return allAncestors.filter(level =>
                                                level.people.some(p => !displayedIds.has(p.person.id))
                                            ).map(level => ({
                                                ...level,
                                                people: level.people.filter(p => !displayedIds.has(p.person.id))
                                            }));
                                        };

                                        const personAncestors = expandedAncestors.has(unit.person.person.id) ? getFilteredAncestors(unit.person) : [];

                                        // Debug logging for Jennie
                                        if (unit.person.person.firstName === 'Jennie') {
                                            console.log('Jennie ancestors:', personAncestors);
                                        }

                                        return (
                                            <div key={unit.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '40px' }}>
                                                {/* Display ancestors above if expanded */}
                                                {personAncestors.length > 0 && (
                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '30px', alignItems: 'center' }}>
                                                        {personAncestors.reverse().map((ancestorLevel, idx) => (
                                                            <div key={idx} style={{ display: 'flex', gap: '20px', justifyContent: 'center' }}>
                                                                {ancestorLevel.people.map(ancestorData => {
                                                                    const ancestorSpouse = ancestorData.relationships.find(r => r.type === 'SPOUSE');
                                                                    const spouseData = ancestorSpouse ? treeData.find(p => p.person.id === ancestorSpouse.person.id) : null;

                                                                    if (spouseData) {
                                                                        return (
                                                                            <div key={ancestorData.person.id} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                                                <PersonCard
                                                                                    person={ancestorData.person}
                                                                                    personData={ancestorData}
                                                                                    onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                    hasParents={hasParents(ancestorData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                                <div style={{ fontSize: '16px' }}>❤️</div>
                                                                                <PersonCard
                                                                                    person={spouseData.person}
                                                                                    personData={spouseData}
                                                                                    onClick={() => handlePersonClick(spouseData.person.id)}
                                                                                    hasParents={hasParents(spouseData)}
                                                                                    isAncestorsExpanded={expandedAncestors.has(spouseData.person.id)}
                                                                                    onToggleAncestors={toggleAncestorExpansion}
                                                                                />
                                                                            </div>
                                                                        );
                                                                    } else {
                                                                        return (
                                                                            <PersonCard
                                                                                key={ancestorData.person.id}
                                                                                person={ancestorData.person}
                                                                                personData={ancestorData}
                                                                                onClick={() => handlePersonClick(ancestorData.person.id)}
                                                                                hasParents={hasParents(ancestorData)}
                                                                                isAncestorsExpanded={expandedAncestors.has(ancestorData.person.id)}
                                                                                onToggleAncestors={toggleAncestorExpansion}
                                                                            />
                                                                        );
                                                                    }
                                                                })}
                                                            </div>
                                                        ))}
                                                        {/* Connecting line down */}
                                                        <div style={{ width: '2px', height: '30px', backgroundColor: '#27ae60' }}></div>
                                                    </div>
                                                )}

                                                {/* Main person */}
                                                <div id={unit.id}>
                                                    <div id={`person-${unit.person.person.id}`}>
                                                        <PersonCard
                                                            person={unit.person.person}
                                                            personData={unit.person}
                                                            onClick={() => handlePersonClick(unit.person.person.id)}
                                                            onAddRelationship={handleOpenAddForm}
                                                            hasSiblings={hasSiblings(unit.person)}
                                                            isExpanded={expandedSiblings.has(unit.person.person.id)}
                                                            onToggleSiblings={toggleSiblingExpansion}
                                                            isLeftPerson={true}
                                                            hasParents={hasParents(unit.person)}
                                                            isAncestorsExpanded={expandedAncestors.has(unit.person.person.id)}
                                                            onToggleAncestors={toggleAncestorExpansion}
                                                        />
                                                    </div>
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

                        // Calculate the default midpoint
                        let midY = parentY + (childY - parentY) / 2;

                        // Detect overlapping horizontal segments and offset vertically
                        for (let i = 0; i < index; i++) {
                            const prevConnection = parentChildConnections[i];
                            const prevParentElement = document.getElementById(prevConnection.parentUnit.id);
                            const prevChildElement = document.getElementById(`person-${prevConnection.childId}`);

                            if (prevParentElement && prevChildElement) {
                                const prevParentRect = prevParentElement.getBoundingClientRect();
                                const prevChildRect = prevChildElement.getBoundingClientRect();
                                const prevParentX = prevParentRect.left - treeRect.left + prevParentRect.width / 2;
                                const prevParentY = prevParentRect.bottom - treeRect.top;
                                const prevChildX = prevChildRect.left - treeRect.left + prevChildRect.width / 2;
                                const prevChildY = prevChildRect.top - treeRect.top;
                                const prevMidY = prevParentY + (prevChildY - prevParentY) / 2;

                                // Check if horizontal segments would overlap
                                // Two horizontal segments overlap if they're at the same Y level and their X ranges intersect
                                if (Math.abs(midY - prevMidY) < 5) { // Same Y level (within 5px)
                                    // Calculate X ranges for both horizontal segments
                                    const currentMinX = Math.min(parentX, childX);
                                    const currentMaxX = Math.max(parentX, childX);
                                    const prevMinX = Math.min(prevParentX, prevChildX);
                                    const prevMaxX = Math.max(prevParentX, prevChildX);

                                    // Check if X ranges overlap
                                    if (currentMinX <= prevMaxX && currentMaxX >= prevMinX) {
                                        // Overlap detected! Offset this line's midY
                                        midY = prevMidY + 15; // Offset by 15 pixels
                                    }
                                }
                            }
                        }

                        // Get lineage color for this connection
                        const lineageColor = lineageColors.get(connection.parentId) || '#4A90E2';

                        return (
                            <g key={`connection-${index}`}>
                                <path
                                    d={`M ${parentX} ${parentY}
                                        L ${parentX} ${midY}
                                        L ${childX} ${midY}
                                        L ${childX} ${childY}`}
                                    stroke={lineageColor}
                                    strokeWidth="3"
                                    fill="none"
                                    strokeDasharray="none"
                                />
                                <circle
                                    cx={childX}
                                    cy={childY}
                                    r="4"
                                    fill={lineageColor}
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
const PersonCard = ({ person, onClick, personData, onAddRelationship, hasSiblings, isExpanded, onToggleSiblings, isLeftPerson, hasParents, isAncestorsExpanded, onToggleAncestors }) => {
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
            }}
            onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.1)';
            }}
        >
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

            {/* Ancestor expansion arrow */}
            {hasParents && onToggleAncestors && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleAncestors(person.id);
                    }}
                    style={{
                        position: 'absolute',
                        top: '-16px',
                        left: '50%',
                        transform: 'translateX(-50%)',
                        backgroundColor: '#27ae60',
                        color: 'white',
                        border: '2px solid white',
                        borderRadius: '50%',
                        width: '28px',
                        height: '28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                        fontSize: '14px',
                        fontWeight: 'bold',
                        transition: 'all 0.2s ease',
                        zIndex: 100,
                        pointerEvents: 'auto'
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#229954';
                        e.currentTarget.style.transform = 'translateX(-50%) scale(1.1)';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#27ae60';
                        e.currentTarget.style.transform = 'translateX(-50%) scale(1)';
                    }}
                    title={isAncestorsExpanded ? 'Hide ancestors' : 'Show ancestors'}
                >
                    {isAncestorsExpanded ? '↓' : '↑'}
                </button>
            )}

            {/* Sibling expansion arrow */}
            {hasSiblings && onToggleSiblings && (
                <button
                    onClick={(e) => {
                        e.stopPropagation();
                        onToggleSiblings(person.id);
                    }}
                    style={{
                        position: 'absolute',
                        [isLeftPerson ? 'left' : 'right']: '-16px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        backgroundColor: '#3498db',
                        color: 'white',
                        border: '2px solid white',
                        borderRadius: '50%',
                        width: '28px',
                        height: '28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
                        fontSize: '14px',
                        fontWeight: 'bold',
                        transition: 'all 0.2s ease',
                        zIndex: 10
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.backgroundColor = '#2980b9';
                        e.currentTarget.style.transform = 'translateY(-50%) scale(1.1)';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.backgroundColor = '#3498db';
                        e.currentTarget.style.transform = 'translateY(-50%) scale(1)';
                    }}
                    title={isExpanded ? 'Hide siblings' : 'Show siblings'}
                >
                    {isExpanded ? (isLeftPerson ? '→' : '←') : (isLeftPerson ? '←' : '→')}
                </button>
            )}
        </div>
    );
};

export default TreeVisualization;