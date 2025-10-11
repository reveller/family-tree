/**
 * User Management component for admin
 * Handles CRUD operations for users and role management
 */

import React, { useState, useEffect } from 'react';
import { adminService } from '../services/api';
import { toast } from 'react-toastify';

const UserModal = ({ user, isOpen, onClose, onSave }) => {
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        firstName: '',
        lastName: '',
        isAdmin: false
    });
    const [isEdit, setIsEdit] = useState(false);

    useEffect(() => {
        if (user) {
            setFormData({
                email: user.email || '',
                password: '',
                firstName: user.firstName || '',
                lastName: user.lastName || '',
                isAdmin: user.isAdmin || false
            });
            setIsEdit(true);
        } else {
            setFormData({
                email: '',
                password: '',
                firstName: '',
                lastName: '',
                isAdmin: false
            });
            setIsEdit(false);
        }
    }, [user]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        
        if (!formData.email || !formData.firstName || !formData.lastName) {
            toast.error('Please fill in all required fields');
            return;
        }

        if (!isEdit && !formData.password) {
            toast.error('Password is required for new users');
            return;
        }

        const userData = { ...formData };
        if (isEdit && !userData.password) {
            delete userData.password;
        }

        onSave(userData, isEdit);
    };

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: type === 'checkbox' ? checked : value
        }));
    };

    if (!isOpen) return null;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h3>{isEdit ? 'Edit User' : 'Create New User'}</h3>
                    <button className="modal-close" onClick={onClose}>&times;</button>
                </div>
                
                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label>Email *</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                        />
                    </div>
                    
                    <div className="form-group">
                        <label>Password {!isEdit && '*'}</label>
                        <input
                            type="password"
                            name="password"
                            value={formData.password}
                            onChange={handleChange}
                            placeholder={isEdit ? 'Leave blank to keep current password' : ''}
                            required={!isEdit}
                        />
                    </div>
                    
                    <div className="form-group">
                        <label>First Name *</label>
                        <input
                            type="text"
                            name="firstName"
                            value={formData.firstName}
                            onChange={handleChange}
                            required
                        />
                    </div>
                    
                    <div className="form-group">
                        <label>Last Name *</label>
                        <input
                            type="text"
                            name="lastName"
                            value={formData.lastName}
                            onChange={handleChange}
                            required
                        />
                    </div>
                    
                    <div className="form-group">
                        <label className="checkbox-label">
                            <input
                                type="checkbox"
                                name="isAdmin"
                                checked={formData.isAdmin}
                                onChange={handleChange}
                            />
                            Admin User
                        </label>
                    </div>
                    
                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Cancel
                        </button>
                        <button type="submit" className="btn btn-primary">
                            {isEdit ? 'Update User' : 'Create User'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

const UserManagement = () => {
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(false);
    const [showModal, setShowModal] = useState(false);
    const [editingUser, setEditingUser] = useState(null);

    useEffect(() => {
        loadUsers();
    }, []);

    const loadUsers = async () => {
        setLoading(true);
        try {
            const response = await adminService.getAllUsers();
            setUsers(response.data);
        } catch (error) {
            toast.error('Failed to load users');
            console.error('Load users error:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateUser = () => {
        setEditingUser(null);
        setShowModal(true);
    };

    const handleEditUser = (user) => {
        setEditingUser(user);
        setShowModal(true);
    };

    const handleSaveUser = async (userData, isEdit) => {
        try {
            if (isEdit) {
                await adminService.updateUser(editingUser.id, userData);
                toast.success('User updated successfully');
            } else {
                await adminService.createUser(userData);
                toast.success('User created successfully');
            }
            setShowModal(false);
            loadUsers();
        } catch (error) {
            const errorMessage = error.response?.data?.error || 
                `Failed to ${isEdit ? 'update' : 'create'} user`;
            toast.error(errorMessage);
            console.error('Save user error:', error);
        }
    };

    const handleDeleteUser = async (user) => {
        if (!window.confirm(`Are you sure you want to delete ${user.firstName} ${user.lastName}?`)) {
            return;
        }

        try {
            await adminService.deleteUser(user.id);
            toast.success('User deleted successfully');
            loadUsers();
        } catch (error) {
            const errorMessage = error.response?.data?.error || 'Failed to delete user';
            toast.error(errorMessage);
            console.error('Delete user error:', error);
        }
    };

    const handleToggleAdmin = async (user) => {
        const action = user.isAdmin ? 'remove admin rights from' : 'grant admin rights to';
        if (!window.confirm(`Are you sure you want to ${action} ${user.firstName} ${user.lastName}?`)) {
            return;
        }

        try {
            await adminService.toggleAdminStatus(user.id);
            toast.success(`Admin rights ${user.isAdmin ? 'removed' : 'granted'} successfully`);
            loadUsers();
        } catch (error) {
            const errorMessage = error.response?.data?.error || 'Failed to update admin status';
            toast.error(errorMessage);
            console.error('Toggle admin error:', error);
        }
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString();
    };

    return (
        <div className="user-management">
            <div className="user-management-header">
                <h2>User Management</h2>
                <button className="btn btn-primary" onClick={handleCreateUser}>
                    Create New User
                </button>
            </div>

            {loading ? (
                <div className="loading">Loading users...</div>
            ) : (
                <div className="users-table-container">
                    <table className="users-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Role</th>
                                <th>Requests</th>
                                <th>Created</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.map(user => (
                                <tr key={user.id}>
                                    <td>{user.firstName} {user.lastName}</td>
                                    <td>{user.email}</td>
                                    <td>
                                        <span className={`role-badge ${user.isAdmin ? 'admin' : 'user'}`}>
                                            {user.isAdmin ? 'Admin' : 'User'}
                                        </span>
                                    </td>
                                    <td>{user.requestCount || 0}</td>
                                    <td>{formatDate(user.createdAt)}</td>
                                    <td className="actions">
                                        <button
                                            className="btn btn-sm btn-secondary"
                                            onClick={() => handleEditUser(user)}
                                            title="Edit User"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            className={`btn btn-sm ${user.isAdmin ? 'btn-warning' : 'btn-success'}`}
                                            onClick={() => handleToggleAdmin(user)}
                                            title={user.isAdmin ? 'Remove Admin' : 'Make Admin'}
                                        >
                                            {user.isAdmin ? 'Remove Admin' : 'Make Admin'}
                                        </button>
                                        <button
                                            className="btn btn-sm btn-danger"
                                            onClick={() => handleDeleteUser(user)}
                                            title="Delete User"
                                        >
                                            Delete
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {users.length === 0 && !loading && (
                        <div className="no-users">
                            <p>No users found.</p>
                        </div>
                    )}
                </div>
            )}

            <UserModal
                user={editingUser}
                isOpen={showModal}
                onClose={() => setShowModal(false)}
                onSave={handleSaveUser}
            />
        </div>
    );
};

export default UserManagement;