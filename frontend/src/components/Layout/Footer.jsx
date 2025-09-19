/**
 * Footer component
 * Contains copyright, links, and site information
 */

import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
    const currentYear = new Date().getFullYear();

    return (
        <footer className="footer">
            <div className="footer-container">
                <div className="footer-content">
                    <div className="footer-section">
                        <h4>Family Tree</h4>
                        <p>A modern web application for managing and visualizing family genealogy.</p>
                    </div>

                    <div className="footer-section">
                        <h4>Quick Links</h4>
                        <ul className="footer-links">
                            <li><Link to="/">Home</Link></li>
                            <li><Link to="/tree">Family Tree</Link></li>
                            <li><Link to="/request">Submit Request</Link></li>
                        </ul>
                    </div>

                    <div className="footer-section">
                        <h4>Support</h4>
                        <ul className="footer-links">
                            <li><a href="#help">Help Center</a></li>
                            <li><a href="#contact">Contact Us</a></li>
                            <li><a href="#privacy">Privacy Policy</a></li>
                        </ul>
                    </div>

                    <div className="footer-section">
                        <h4>Connect</h4>
                        <div className="social-links">
                            <a href="#facebook" className="social-link">
                                <i className="fab fa-facebook"></i>
                            </a>
                            <a href="#twitter" className="social-link">
                                <i className="fab fa-twitter"></i>
                            </a>
                            <a href="#linkedin" className="social-link">
                                <i className="fab fa-linkedin"></i>
                            </a>
                        </div>
                    </div>
                </div>

                <div className="footer-bottom">
                    <div className="footer-copyright">
                        <p>&copy; {currentYear} Family Tree Management System. All rights reserved.</p>
                    </div>
                    <div className="footer-tech">
                        <p>Built with React, Neo4j, and Node.js</p>
                    </div>
                </div>
            </div>
        </footer>
    );
};

export default Footer;