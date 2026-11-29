
const PlayerService = require('../services/player.service');
const AppError = require('../utils/appError');
const crypto = require('crypto');

class PlayerController {
    // ثبت‌نام بازیکن
    static async register(req, res, next) {
        try {
            const { username, accessCode, gender } = req.body;

            if (!username || typeof username !== 'string' || !username.trim()) {
                throw new AppError('نام بازیکن الزامی است.', 400);
            }

            if (!accessCode || !/^\d{4,12}$/.test(String(accessCode))) {
                throw new AppError('کد ورود معتبر نیست.', 400);
            }

            const validGenders = ['MALE', 'FEMALE'];

            if (!validGenders.includes(gender)) {
                throw new AppError('جنسیت بازیکن معتبر نیست.', 400);
            }

            const browserKey = crypto.randomBytes(32).toString('hex');

            const player = await PlayerService.create({
                username: username.trim(),
                gender,
                accessCode: String(accessCode),
                browserKey,
            });

            res.status(201).json({
                success: true,
                message: 'ثبت‌نام با موفقیت انجام شد.',
                data: {
                    player,
                    token: browserKey,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    // دریافت پروفایل بازیکن
    static async me(req, res, next) {
        try {
            const player = await PlayerService.findByBrowserKey(
                req.player.browserKey
            );

            if (!player) {
                throw new AppError('بازیکن پیدا نشد.', 404);
            }

            res.status(200).json({
                success: true,
                data: player,
            });
        } catch (error) {
            next(error);
        }
    }

    // دریافت لیست بازیکنان (ادمین)
    static async findAll(req, res, next) {
        try {
            const { search, accessCodeId, completed } = req.query;

            const page = Number.parseInt(req.query.page, 10) || 1;
            const limit = Number.parseInt(req.query.limit, 10) || 20;

            if (page < 1 || limit < 1 || limit > 100) {
                throw new AppError('مقادیر صفحه‌بندی معتبر نیستند.', 400);
            }

            let completedFilter;

            if (completed !== undefined) {
                if (!['true', 'false'].includes(completed)) {
                    throw new AppError('فیلتر وضعیت تکمیل معتبر نیست.', 400);
                }

                completedFilter = completed === 'true';
            }

            const result = await PlayerService.findAll({
                search,
                accessCodeId,
                completed: completedFilter,
                page,
                limit,
            });

            res.status(200).json({
                success: true,
                data: result.players,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // دریافت یک بازیکن (ادمین)
    static async findById(req, res, next) {
        try {
            const player = await PlayerService.findById(req.params.id);

            res.status(200).json({
                success: true,
                data: player,
            });
        } catch (error) {
            next(error);
        }
    }

    // ویرایش بازیکن (ادمین)
    static async update(req, res, next) {
        try {
            const { username, score, completed } = req.body;

            if (Object.keys(req.body).length === 0) {
                throw new AppError('حداقل یک فیلد برای ویرایش ارسال کنید.', 400);
            }

            if (
                username !== undefined &&
                (typeof username !== 'string' || !username.trim())
            ) {
                throw new AppError('نام بازیکن معتبر نیست.', 400);
            }

            if (score !== undefined && (!Number.isInteger(score) || score < 0)) {
                throw new AppError('امتیاز باید عدد صحیح نامنفی باشد.', 400);
            }

            if (completed !== undefined && typeof completed !== 'boolean') {
                throw new AppError('مقدار completed باید boolean باشد.', 400);
            }

            const player = await PlayerService.update(req.params.id, {
                username: username?.trim(),
                score,
                completed,
            });

            res.status(200).json({
                success: true,
                message: 'اطلاعات بازیکن ویرایش شد.',
                data: player,
            });
        } catch (error) {
            next(error);
        }
    }

    // حذف بازیکن (ادمین)
    static async delete(req, res, next) {
        try {
            const player = await PlayerService.delete(req.params.id);

            res.status(200).json({
                success: true,
                message: 'بازیکن حذف شد.',
                data: player,
            });
        } catch (error) {
            next(error);
        }
    }


    static async getQuestions(req, res, next) {
        try {
            const { type } = req.query;

            console.log('Received question type:', type);

            const validTypes = ['trueFalse', 'multiChoice', 'shortAnswer', 'connections', 'puzzle'];    

            if (!validTypes.includes(type)) {
                throw new AppError('نوع سؤال معتبر نیست.', 400);
            }

            const questions = await PlayerService.getQuestions(type);

            return res.status(200).json({
                success: true,
                count: questions.length,
                data: questions,
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = PlayerController;
