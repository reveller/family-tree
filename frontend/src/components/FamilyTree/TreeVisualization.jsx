/**
 * D3.js-based family tree visualization component
 * Renders interactive, scalable family tree
 */

import React, { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import PersonNode from './PersonNode';
import './TreeVisualization.css';

const TreeVisualization = ({ treeData }) => {
    const svgRef = useRef(null);
    const [selectedPerson, setSelectedPerson] = useState(null);
    const [dimensions, setDimensions] = useState({ width: 1200, height: 800 });
    const [collapsedNodes, setCollapsedNodes] = useState(new Set());

    // Function to toggle node collapse
    const toggleNode = (nodeId) => {
        setCollapsedNodes(prev => {
            const newSet = new Set(prev);
            if (newSet.has(nodeId)) {
                newSet.delete(nodeId);
            } else {
                newSet.add(nodeId);
            }
            return newSet;
        });
    };

    useEffect(() => {
        if (!treeData || treeData.length === 0) return;

        // Clear previous visualization
        d3.select(svgRef.current).selectAll("*").remove();

        const svg = d3.select(svgRef.current)
            .attr("width", dimensions.width)
            .attr("height", dimensions.height);

        // Create zoom behavior
        const zoom = d3.zoom()
            .scaleExtent([0.1, 4])
            .on("zoom", (event) => {
                g.attr("transform", event.transform);
            });

        svg.call(zoom);

        // Create main group for transformation
        const g = svg.append("g")
            .attr("transform", `translate(${dimensions.width / 2}, 50)`);

        // Create multi-generational family tree layout
        let allNodes = [];
        let allLinks = [];
        const familyUnits = new Map();
        const generations = [];
        
        // Define the 4 generations based on birth years
        const generation1 = treeData.filter(p => parseInt(p.person.birthDate) <= 1930); // William & Elizabeth
        const generation2 = treeData.filter(p => parseInt(p.person.birthDate) > 1930 && parseInt(p.person.birthDate) <= 1960); // Robert, Mary, Thomas, Margaret, Carlos
        const generation3 = treeData.filter(p => parseInt(p.person.birthDate) > 1960 && parseInt(p.person.birthDate) <= 1990); // David, Sarah, James, Lisa, Antonio, Jennifer, Michael
        const generation4 = treeData.filter(p => parseInt(p.person.birthDate) > 1990); // Emily, Alex, Ryan, Sophia, Ethan, Chloe
        
        generations.push(generation1, generation2, generation3, generation4);
        
        // Build family units for each generation
        generations.forEach((generation, genIndex) => {
            const processedInGen = new Set();
            
            generation.forEach(personData => {
                if (!processedInGen.has(personData.person.id)) {
                    const spouseRel = personData.relationships.find(r => r.type === 'SPOUSE');
                    if (spouseRel) {
                        const spouseData = generation.find(p => p.person.id === spouseRel.person.id);
                        if (spouseData && !processedInGen.has(spouseData.person.id)) {
                            const familyId = `${personData.person.id}_${spouseData.person.id}`;
                            familyUnits.set(familyId, {
                                spouse1: { data: personData, generation: genIndex },
                                spouse2: { data: spouseData, generation: genIndex },
                                generation: genIndex
                            });
                            processedInGen.add(personData.person.id);
                            processedInGen.add(spouseData.person.id);
                        }
                    } else {
                        // Single person
                        familyUnits.set(personData.person.id, {
                            spouse1: { data: personData, generation: genIndex },
                            generation: genIndex,
                            single: true
                        });
                        processedInGen.add(personData.person.id);
                    }
                }
            });
        });

        // Position family units by generation
        const levelHeight = 180;
        const familySpacing = 350;
        const spouseSpacing = 180;
        
        generations.forEach((generation, genIndex) => {
            const y = 50 + (genIndex * levelHeight);
            
            // Get family units for this generation
            const genFamilyUnits = Array.from(familyUnits.values()).filter(unit => unit.generation === genIndex);
            
            // Calculate total width needed for this generation
            let totalWidth = 0;
            genFamilyUnits.forEach(unit => {
                if (unit.single) {
                    totalWidth += 200; // Width for single person
                } else {
                    totalWidth += familySpacing; // Width for married couple + spacing
                }
            });
            
            // Start positioning from center, working outward
            let currentX = -(totalWidth / 2);
            
            genFamilyUnits.forEach(unit => {
                if (unit.single) {
                    // Single person
                    unit.spouse1.x = currentX + 100; // Center the single person in their allocated space
                    unit.spouse1.y = y;
                    unit.spouse1.generation = genIndex;
                    allNodes.push(unit.spouse1);
                    currentX += 200;
                } else {
                    // Married couple - center them in their allocated space
                    const coupleCenter = currentX + (familySpacing / 2);
                    unit.spouse1.x = coupleCenter - (spouseSpacing / 2);
                    unit.spouse1.y = y;
                    unit.spouse1.generation = genIndex;
                    unit.spouse2.x = coupleCenter + (spouseSpacing / 2);
                    unit.spouse2.y = y;
                    unit.spouse2.generation = genIndex;
                    
                    allNodes.push(unit.spouse1, unit.spouse2);
                    currentX += familySpacing;
                }
            });
        });

        // Create parent-child links based on relationships
        treeData.forEach(personData => {
            const childRels = personData.relationships.filter(r => r.type === 'CHILD');
            childRels.forEach(rel => {
                const parentNode = allNodes.find(n => n.data.person.id === rel.person.id);
                const childNode = allNodes.find(n => n.data.person.id === personData.person.id);
                if (parentNode && childNode) {
                    allLinks.push({ source: parentNode, target: childNode });
                }
            });
        });
        
        // Tree is already centered since we positioned each generation around x=0
        
        // Store familyUnits for drawing relationship lines
        window.familyUnits = familyUnits;

        // Add title
        g.append("text")
            .attr("x", 0)
            .attr("y", -20)
            .attr("text-anchor", "middle")
            .attr("font-size", "16px")
            .attr("font-weight", "bold")
            .attr("fill", "#2c3e50")
            .text("Family Tree");

        // Draw relationship lines
        const linkGroup = g.append("g").attr("class", "links");
        
        // Draw spouse connection lines (horizontal lines between spouses)
        if (window.familyUnits) {
            window.familyUnits.forEach(unit => {
                if (unit.spouse1 && unit.spouse2) {
                    linkGroup.append("line")
                        .attr("class", "spouse-link")
                        .attr("x1", unit.spouse1.x + 65) // Right edge of spouse1 card
                        .attr("y1", unit.spouse1.y)      // Center of spouse1 card
                        .attr("x2", unit.spouse2.x - 65) // Left edge of spouse2 card
                        .attr("y2", unit.spouse2.y)      // Center of spouse2 card
                        .attr("stroke", "#E74C3C")       // Bright red for marriage
                        .attr("stroke-width", 5)         // Thicker line
                        .attr("opacity", 1.0)            // Full opacity
                        .attr("stroke-dasharray", "5,5") // Dashed line for marriage
                        .style("pointer-events", "none");
                }
            });
        }
        
        // Draw parent-child relationship lines
        linkGroup.selectAll(".parent-child-link")
            .data(allLinks)
            .enter()
            .append("path")
            .attr("class", "parent-child-link")
            .attr("d", d => {
                // Find if target has two parents (spouse pair)
                let parentCenterX = d.source.x;
                const spouseRel = d.source.data.relationships.find(r => r.type === 'SPOUSE');
                if (spouseRel) {
                    const spouse = allNodes.find(n => n.data.person.id === spouseRel.person.id);
                    if (spouse) {
                        parentCenterX = (d.source.x + spouse.x) / 2; // Center between parents
                    }
                }
                
                const sourceX = parentCenterX;
                const sourceY = d.source.y + 35; // Bottom of parent(s)
                const targetX = d.target.x;
                const targetY = d.target.y - 35; // Top of child card
                
                const midY = sourceY + 40;
                
                // Create clear parent-child connection
                return `M${sourceX},${sourceY} 
                        L${sourceX},${midY} 
                        L${targetX},${midY} 
                        L${targetX},${targetY}`;
            })
            .attr("fill", "none")
            .attr("stroke", "#2C3E50")
            .attr("stroke-width", 4)
            .attr("opacity", 1.0)
            .attr("stroke-linecap", "round")
            .attr("stroke-linejoin", "round")
            .style("pointer-events", "none");

        // Draw nodes as cards
        const nodes = g.selectAll(".node")
            .data(allNodes)
            .enter()
            .append("g")
            .attr("class", "node")
            .attr("transform", d => `translate(${d.x}, ${d.y})`);

        // Add card background
        nodes.append("rect")
            .attr("x", -60)
            .attr("y", -35)
            .attr("width", 120)
            .attr("height", 70)
            .attr("rx", 8)
            .attr("ry", 8)
            .attr("fill", "#ffffff")
            .attr("stroke", "#e0e0e0")
            .attr("stroke-width", 1)
            .attr("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))")
            .style("cursor", "pointer")
            .on("click", (event, d) => {
                setSelectedPerson(d.data.person);
            });

        // Add profile image placeholder
        nodes.append("circle")
            .attr("cx", 0)
            .attr("cy", -15)
            .attr("r", 12)
            .attr("fill", d => d.data.person.gender === 'male' ? '#4A90E2' : '#E24A90')
            .attr("stroke", "#ffffff")
            .attr("stroke-width", 2);

        // Add gender icon
        nodes.append("text")
            .attr("x", 0)
            .attr("y", -10)
            .attr("text-anchor", "middle")
            .attr("fill", "white")
            .attr("font-size", "12px")
            .attr("font-weight", "bold")
            .text(d => d.data.person.gender === 'male' ? '♂' : '♀');

        // Add name
        nodes.append("text")
            .attr("x", 0)
            .attr("y", 8)
            .attr("text-anchor", "middle")
            .attr("fill", "#333")
            .attr("font-size", "11px")
            .attr("font-weight", "600")
            .text(d => `${d.data.person.firstName} ${d.data.person.lastName}`)
            .each(function(d) {
                const text = d3.select(this);
                const name = `${d.data.person.firstName} ${d.data.person.lastName}`;
                if (name.length > 16) {
                    text.text(name.substring(0, 14) + '...');
                }
            });

        // Add birth/death dates
        nodes.append("text")
            .attr("x", 0)
            .attr("y", 22)
            .attr("text-anchor", "middle")
            .attr("fill", "#666")
            .attr("font-size", "9px")
            .text(d => {
                const birth = d.data.person.birthDate ? new Date(d.data.person.birthDate).getFullYear() : '?';
                const death = d.data.person.deathDate ? new Date(d.data.person.deathDate).getFullYear() : '';
                return death ? `${birth} - ${death}` : `b. ${birth}`;
            });

        // Add expand/collapse buttons for nodes with children
        const expandableNodes = nodes.filter(d => d.children || d._children);
        
        expandableNodes
            .append("circle")
            .attr("cx", 45)
            .attr("cy", -25)
            .attr("r", 8)
            .attr("fill", d => collapsedNodes.has(d.data.person.id) ? "#FF6B6B" : "#4CAF50")
            .attr("stroke", "#ffffff")
            .attr("stroke-width", 1)
            .style("cursor", "pointer")
            .on("click", (event, d) => {
                event.stopPropagation();
                toggleNode(d.data.person.id);
            });

        expandableNodes
            .append("text")
            .attr("x", 45)
            .attr("y", -20)
            .attr("text-anchor", "middle")
            .attr("fill", "white")
            .attr("font-size", "12px")
            .attr("font-weight", "bold")
            .text(d => collapsedNodes.has(d.data.person.id) ? "+" : "−")
            .style("cursor", "pointer")
            .on("click", (event, d) => {
                event.stopPropagation();
                toggleNode(d.data.person.id);
            });

        // Add hover effect for cards
        nodes.on("mouseenter", function(event, d) {
            d3.select(this).select("rect")
                .transition()
                .duration(200)
                .attr("stroke", "#4A90E2")
                .attr("stroke-width", 2)
                .attr("filter", "drop-shadow(0 4px 8px rgba(0,0,0,0.15))");
        })
        .on("mouseleave", function(event, d) {
            d3.select(this).select("rect")
                .transition()
                .duration(200)
                .attr("stroke", "#e0e0e0")
                .attr("stroke-width", 1)
                .attr("filter", "drop-shadow(0 2px 4px rgba(0,0,0,0.1))");
        });

    }, [treeData, dimensions, collapsedNodes]);

    // Handle window resize
    useEffect(() => {
        const handleResize = () => {
            setDimensions({
                width: window.innerWidth * 0.9,
                height: window.innerHeight * 0.7
            });
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);

    return (
        <div className="tree-visualization">
            <div className="tree-controls">
                <button onClick={() => setSelectedPerson(null)}>Reset View</button>
                <div className="legend">
                    <span className="legend-item">
                        <span className="legend-color male"></span> Male
                    </span>
                    <span className="legend-item">
                        <span className="legend-color female"></span> Female
                    </span>
                </div>
            </div>
            <svg ref={svgRef} className="tree-svg"></svg>
            {selectedPerson && (
                <PersonNode 
                    person={selectedPerson} 
                    onClose={() => setSelectedPerson(null)} 
                />
            )}
        </div>
    );
};

export default TreeVisualization;
