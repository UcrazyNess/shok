const ShortAnswerService = require('../services/short-answer.service');
const CategoryService = require('../services/category.service');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['PENDING', 'ACTIVE', 'INACTIVE'];

class ShortAnswerController {
    parseAcceptedAnswers(value) {
        if (value === undefined || value === null || value === '') {
            return null;
        }

        if (!Array.isArray(value)) {
            throw new AppError(
                'پاسخ‌های جایگزین باید به‌صورت آرایه ارسال شوند.',
                400
            );
        }

        if (value.length > 20) {
            throw new AppError('حداکثر ۲۰ پاسخ جایگزین مجاز است.', 400);
        }

        const answers = value.map((answer) => {
            if (typeof answer !== 'string' || !answer.trim()) {
                throw new AppError('تمام پاسخ‌های جایگزین باید معتبر باشند.', 400);
            }

            return answer.trim();
        });

        return JSON.stringify([...new Set(answers)]);
    }

    validateQuestion(data, isUpdate = false) {
        if (
            !isUpdate &&
            (!data.categoryId || typeof data.categoryId !== 'string')
        ) {
            throw new AppError('انتخاب دسته‌بندی الزامی است.', 400);
        }

        if (
            !isUpdate &&
            (typeof data.title !== 'string' || !data.title.trim())
        ) {
            throw new AppError('عنوان سؤال الزامی است.', 400);
        }

        if (
            data.title !== undefined &&
            (typeof data.title !== 'string' || !data.title.trim())
        ) {
            throw new AppError('عنوان سؤال معتبر نیست.', 400);
        }

        if (
            !isUpdate &&
            (typeof data.correctAnswer !== 'string' ||
                !data.correctAnswer.trim())
        ) {
            throw new AppError('پاسخ صحیح سؤال الزامی است.', 400);
        }

        if (
            data.correctAnswer !== undefined &&
            (typeof data.correctAnswer !== 'string' ||
                !data.correctAnswer.trim())
        ) {
            throw new AppError('پاسخ صحیح معتبر نیست.', 400);
        }

        if (
            data.categoryId !== undefined &&
            (typeof data.categoryId !== 'string' || !data.categoryId)
        ) {
            throw new AppError('دسته‌بندی معتبر نیست.', 400);
        }

        if (
            data.points !== undefined &&
            (!Number.isInteger(data.points) || data.points < 0)
        ) {
            throw new AppError('امتیاز باید عدد صحیح نامنفی باشد.', 400);
        }

        if (
            data.status !== undefined &&
            !VALID_STATUSES.includes(data.status)
        ) {
            throw new AppError('وضعیت سؤال معتبر نیست.', 400);
        }

        if (
            data.order !== undefined &&
            (!Number.isInteger(data.order) || data.order < 0)
        ) {
            throw new AppError('ترتیب باید عدد صحیح نامنفی باشد.', 400);
        }
    }

    async getAll(req, res, next) {
        try {
            const { categoryId, status } = req.query;

            if (status && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            const questions = await ShortAnswerService.findAll({
                categoryId,
                status,
            });

            res.status(200).json({
                status: 'success',
                results: questions.length,
                data: { questions },
            });
        } catch (error) {
            next(error);
        }
    }

    async getById(req, res, next) {
        try {
            const question = await ShortAnswerService.findById(req.params.id);

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            res.status(200).json({
                status: 'success',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async create(req, res, next) {
        try {
            const {
                categoryId,
                title,
                description,
                imageUrl,
                correctAnswer,
                acceptedAnswers,
                points,
                status,
                order,
            } = req.body;

            const data = {
                categoryId,
                title,
                correctAnswer,
                points,
                status,
                order,
            };

            this.validateQuestion(data);

            const category = await CategoryService.findById(categoryId);

            if (!category) {
                throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
            }

            const question = await ShortAnswerService.create({
                ...data,
                title: title.trim(),
                description,
                imageUrl,
                correctAnswer: correctAnswer.trim(),
                acceptedAnswers: this.parseAcceptedAnswers(acceptedAnswers),
            });

            res.status(201).json({
                status: 'success',
                message: 'سؤال تشریحی کوتاه با موفقیت ایجاد شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const existingQuestion = await ShortAnswerService.findById(
                req.params.id
            );

            if (!existingQuestion) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            const {
                categoryId,
                title,
                description,
                imageUrl,
                correctAnswer,
                acceptedAnswers,
                points,
                status,
                order,
            } = req.body;

            const data = {
                categoryId,
                title,
                correctAnswer,
                points,
                status,
                order,
            };

            this.validateQuestion(data, true);

            if (categoryId !== undefined) {
                const category = await CategoryService.findById(categoryId);

                if (!category) {
                    throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
                }
            }

            const question = await ShortAnswerService.update(
                req.params.id,
                {
                    ...data,
                    ...(title !== undefined && { title: title.trim() }),
                    ...(description !== undefined && { description }),
                    ...(imageUrl !== undefined && { imageUrl }),
                    ...(correctAnswer !== undefined && {
                        correctAnswer: correctAnswer.trim(),
                    }),
                    ...(acceptedAnswers !== undefined && {
                        acceptedAnswers: this.parseAcceptedAnswers(
                            acceptedAnswers
                        ),
                    }),
                }
            );

            res.status(200).json({
                status: 'success',
                message: 'سؤال با موفقیت ویرایش شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const question = await ShortAnswerService.findById(req.params.id);

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            await ShortAnswerService.delete(req.params.id);

            res.status(200).json({
                status: 'success',
                message: 'سؤال با موفقیت حذف شد.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ShortAnswerController();