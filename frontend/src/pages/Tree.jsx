/**
 * Family tree display page
 * Shows the interactive family tree visualization
 */

import React, { useState, useEffect } from 'react';
import TreeVisualization from '../components/FamilyTree/TreeVisualization';
import { treeService } from '../services/tree';
import { toast } from 'react-toastify';

const Tree = () => {
    const [treeData, setTreeData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [filteredData, setFilteredData] = useState(null);

    useEffect(() => {
        loadTreeData();
    }, []);

    const loadTreeData = async () => {
        try {
            setLoading(true);
            const data = await treeService.getFullTree();
            setTreeData(data);
            setFilteredData(data);
        } catch (error) {
            toast.error('Failed to load family tree');
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    const handleSearch = (term) => {
        setSearchTerm(term);
        if (!term) {
            setFilteredData(treeData);
            return;
        }

        const filtered = treeData.filter(node => {
            const person = node.person;
            const fullName = `${person.firstName} ${person.lastName}`.toLowerCase();
            return fullName.includes(term.toLowerCase());
        });
        setFilteredData(filtered);
    };

    if (loading) {
        return (
            <div className="loading-container">
                <div className="spinner"></div>
                <p>Loading family tree...</p>
            </div>
        );
    }

    return (
        <div className="tree-page">
            <div className="page-header">
                <h1>Family Tree</h1>
                <div className="search-bar">
                    <input
                        type="text"
                        placeholder="Search for a family member..."
                        value={searchTerm}
                        onChange={(e) => handleSearch(e.target.value)}
                        className="form-control"
                    />
                </div>
            </div>

            {filteredData && filteredData.length > 0 ? (
                <TreeVisualization treeData={filteredData} onDataUpdate={loadTreeData} />
            ) : (
                <div className="no-data">
                    <p>No family members found</p>
                </div>
            )}
        </div>
    );
};

export default Tree;
