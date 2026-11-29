const AccessCodeService = require('../services/access-code.service');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['ACTIVE', 'INACTIVE'];

class AccessCodeController {
    // POST /admin/access-codes

    // POST /admin/access-codes/bulk
    static async createBulk(req, res, next) {
        try {
            const {
                count = 100,
                length = 6,
                maxUses,
                expiresAt,
                status = 'ACTIVE',
            } = req.body;

            // اعتبارسنجی تعداد کدها
            if (
                !Number.isInteger(count) ||
                count < 1 ||
                count > 10000
            ) {
                throw new AppError(
                    'تعداد کدها باید بین ۱ تا ۱۰۰۰۰ باشد.',
                    400
                );
            }

            // اعتبارسنجی طول کد
            if (
                !Number.isInteger(length) ||
                length < 4 ||
                length > 12
            ) {
                throw new AppError(
                    'طول کد باید بین ۴ تا ۱۲ باشد.',
                    400
                );
            }

            // اعتبارسنجی تعداد استفاده
            if (
                maxUses !== undefined &&
                maxUses !== null &&
                (!Number.isInteger(maxUses) || maxUses < 1)
            ) {
                throw new AppError(
                    'حداکثر تعداد استفاده باید عدد صحیح مثبت باشد.',
                    400
                );
            }

            // اعتبارسنجی وضعیت
            if (!VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت کد معتبر نیست.', 400);
            }

            // اعتبارسنجی تاریخ انقضا
            if (expiresAt !== undefined && expiresAt !== null) {
                const date = new Date(expiresAt);

                if (
                    Number.isNaN(date.getTime()) ||
                    date <= new Date()
                ) {
                    throw new AppError(
                        'تاریخ انقضا باید یک تاریخ معتبر در آینده باشد.',
                        400
                    );
                }
            }

            // بررسی ادمین
            if (!req.admin?.id) {
                throw new AppError(
                    'اطلاعات ادمین در دسترس نیست.',
                    401
                );
            }

            const result = await AccessCodeService.createBulk({
                count,
                length,
                maxUses,
                expiresAt,
                status,
                createdById: req.admin.id,
            });

            res.status(201).json({
                success: true,
                message: `${result.count} کد دسترسی با موفقیت ساخته شد.`,
                data: result,
            });

        } catch (error) {
            next(error);
        }
    }

    // GET /admin/access-codes
    static async findAll(req, res, next) {
        try {
            const { status, search } = req.query;

            const page = Number.parseInt(req.query.page, 10) || 1;
            const limit = Number.parseInt(req.query.limit, 10) || 20;

            if (page < 1 || limit < 1 || limit > 100) {
                throw new AppError('مقادیر صفحه‌بندی معتبر نیستند.', 400);
            }

            if (status && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت فیلتر معتبر نیست.', 400);
            }

            const result = await AccessCodeService.findAll({
                status,
                search,
                page,
                limit,
            });

            res.status(200).json({
                success: true,
                data: result.accessCodes,
                pagination: result.pagination,
            });
        } catch (error) {
            next(error);
        }
    }

    // GET /admin/access-codes/:id
    static async findById(req, res, next) {
        try {
            const accessCode = await AccessCodeService.findById(req.params.id);

            res.status(200).json({
                success: true,
                data: accessCode,
            });
        } catch (error) {
            next(error);
        }
    }

    // PATCH /admin/access-codes/:id
    static async update(req, res, next) {
        try {
            const {
                code,
                maxUses,
                expiresAt,
                status,
            } = req.body;

            if (Object.keys(req.body).length === 0) {
                throw new AppError('حداقل یک فیلد برای ویرایش ارسال کنید.', 400);
            }

            if (code !== undefined && !/^\d{4,12}$/.test(String(code))) {
                throw new AppError('کد باید بین ۴ تا ۱۲ رقم باشد.', 400);
            }

            if (
                maxUses !== undefined &&
                maxUses !== null &&
                (!Number.isInteger(maxUses) || maxUses < 1)
            ) {
                throw new AppError('حداکثر تعداد استفاده باید عدد صحیح مثبت باشد.', 400);
            }

            if (status !== undefined && !VALID_STATUSES.includes(status)) {
                throw new AppError('وضعیت کد معتبر نیست.', 400);
            }

            if (expiresAt !== undefined && expiresAt !== null) {
                const date = new Date(expiresAt);

                if (Number.isNaN(date.getTime()) || date <= new Date()) {
                    throw new AppError('تاریخ انقضا باید یک تاریخ معتبر در آینده باشد.', 400);
                }
            }

            const accessCode = await AccessCodeService.update(
                req.params.id,
                req.body
            );

            res.status(200).json({
                success: true,
                message: 'کد دسترسی با موفقیت ویرایش شد.',
                data: accessCode,
            });
        } catch (error) {
            next(error);
        }
    }

    // DELETE /admin/access-codes/:id
    static async delete(req, res, next) {
        try {
            await AccessCodeService.delete(req.params.id);

            res.status(200).json({
                success: true,
                message: 'کد دسترسی با موفقیت حذف شد.',
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = AccessCodeController;