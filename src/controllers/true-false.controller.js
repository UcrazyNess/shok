const TrueFalseService = require('../services/true-false.service');
const CategoryService = require('../services/category.service');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['PENDING', 'ACTIVE', 'INACTIVE'];

class TrueFalseController {
    async getAll(req, res, next) {
        try {
            const { categoryId, status } = req.query;

            if (status && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            const questions = await TrueFalseService.findAll({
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
            const question = await TrueFalseService.findById(req.params.id);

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
                points,
                status,
                order,
            } = req.body;

            if (!categoryId || typeof categoryId !== 'string') {
                throw new AppError('انتخاب دسته‌بندی الزامی است.', 400);
            }

            if (!title || typeof title !== 'string' || !title.trim()) {
                throw new AppError('عنوان سؤال الزامی است.', 400);
            }

            if (typeof correctAnswer !== 'boolean') {
                throw new AppError('پاسخ صحیح باید true یا false باشد.', 400);
            }

            if (
                points !== undefined &&
                (!Number.isInteger(points) || points < 0)
            ) {
                throw new AppError('امتیاز باید عدد صحیح نامنفی باشد.', 400);
            }

            if (
                status !== undefined &&
                !VALID_STATUSES.includes(status)
            ) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            if (
                order !== undefined &&
                (!Number.isInteger(order) || order < 0)
            ) {
                throw new AppError('ترتیب باید عدد صحیح نامنفی باشد.', 400);
            }

            const category = await CategoryService.findById(categoryId);

            if (!category) {
                throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
            }

            const question = await TrueFalseService.create({
                categoryId,
                title: title.trim(),
                description,
                imageUrl,
                correctAnswer,
                points,
                status,
                order,
            });

            res.status(201).json({
                status: 'success',
                message: 'سؤال با موفقیت ایجاد شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const {
                categoryId,
                title,
                description,
                imageUrl,
                correctAnswer,
                points,
                status,
                order,
            } = req.body;

            const existingQuestion = await TrueFalseService.findById(
                req.params.id
            );

            if (!existingQuestion) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            if (
                title !== undefined &&
                (typeof title !== 'string' || !title.trim())
            ) {
                throw new AppError('عنوان سؤال معتبر نیست.', 400);
            }

            if (
                categoryId !== undefined &&
                (typeof categoryId !== 'string' || !categoryId)
            ) {
                throw new AppError('دسته‌بندی معتبر نیست.', 400);
            }

            if (
                correctAnswer !== undefined &&
                typeof correctAnswer !== 'boolean'
            ) {
                throw new AppError('پاسخ صحیح باید true یا false باشد.', 400);
            }

            if (
                points !== undefined &&
                (!Number.isInteger(points) || points < 0)
            ) {
                throw new AppError('امتیاز باید عدد صحیح نامنفی باشد.', 400);
            }

            if (
                status !== undefined &&
                !VALID_STATUSES.includes(status)
            ) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            if (
                order !== undefined &&
                (!Number.isInteger(order) || order < 0)
            ) {
                throw new AppError('ترتیب باید عدد صحیح نامنفی باشد.', 400);
            }

            if (categoryId) {
                const category = await CategoryService.findById(categoryId);

                if (!category) {
                    throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
                }
            }

            const question = await TrueFalseService.update(req.params.id, {
                categoryId,
                title: title?.trim(),
                description,
                imageUrl,
                correctAnswer,
                points,
                status,
                order,
            });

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
            const question = await TrueFalseService.findById(req.params.id);

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            await TrueFalseService.delete(req.params.id);

            res.status(200).json({
                status: 'success',
                message: 'سؤال با موفقیت حذف شد.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new TrueFalseController();