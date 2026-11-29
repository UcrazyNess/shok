const prisma = require('../config/database');
const AppError = require('../utils/appError');
const crypto = require('crypto');

class AccessCodeService {
    // تولید کد عددی با طول مشخص
    static generateCode(length = 6) {
        let code = '';

        for (let i = 0; i < length; i++) {
            code += crypto.randomInt(0, 10).toString();
        }

        return code;
    }




    static async createBulk({
        count,
        length,
        maxUses,
        expiresAt,
        status,
        createdById,
    }) {
        const min = 10 ** (length - 1);
        const max = 10 ** length;

        const codes = new Set();

        // تولید کدهای تصادفی یکتا
        while (codes.size < count) {
            const code = String(
                crypto.randomInt(min, max)
            );

            codes.add(code);
        }

        const accessCodes = [...codes].map((code) => ({
            code,
            maxUses: maxUses ?? null,
            expiresAt: expiresAt ? new Date(expiresAt) : null,
            status,
            createdById,
        }));

        // درج گروهی در دیتابیس
        const created = await prisma.accessCode.createMany({
            data: accessCodes,
        });

        return {
            count: created.count,
            requestedCount: count,
        };
    }


    // دریافت همه کدها
    static async findAll({ status, search, page = 1, limit = 20 } = {}) {
        const where = {};

        if (status) {
            where.status = status;
        }

        if (search) {
            where.code = {
                contains: search,
            };
        }

        const skip = (page - 1) * limit;

        const [accessCodes, total] = await prisma.$transaction([
            prisma.accessCode.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                include: {
                    _count: {
                        select: { players: true },
                    },
                },
            }),
            prisma.accessCode.count({ where }),
        ]);

        return {
            accessCodes,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    // دریافت یک کد
    static async findById(id) {
        const accessCode = await prisma.accessCode.findUnique({
            where: { id },
            include: {
                _count: {
                    select: { players: true },
                },
                players: {
                    select: {
                        id: true,
                        name: true,
                        createdAt: true,
                    },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        if (!accessCode) {
            throw new AppError('کد دسترسی پیدا نشد.', 404);
        }

        return accessCode;
    }

    // ویرایش کد
    static async update(id, data) {
        const accessCode = await prisma.accessCode.findUnique({
            where: { id },
            include: {
                _count: {
                    select: { players: true },
                },
            },
        });

        if (!accessCode) {
            throw new AppError('کد دسترسی پیدا نشد.', 404);
        }

        if (data.code && data.code !== accessCode.code) {
            const duplicate = await prisma.accessCode.findUnique({
                where: { code: data.code },
                select: { id: true },
            });

            if (duplicate) {
                throw new AppError('این کد قبلاً ثبت شده است.', 409);
            }
        }

        if (
            data.maxUses !== undefined &&
            data.maxUses !== null &&
            data.maxUses < accessCode._count.players
        ) {
            throw new AppError(
                'حداکثر تعداد استفاده نمی‌تواند کمتر از تعداد استفاده‌های فعلی باشد.',
                400
            );
        }

        const updateData = {};

        if (data.code !== undefined) updateData.code = data.code;
        if (data.status !== undefined) updateData.status = data.status;
        if (data.maxUses !== undefined) updateData.maxUses = data.maxUses;
        if (data.expiresAt !== undefined) {
            updateData.expiresAt = data.expiresAt
                ? new Date(data.expiresAt)
                : null;
        }

        return prisma.accessCode.update({
            where: { id },
            data: updateData,
            include: {
                _count: {
                    select: { players: true },
                },
            },
        });
    }

    // حذف کد
    static async delete(id) {
        const accessCode = await prisma.accessCode.findUnique({
            where: { id },
            include: {
                _count: {
                    select: { players: true },
                },
            },
        });

        if (!accessCode) {
            throw new AppError('کد دسترسی پیدا نشد.', 404);
        }

        if (accessCode._count.players > 0) {
            throw new AppError(
                'این کد قبلاً توسط بازیکن استفاده شده و قابل حذف نیست. می‌توانید آن را غیرفعال کنید.',
                400
            );
        }

        return prisma.accessCode.delete({
            where: { id },
        });
    }
}

module.exports = AccessCodeService;