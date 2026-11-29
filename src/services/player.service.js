
const prisma = require('../config/database');
const AppError = require('../utils/appError');

const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
};

// حروف کلمه را بههم‌ریخته می‌کند (به‌شرط امکان، متفاوت از کلمهٔ اصلی)
const scramble = (word) => {
    const letters = [...String(word).replace(/\s/g, '')];
    let out = shuffle(letters);
    for (let i = 0; i < 10 && out.join('') === letters.join(''); i++) out = shuffle(letters);
    return out;
};
class PlayerService {

    // ایجاد بازیکن
    static async create(data) {
        const existingPlayer = await prisma.player.findUnique({
            where: { browserKey: data.browserKey },
        });

        if (existingPlayer) {
            throw new AppError('این مرورگر قبلاً ثبت‌نام کرده است.', 409);
        }

        const accessCode = await prisma.accessCode.findUnique({
            where: { code: data.accessCode },
            include: {
                _count: {
                    select: { players: true },
                },
            },
        });

        if (!accessCode) {
            throw new AppError('کد ورود معتبر نیست.', 404);
        }

        if (accessCode.status !== 'ACTIVE') {
            throw new AppError('این کد غیرفعال است.', 403);
        }

        if (accessCode.expiresAt && accessCode.expiresAt <= new Date()) {
            throw new AppError('مهلت استفاده از این کد به پایان رسیده است.', 403);
        }

        if (
            accessCode.maxUses !== null &&
            accessCode._count.players >= accessCode.maxUses
        ) {
            throw new AppError('ظرفیت استفاده از این کد تکمیل شده است.', 403);
        }

        return prisma.player.create({
            data: {
                username: data.username,
                gender: data.gender,
                browserKey: data.browserKey,
                accessCodeId: accessCode.id,
            },
            select: {
                id: true,
                username: true,
                gender: true,
                score: true,
                completed: true,
                lastActiveAt: true,
                createdAt: true,
            },
        });
    }

    // دریافت همه بازیکنان
    static async findAll({ search, accessCodeId, completed, page = 1, limit = 20 } = {}) {
        const where = {};

        if (search) {
            where.username = {
                contains: search,
            };
        }

        if (accessCodeId) {
            where.accessCodeId = accessCodeId;
        }

        if (completed !== undefined) {
            where.completed = completed;
        }

        const skip = (page - 1) * limit;

        const [players, total] = await prisma.$transaction([
            prisma.player.findMany({
                where,
                skip,
                take: limit,
                orderBy: { createdAt: 'desc' },
                select: {
                    id: true,
                    username: true,
                    score: true,
                    completed: true,
                    lastActiveAt: true,
                    createdAt: true,
                    accessCode: {
                        select: {
                            id: true,
                            code: true,
                        },
                    },
                    _count: {
                        select: {
                            answers: true,
                        },
                    },
                },
            }),
            prisma.player.count({ where }),
        ]);

        return {
            players,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    // دریافت اطلاعات یک بازیکن
    static async findById(id) {
        const player = await prisma.player.findUnique({
            where: { id },
            select: {
                id: true,
                username: true,
                score: true,
                completed: true,
                lastActiveAt: true,
                createdAt: true,
                updatedAt: true,
                accessCode: {
                    select: {
                        id: true,
                        code: true,
                    },
                },
                answers: {
                    orderBy: { createdAt: 'desc' },
                },
            },
        });

        if (!player) {
            throw new AppError('بازیکن پیدا نشد.', 404);
        }

        return player;
    }

    // ویرایش اطلاعات بازیکن
    static async update(id, data) {
        const player = await prisma.player.findUnique({
            where: { id },
        });

        if (!player) {
            throw new AppError('بازیکن پیدا نشد.', 404);
        }

        const updateData = {};

        if (data.username !== undefined) {
            updateData.username = data.username;
        }

        if (data.score !== undefined) {
            updateData.score = data.score;
        }

        if (data.completed !== undefined) {
            updateData.completed = data.completed;
        }

        return prisma.player.update({
            where: { id },
            data: updateData,
            select: {
                id: true,
                username: true,
                score: true,
                completed: true,
                lastActiveAt: true,
                updatedAt: true,
            },
        });
    }

    // حذف بازیکن
    static async delete(id) {
        const player = await prisma.player.findUnique({
            where: { id },
        });

        if (!player) {
            throw new AppError('بازیکن پیدا نشد.', 404);
        }

        return prisma.player.delete({
            where: { id },
            select: {
                id: true,
                username: true,
            },
        });
    }

    // دریافت اطلاعات بازیکن با browserKey
    static async findByBrowserKey(browserKey) {
        const player = await prisma.player.findUnique({
            where: { browserKey },
            select: {
                id: true,
                username: true,
                score: true,
                completed: true,
                lastActiveAt: true,
            },
        });

        return player;
    }

    // به‌روزرسانی آخرین فعالیت
    static async updateLastActive(id) {
        return prisma.player.update({
            where: { id },
            data: {
                lastActiveAt: new Date(),
            },
            select: {
                id: true,
                lastActiveAt: true,
            },
        });
    }

    static async getQuestions(type) {
        const valid = ['trueFalse', 'multiChoice', 'shortAnswer', 'connections', 'puzzle'];
        if (!valid.includes(type)) {
            throw new AppError('نوع سؤال معتبر نیست.', 400);
        }

        const models = {
            trueFalse: prisma.trueFalse,
            multiChoice: prisma.multiChoice,
            shortAnswer: prisma.shortAnswer,
            connections: prisma.connections ?? prisma.connection,
            puzzle: prisma.puzzle ?? prisma.puzzles,
        };
        const model = models[type];

        if (!model) {
            throw new AppError('مدل دیتابیس این نوع سؤال پیدا نشد.', 500);
        }

        const questions = await model.findMany({
            where: { status: 'ACTIVE' },
            select: {
                id: true,
                title: true,
                description: true,
                points: true,
                imageUrl: true,
                category: { select: { id: true, title: true, order: true } },

                ...(type === 'multiChoice' && {
                    options: { select: { id: true, title: true } },
                }),
                ...(type === 'connections' && {
                    pairs: {
                        select: { leftValue: true, rightValue: true, order: true },
                        orderBy: { order: 'asc' },
                    },
                }),
                ...(type === 'puzzle' && { answer: true }),
            },
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        });

        // پاسخ صحیح هرگز به بازیکن نمی‌رسد
        if (type === 'connections') {
            return questions.map(({ pairs, ...q }) => ({
                ...q,
                leftItems: pairs.map((p) => p.leftValue),
                rightItems: shuffle(pairs.map((p) => p.rightValue)),
            }));
        }
        if (type === 'puzzle') {
            return questions.map(({ answer, ...q }) => ({ ...q, letters: scramble(answer) }));
        }
        return questions;
    }

}

module.exports = PlayerService;
