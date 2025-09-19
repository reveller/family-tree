const express = require('express');
const multer = require('multer');
const { body } = require('express-validator');
const router = express.Router();
const requestController = require('../controllers/requestController');
const { authenticate } = require('../middleware/auth');

// Configure multer for file uploads
const upload = multer({
    dest: 'uploads/',
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
        files: 5 // max 5 files
    },
    fileFilter: (req, file, cb) => {
        // Allow images and PDFs
        const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'application/pdf'];
        if (allowedTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and PDF files are allowed.'));
        }
    }
});

// Request validation
const createRequestValidation = [
    body('type').isIn(['add_person', 'update_person', 'add_relationship']),
    body('firstName').trim().isLength({ min: 1 }),
    body('lastName').trim().isLength({ min: 1 }),
    body('gender').isIn(['male', 'female', 'other']),
    body('description').trim().isLength({ min: 1 })
];

// Routes - all require authentication
router.post('/', authenticate, upload.array('documents', 5), createRequestValidation, requestController.createRequest);
router.get('/', authenticate, requestController.getUserRequests);
router.get('/:id', authenticate, requestController.getRequest);
router.post('/:id/comment', authenticate, requestController.addComment);

module.exports = router;
