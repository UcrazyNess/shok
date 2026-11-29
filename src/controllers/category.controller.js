    const CategoryService = require('../services/category.service');
    const AppError = require('../utils/appError');

    class CategoryController {
        async getAll(req, res, next) {
            try {
                const categories = await CategoryService.findAll();

                res.status(200).json({
                    status: 'success',
                    results: categories.length,
                    data: { categories },
                });
            } catch (error) {
                next(error);
            }
        }

        async getById(req, res, next) {
            try {
                const category = await CategoryService.findById(req.params.id);

                if (!category) {
                    throw new AppError('دسته‌بندی پیدا نشد.', 404);
                }

                res.status(200).json({
                    status: 'success',
                    data: { category },
                });
            } catch (error) {
                next(error);
            }
        }

        async create(req, res, next) {
            try {
                const { title, description, imageUrl, status, order } = req.body;

                if (!title || typeof title !== 'string' || !title.trim()) {
                    throw new AppError('عنوان دسته‌بندی الزامی است.', 400);
                }

                if (
                    status !== undefined &&
                    !['PENDING', 'ACTIVE', 'INACTIVE'].includes(status)
                ) {
                    throw new AppError('وضعیت دسته‌بندی معتبر نیست.', 400);
                }

                if (
                    order !== undefined &&
                    (!Number.isInteger(order) || order < 0)
                ) {
                    throw new AppError('ترتیب باید یک عدد صحیح نامنفی باشد.', 400);
                }

                const category = await CategoryService.create({
                    title: title.trim(),
                    description,
                    imageUrl,
                    status,
                    order,
                });

                res.status(201).json({
                    status: 'success',
                    message: 'دسته‌بندی با موفقیت ایجاد شد.',
                    data: { category },
                });
            } catch (error) {
                next(error);
            }
        }

        async update(req, res, next) {
            try {
                const { title, description, imageUrl, status, order } = req.body;

                const categoryExists = await CategoryService.findById(req.params.id);

                if (!categoryExists) {
                    throw new AppError('دسته‌بندی پیدا نشد.', 404);
                }

                if (
                    title !== undefined &&
                    (typeof title !== 'string' || !title.trim())
                ) {
                    throw new AppError('عنوان دسته‌بندی معتبر نیست.', 400);
                }

                if (
                    status !== undefined &&
                    !['PENDING', 'ACTIVE', 'INACTIVE'].includes(status)
                ) {
                    throw new AppError('وضعیت دسته‌بندی معتبر نیست.', 400);
                }

                if (
                    order !== undefined &&
                    (!Number.isInteger(order) || order < 0)
                ) {
                    throw new AppError('ترتیب باید یک عدد صحیح نامنفی باشد.', 400);
                }

                const category = await CategoryService.update(req.params.id, {
                    title: title?.trim(),
                    description,
                    imageUrl,
                    status,
                    order,
                });

                res.status(200).json({
                    status: 'success',
                    message: 'دسته‌بندی با موفقیت ویرایش شد.',
                    data: { category },
                });
            } catch (error) {
                next(error);
            }
        }

        async delete(req, res, next) {
            try {
                const category = await CategoryService.findById(req.params.id);

                if (!category) {
                    throw new AppError('دسته‌بندی پیدا نشد.', 404);
                }

                const deletedCategory = await CategoryService.delete(req.params.id);

                res.status(200).json({
                    status: 'success',  
                    message: 'دسته‌بندی با موفقیت حذف شد.',
                    data: { category: deletedCategory },
                });
            } catch (error) {
                next(error);
            }
        }
    }

    module.exports = new CategoryController();