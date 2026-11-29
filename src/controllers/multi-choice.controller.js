const MultiChoiceService = require('../services/multi-choice.service');
const CategoryService = require('../services/category.service');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['PENDING', 'ACTIVE', 'INACTIVE'];

class MultiChoiceController {
    validateOptions(options) {
        if (!Array.isArray(options) || options.length < 2) {
            throw new AppError('حداقل دو گزینه برای سؤال لازم است.', 400);
        }

        if (options.length > 10) {
            throw new AppError('حداکثر ۱۰ گزینه برای هر سؤال مجاز است.', 400);
        }

        for (const option of options) {
            if (
                !option ||
                typeof option.title !== 'string' ||
                !option.title.trim()
            ) {
                throw new AppError('عنوان تمام گزینه‌ها الزامی است.', 400);
            }

            if (
                option.isCorrect !== undefined &&
                typeof option.isCorrect !== 'boolean'
            ) {
                throw new AppError('وضعیت صحیح بودن گزینه باید Boolean باشد.', 400);
            }

            if (
                option.order !== undefined &&
                (!Number.isInteger(option.order) || option.order < 0)
            ) {
                throw new AppError('ترتیب گزینه باید عدد صحیح نامنفی باشد.', 400);
            }
        }

        const correctOptions = options.filter(
            (option) => option.isCorrect === true
        );

        if (correctOptions.length !== 1) {
            throw new AppError(
                'هر سؤال باید دقیقاً یک گزینه صحیح داشته باشد.',
                400
            );
        }
    }

    validateQuestion(data, isUpdate = false) {
        if (
            !isUpdate &&
            (!data.categoryId || typeof data.categoryId !== 'string')
        ) {
            throw new AppError('انتخاب دسته‌بندی الزامی است.', 400);
        }

        if (
            data.title !== undefined &&
            (typeof data.title !== 'string' || !data.title.trim())
        ) {
            throw new AppError('عنوان سؤال معتبر نیست.', 400);
        }

        if (
            !isUpdate &&
            (typeof data.title !== 'string' || !data.title.trim())
        ) {
            throw new AppError('عنوان سؤال الزامی است.', 400);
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

        if (
            data.categoryId !== undefined &&
            (typeof data.categoryId !== 'string' || !data.categoryId)
        ) {
            throw new AppError('دسته‌بندی معتبر نیست.', 400);
        }

        if (
            data.options !== undefined
        ) {
            this.validateOptions(data.options);
        }
    }

    async getAll(req, res, next) {
        try {
            const { categoryId, status } = req.query;

            if (status && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            const questions = await MultiChoiceService.findAll({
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
            const question = await MultiChoiceService.findById(req.params.id);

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
                points,
                status,
                order,
                options,
            } = req.body;

            const data = {
                categoryId,
                title,
                description,
                imageUrl,
                points,
                status,
                order,
                options,
            };

            this.validateQuestion(data);

            const category = await CategoryService.findById(categoryId);

            if (!category) {
                throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
            }

            const question = await MultiChoiceService.create({
                ...data,
                title: title.trim(),
                options: options.map((option) => ({
                    ...option,
                    title: option.title.trim(),
                })),
            });

            res.status(201).json({
                status: 'success',
                message: 'سؤال چهارگزینه‌ای با موفقیت ایجاد شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const existingQuestion = await MultiChoiceService.findById(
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
                points,
                status,
                order,
                options,
            } = req.body;

            const data = {
                categoryId,
                title,
                description,
                imageUrl,
                points,
                status,
                order,
                options,
            };

            this.validateQuestion(data, true);

            if (categoryId !== undefined) {
                const category = await CategoryService.findById(categoryId);

                if (!category) {
                    throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
                }
            }

            const question = await MultiChoiceService.update(
                req.params.id,
                {
                    ...data,
                    ...(title !== undefined && { title: title.trim() }),
                    ...(options !== undefined && {
                        options: options.map((option) => ({
                            ...option,
                            title: option.title.trim(),
                        })),
                    }),
                }
            );

            res.status(200).json({
                status: 'success',
                message: 'سؤال چهارگزینه‌ای با موفقیت ویرایش شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const question = await MultiChoiceService.findById(req.params.id);

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            await MultiChoiceService.delete(req.params.id);

            res.status(200).json({
                status: 'success',
                message: 'سؤال چهارگزینه‌ای با موفقیت حذف شد.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new MultiChoiceController();