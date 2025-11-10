const express = require('express');
const { body, param, query } = require('express-validator');
const router = express.Router();
const treeController = require('../controllers/treeController');
const { authenticate } = require('../middleware/auth');

// Validation middleware
const personValidation = [
    body('firstName').trim().isLength({ min: 1 }),
    body('lastName').trim().isLength({ min: 1 }),
    body('gender').isIn(['male', 'female', 'other']),
    body('birthDate').optional().isISO8601(),
    body('deathDate').optional().isISO8601()
];

const relationshipValidation = [
    body('person1Id').isUUID(),
    body('person2Id').isUUID(),
    body('relationshipType').isIn(['PARENT', 'CHILD', 'SPOUSE', 'SIBLING'])
];

const searchValidation = [
    query('q').isLength({ min: 2 }).withMessage('Search query must be at least 2 characters')
];

const addPersonWithRelationshipValidation = [
    body('firstName').trim().isLength({ min: 1 }),
    body('lastName').trim().isLength({ min: 1 }),
    body('gender').isIn(['male', 'female']),
    body('relationshipType').isIn(['sibling', 'spouse', 'parent', 'child']),
    body('relatedPersonId').isLength({ min: 1 }),
    body('birthDate').optional().isISO8601(),
    body('deathDate').optional().isISO8601()
];

// Public routes (tree viewing)
router.get('/', treeController.getFullTree);
router.get('/person/:id', param('id').isUUID(), treeController.getPerson);
router.get('/relationships/:personId', param('personId').isUUID(), treeController.getRelationships);
router.get('/search', searchValidation, treeController.searchTree);
router.get('/stats', treeController.getTreeStats);

// Protected routes (tree editing) - require authentication
router.post('/person', authenticate, personValidation, treeController.addPerson);
router.put('/person/:id', authenticate, param('id').isUUID(), treeController.updatePerson);
router.delete('/person/:id', authenticate, param('id').isUUID(), treeController.deletePerson);
router.post('/person-with-relationship', authenticate, addPersonWithRelationshipValidation, treeController.addPersonWithRelationship);
router.post('/relationship', authenticate, relationshipValidation, treeController.createRelationship);

module.exports = router;
