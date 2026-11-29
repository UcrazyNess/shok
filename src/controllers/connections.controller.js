const ConnectionsService = require('../services/connections.service');
const CategoryService = require('../services/category.service');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['PENDING', 'ACTIVE', 'INACTIVE'];

class ConnectionsController {
    validatePairs(pairs) {
        if (!Array.isArray(pairs) || pairs.length < 2) {
            throw new AppError('حداقل دو جفت برای سؤال لازم است.', 400);
        }

        if (pairs.length > 10) {
            throw new AppError('حداکثر ۱۰ جفت برای هر سؤال مجاز است.', 400);
        }

        for (const pair of pairs) {
            if (
                !pair ||
                typeof pair.leftValue !== 'string' ||
                !pair.leftValue.trim() ||
                typeof pair.rightValue !== 'string' ||
                !pair.rightValue.trim()
            ) {
                throw new AppError(
                    'مقدار سمت راست و چپ تمام جفت‌ها الزامی است.',
                    400
                );
            }

            if (
                pair.order !== undefined &&
                (!Number.isInteger(pair.order) || pair.order < 0)
            ) {
                throw new AppError(
                    'ترتیب جفت باید عدد صحیح نامنفی باشد.',
                    400
                );
            }
        }

        const leftValues = pairs.map((pair) =>
            pair.leftValue.trim().toLowerCase()
        );

        const rightValues = pairs.map((pair) =>
            pair.rightValue.trim().toLowerCase()
        );

        if (new Set(leftValues).size !== leftValues.length) {
            throw new AppError('مقادیر سمت چپ نباید تکراری باشند.', 400);
        }

        if (new Set(rightValues).size !== rightValues.length) {
            throw new AppError('مقادیر سمت راست نباید تکراری باشند.', 400);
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

        if (data.pairs !== undefined) {
            this.validatePairs(data.pairs);
        }
    }

    async getAll(req, res, next) {
        try {
            const { categoryId, status } = req.query;

            if (status && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت سؤال معتبر نیست.', 400);
            }

            const questions = await ConnectionsService.findAll({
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
            const question = await ConnectionsService.findById(req.params.id);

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
                pairs,
            } = req.body;

            const data = {
                categoryId,
                title,
                description,
                imageUrl,
                points,
                status,
                order,
                pairs,
            };

            this.validateQuestion(data);

            const category = await CategoryService.findById(categoryId);

            if (!category) {
                throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
            }

            const question = await ConnectionsService.create({
                ...data,
                title: title.trim(),
                pairs: pairs.map((pair) => ({
                    ...pair,
                    leftValue: pair.leftValue.trim(),
                    rightValue: pair.rightValue.trim(),
                })),
            });

            res.status(201).json({
                status: 'success',
                message: 'سؤال اتصال با موفقیت ایجاد شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async update(req, res, next) {
        try {
            const existingQuestion = await ConnectionsService.findById(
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
                pairs,
            } = req.body;

            const data = {
                categoryId,
                title,
                description,
                imageUrl,
                points,
                status,
                order,
                pairs,
            };

            this.validateQuestion(data, true);

            if (categoryId !== undefined) {
                const category = await CategoryService.findById(categoryId);

                if (!category) {
                    throw new AppError('دسته‌بندی انتخاب‌شده وجود ندارد.', 404);
                }
            }

            const question = await ConnectionsService.update(
                req.params.id,
                {
                    ...data,
                    ...(title !== undefined && { title: title.trim() }),
                    ...(pairs !== undefined && {
                        pairs: pairs.map((pair) => ({
                            ...pair,
                            leftValue: pair.leftValue.trim(),
                            rightValue: pair.rightValue.trim(),
                        })),
                    }),
                }
            );

            res.status(200).json({
                status: 'success',
                message: 'سؤال اتصال با موفقیت ویرایش شد.',
                data: { question },
            });
        } catch (error) {
            next(error);
        }
    }

    async delete(req, res, next) {
        try {
            const question = await ConnectionsService.findById(req.params.id);

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            await ConnectionsService.delete(req.params.id);

            res.status(200).json({
                status: 'success',
                message: 'سؤال اتصال با موفقیت حذف شد.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = new ConnectionsController();