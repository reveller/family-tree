/**
 * API service for backend communication
 * Handles all HTTP requests to the backend
 */

import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add auth token to requests
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Handle response errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            // Token expired or invalid
            localStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth services
export const authService = {
    register: (data) => api.post('/auth/register', data),
    login: (data) => api.post('/auth/login', data),
    logout: () => {
        localStorage.removeItem('token');
        return Promise.resolve();
    },
    getProfile: () => api.get('/auth/profile')
};

// Request services
export const requestService = {
    createRequest: (data) => api.post('/requests', data, {
        headers: {
            'Content-Type': 'multipart/form-data'
        }
    }),
    getRequests: () => api.get('/requests'),
    getRequest: (id) => api.get(`/requests/${id}`),
    addComment: (id, comment) => api.post(`/requests/${id}/comment`, { comment })
};

// Admin services
export const adminService = {
    getAllRequests: () => api.get('/admin/requests'),
    approveRequest: (id) => api.put(`/admin/requests/${id}/approve`),
    rejectRequest: (id, reason) => api.put(`/admin/requests/${id}/reject`, { reason }),
    commentOnRequest: (id, comment) => api.post(`/admin/requests/${id}/comment`, { comment })
};

export default api;
