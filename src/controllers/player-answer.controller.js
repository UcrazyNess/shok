const PlayerAnswerService = require('../services/player-answer.service');
const AppError = require('../utils/appError');

class PlayerAnswerController {
    // ثبت پاسخ توسط بازیکن
    static async create(req, res, next) {
        try {
            if (!req.player?.id) {
                throw new AppError('احراز هویت بازیکن انجام نشده است.', 401);
            }

            const { questionType, questionId, answer } = req.body;

            if (
                questionType === undefined ||
                questionId === undefined ||
                answer === undefined ||
                answer === null
            ) {
                throw new AppError(
                    'نوع سؤال، شناسه سؤال و پاسخ الزامی هستند.',
                    400
                );
            }

            const result = await PlayerAnswerService.create(
                req.player.id,
                {
                    questionType,
                    questionId,
                    answer,
                }
            );

            return res.status(201).json({
                success: true,
                message: 'پاسخ شما با موفقیت ثبت شد.',
                data: result.data,
            });
        } catch (error) {
            next(error);
        }
    }

    // پاسخ‌های بازیکن فعلی
    static async findMyAnswers(req, res, next) {
        try {
            const answers = await PlayerAnswerService.findByPlayer(
                req.player.id
            );

            res.status(200).json({
                success: true,
                data: answers,
            });
        } catch (error) {
            next(error);
        }
    }

    // لیست پاسخ‌ها برای ادمین
    static async findAll(req, res, next) {
        try {
            const { playerId, questionType } = req.query;

            const page = Number.parseInt(req.query.page, 10) || 1;
            const limit = Number.parseInt(req.query.limit, 10) || 20;

            if (
                !Number.isInteger(page) ||
                !Number.isInteger(limit) ||
                page < 1 ||
                limit < 1 ||
                limit > 100
            ) {
                throw new AppError(
                    'مقادیر صفحه‌بندی معتبر نیستند.',
                    400
                );
            }

            if (
                questionType &&
                !PlayerAnswerService.QUESTION_TYPES.includes(questionType)
            ) {
                throw new AppError('نوع سؤال معتبر نیست.', 400);
            }

            const result = await PlayerAnswerService.findAll({
                playerId,
                questionType,
                page,
                limit,
            });

            res.status(200).json({
                success: true,
                data: result.answers,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // جزئیات پاسخ برای ادمین
    static async findById(req, res, next) {
        try {
            const answer = await PlayerAnswerService.findById(
                req.params.id
            );

            res.status(200).json({
                success: true,
                data: answer,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = PlayerAnswerController;