/**
 * Main application component
 * Sets up routing and global providers
 */

import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Pages
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Tree from './pages/Tree';
import Request from './pages/Request';
import Admin from './pages/Admin';

// Layout components
import Header from './components/Layout/Header';
import Footer from './components/Layout/Footer';

// Auth context
import { AuthProvider } from './context/AuthContext';
import PrivateRoute from './components/PrivateRoute';

function App() {
    return (
        <AuthProvider>
            <Router>
                <div className="app">
                    <Header />
                    <main className="main-content">
                        <Routes>
                            <Route path="/" element={<Home />} />
                            <Route path="/login" element={<Login />} />
                            <Route path="/register" element={<Register />} />
                            <Route path="/tree" element={<Tree />} />
                            <Route 
                                path="/request" 
                                element={
                                    <PrivateRoute>
                                        <Request />
                                    </PrivateRoute>
                                } 
                            />
                            <Route 
                                path="/admin/*" 
                                element={
                                    <PrivateRoute adminOnly>
                                        <Admin />
                                    </PrivateRoute>
                                } 
                            />
                            <Route path="*" element={<Navigate to="/" />} />
                        </Routes>
                    </main>
                    <Footer />
                    <ToastContainer 
                        position="top-right"
                        autoClose={5000}
                        hideProgressBar={false}
                        newestOnTop
                        closeOnClick
                        rtl={false}
                        pauseOnFocusLoss
                        draggable
                        pauseOnHover
                    />
                </div>
            </Router>
        </AuthProvider>
    );
}

export default App;
