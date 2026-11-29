const express = require('express');
const router = express.Router();

const PlayerController = require('../controllers/player.controller');
const PlayerAnswerController = require('../controllers/player-answer.controller');
const { protectPlayer } = require('../middlewares/player-auth.middleware');

// ثبت‌نام و ورود
router.post('/register', PlayerController.register);

// مسیرهای بازیکن احراز هویت‌شده
router.get('/me', protectPlayer, PlayerController.me);

// دریافت سؤالات
router.get('/questions', protectPlayer, PlayerController.getQuestions);

// ثبت پاسخ
router.post('/answers', protectPlayer, PlayerAnswerController.create);

// دریافت پاسخ‌های بازیکن فعلی
router.get('/answers/my-answers', protectPlayer, PlayerAnswerController.findMyAnswers);

module.exports = router;