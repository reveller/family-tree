/**
 * Header component
 * Navigation and user authentication controls
 */

import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { toast } from 'react-toastify';

const Header = () => {
    const { user, logout, isAuthenticated, isAdmin } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
        try {
            await logout();
            toast.success('Logged out successfully');
            navigate('/');
        } catch (error) {
            toast.error('Logout failed');
        }
    };

    return (
        <header className="header">
            <div className="header-container">
                <div className="header-brand">
                    <Link to="/" className="brand-link">
                        <i className="fas fa-sitemap"></i>
                        <span className="brand-text">Family Tree</span>
                    </Link>
                </div>

                <nav className="header-nav">
                    <div className="nav-links">
                        <Link to="/" className="nav-link">Home</Link>
                        <Link to="/tree" className="nav-link">Tree</Link>
                        
                        {isAuthenticated && (
                            <>
                                <Link to="/request" className="nav-link">Requests</Link>
                                {isAdmin && (
                                    <Link to="/admin" className="nav-link admin-link">Admin</Link>
                                )}
                            </>
                        )}
                    </div>

                    <div className="nav-auth">
                        {isAuthenticated ? (
                            <div className="user-menu">
                                <span className="user-greeting">
                                    Welcome, {user?.firstName || user?.email}
                                </span>
                                <button 
                                    onClick={handleLogout}
                                    className="btn btn-outline"
                                >
                                    Logout
                                </button>
                            </div>
                        ) : (
                            <div className="auth-links">
                                <Link to="/login" className="btn btn-outline">Login</Link>
                                <Link to="/register" className="btn btn-primary">Register</Link>
                            </div>
                        )}
                    </div>
                </nav>

                {/* Mobile menu toggle (for future mobile implementation) */}
                <div className="mobile-menu-toggle">
                    <i className="fas fa-bars"></i>
                </div>
            </div>
        </header>
    );
};

export default Header;