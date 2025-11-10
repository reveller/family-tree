/**
 * Tree service for family tree data operations
 */

import api from './api';

export const treeService = {
    getFullTree: async () => {
        const response = await api.get('/tree');
        return response.data;
    },

    getPerson: async (id) => {
        const response = await api.get(`/tree/person/${id}`);
        return response.data;
    },

    getRelationships: async (personId) => {
        const response = await api.get(`/tree/relationships/${personId}`);
        return response.data;
    },

    searchTree: async (query) => {
        const response = await api.get('/tree/search', { params: { q: query } });
        return response.data;
    },

    addPersonWithRelationship: async (personData) => {
        const response = await api.post('/tree/person-with-relationship', personData);
        return response.data;
    },

    updatePerson: async (id, personData) => {
        const response = await api.put(`/tree/person/${id}`, personData);
        return response.data;
    },

    deletePerson: async (id) => {
        const response = await api.delete(`/tree/person/${id}`);
        return response.data;
    }
};
