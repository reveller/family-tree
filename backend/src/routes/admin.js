const express = require('express');
const { body, param, query } = require('express-validator');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { authenticate, isAdmin } = require('../middleware/auth');

// All routes require admin authentication
router.use(authenticate);
router.use(isAdmin);

// Request management routes
router.get('/requests', adminController.getAllRequests);
router.put('/requests/:id/approve', param('id').isUUID(), adminController.approveRequest);
router.put('/requests/:id/reject', 
    param('id').isUUID(),
    body('reason').trim().isLength({ min: 1 }),
    adminController.rejectRequest
);
router.post('/requests/:id/comment',
    param('id').isUUID(),
    body('comment').trim().isLength({ min: 1 }),
    adminController.commentOnRequest
);

// Dashboard and statistics
router.get('/stats', adminController.getDashboardStats);

// User management
router.get('/users', adminController.getAllUsers);
router.post('/users', 
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('firstName').trim().isLength({ min: 1 }),
    body('lastName').trim().isLength({ min: 1 }),
    body('isAdmin').optional().isBoolean(),
    adminController.createUser
);
router.put('/users/:id',
    param('id').isUUID(),
    body('email').optional().isEmail().normalizeEmail(),
    body('firstName').optional().trim().isLength({ min: 1 }),
    body('lastName').optional().trim().isLength({ min: 1 }),
    body('isAdmin').optional().isBoolean(),
    adminController.updateUser
);
router.delete('/users/:id', 
    param('id').isUUID(), 
    adminController.deleteUser
);
router.put('/users/:id/toggle-admin',
    param('id').isUUID(),
    adminController.toggleAdminStatus
);

module.exports = router;
