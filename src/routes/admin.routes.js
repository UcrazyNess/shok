
const express = require('express');
const router = express.Router();

const AdminController = require('../controllers/admin.controller');
const CategoryController = require('../controllers/category.controller');
const TrueFalseController = require('../controllers/true-false.controller');
const MultiChoiceController = require('../controllers/multi-choice.controller');
const ConnectionsController = require('../controllers/connections.controller');
const ShortAnswerController = require('../controllers/short-answer.controller');
const AccessCodeController = require('../controllers/access-code.controller');
const PlayerController = require('../controllers/player.controller');
const PuzzleController = require('../controllers/puzzle.controller');

const { protect } = require('../middlewares/auth.middleware');

// Public
router.post('/login', AdminController.login);

// تمام مسیرهای زیر نیازمند احراز هویت هستند
router.use(protect);

// Protected
router.get('/me', AdminController.getMe);
router.post('/logout', AdminController.logout);
router.patch('/change-password', AdminController.changePassword);


// Categories
router.get('/categories', CategoryController.getAll);
router.get('/categories/:id', CategoryController.getById);
router.post('/categories', CategoryController.create);
router.patch('/categories/:id', CategoryController.update);
router.delete('/categories/:id', CategoryController.delete);

// True / False Questions
router.get('/true-false', TrueFalseController.getAll);
router.get('/true-false/:id', TrueFalseController.getById);
router.post('/true-false', TrueFalseController.create);
router.patch('/true-false/:id', TrueFalseController.update);
router.delete('/true-false/:id', TrueFalseController.delete);


// Multiple Choice Questions
router.get(
    '/multi-choice',
    MultiChoiceController.getAll.bind(MultiChoiceController)
);

router.get(
    '/multi-choice/:id',
    MultiChoiceController.getById.bind(MultiChoiceController)
);

router.post(
    '/multi-choice',
    MultiChoiceController.create.bind(MultiChoiceController)
);

router.patch(
    '/multi-choice/:id',
    MultiChoiceController.update.bind(MultiChoiceController)
);

router.delete(
    '/multi-choice/:id',
    MultiChoiceController.delete.bind(MultiChoiceController)
);
router.get(
    '/connections',
    ConnectionsController.getAll.bind(ConnectionsController)
);

router.get(
    '/connections/:id',
    ConnectionsController.getById.bind(ConnectionsController)
);

router.post(
    '/connections',
    ConnectionsController.create.bind(ConnectionsController)
);

router.patch(
    '/connections/:id',
    ConnectionsController.update.bind(ConnectionsController)
);

router.delete(
    '/connections/:id',
    ConnectionsController.delete.bind(ConnectionsController)
);
// Short Answer Questions
router.get(
    '/short-answer',
    ShortAnswerController.getAll.bind(ShortAnswerController)
);

router.get(
    '/short-answer/:id',
    ShortAnswerController.getById.bind(ShortAnswerController)
);

router.post(
    '/short-answer',
    ShortAnswerController.create.bind(ShortAnswerController)
);

router.patch(
    '/short-answer/:id',
    ShortAnswerController.update.bind(ShortAnswerController)
);

router.delete(
    '/short-answer/:id',
    ShortAnswerController.delete.bind(ShortAnswerController)
);
// Short Answer Questions
router.get('/short-answer', ShortAnswerController.getAll);
router.get('/short-answer/:id', ShortAnswerController.getById);
router.post('/short-answer', ShortAnswerController.create);
router.patch('/short-answer/:id', ShortAnswerController.update);
router.delete('/short-answer/:id', ShortAnswerController.delete);

router.get('/puzzles', PuzzleController.findAll);
router.get('/puzzles/:id', PuzzleController.findById);
router.post('/puzzles', PuzzleController.create);
router.patch('/puzzles/:id', PuzzleController.update);
router.delete('/puzzles/:id', PuzzleController.delete);

router.get('/access-codes/', AccessCodeController.findAll);
router.get('/access-codes/:id', AccessCodeController.findById);
router.post('/access-codes/', AccessCodeController.createBulk);
router.patch('/access-codes/:id', AccessCodeController.update);
router.delete('/access-codes/:id', AccessCodeController.delete);


// بعد از router.use(protect)
router.get('/players', PlayerController.findAll);
router.get('/players/:id', PlayerController.findById);
router.patch('/players/:id', PlayerController.update);
router.delete('/players/:id', PlayerController.delete);

module.exports = router;
