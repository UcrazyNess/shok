const prisma = require('../config/database');

class MultiChoiceService {
    async create(data) {
        return prisma.$transaction(async (tx) => {
            return tx.multiChoice.create({
                data: {
                    categoryId: data.categoryId,
                    title: data.title,
                    description: data.description ?? null,
                    imageUrl: data.imageUrl ?? null,
                    points: data.points ?? 10,
                    status: data.status ?? 'PENDING',
                    order: data.order ?? 0,

                    options: {
                        create: data.options.map((option, index) => ({
                            title: option.title,
                            isCorrect: option.isCorrect ?? false,
                            order: option.order ?? index,
                        })),
                    },
                },
                include: {
                    category: {
                        select: {
                            id: true,
                            title: true,
                        },
                    },
                    options: {
                        orderBy: { order: 'asc' },
                    },
                },
            });
        });
    }

    async findAll(filters = {}) {
        return prisma.multiChoice.findMany({
            where: {
                ...(filters.categoryId && {
                    categoryId: filters.categoryId,
                }),
                ...(filters.status && {
                    status: filters.status,
                }),
            },
            orderBy: [
                { order: 'asc' },
                { createdAt: 'desc' },
            ],
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
                options: {
                    orderBy: { order: 'asc' },
                },
            },
        });
    }

    async findById(id) {
        return prisma.multiChoice.findUnique({
            where: { id },
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
                options: {
                    orderBy: { order: 'asc' },
                },
            },
        });
    }

    async update(id, data) {
        return prisma.$transaction(async (tx) => {
            const updateData = {
                ...(data.categoryId !== undefined && {
                    categoryId: data.categoryId,
                }),
                ...(data.title !== undefined && {
                    title: data.title,
                }),
                ...(data.description !== undefined && {
                    description: data.description,
                }),
                ...(data.imageUrl !== undefined && {
                    imageUrl: data.imageUrl,
                }),
                ...(data.points !== undefined && {
                    points: data.points,
                }),
                ...(data.status !== undefined && {
                    status: data.status,
                }),
                ...(data.order !== undefined && {
                    order: data.order,
                }),
            };

            if (data.options !== undefined) {
                await tx.multiChoiceOption.deleteMany({
                    where: { questionId: id },
                });

                updateData.options = {
                    create: data.options.map((option, index) => ({
                        title: option.title,
                        isCorrect: option.isCorrect ?? false,
                        order: option.order ?? index,
                    })),
                };
            }

            return tx.multiChoice.update({
                where: { id },
                data: updateData,
                include: {
                    category: {
                        select: {
                            id: true,
                            title: true,
                        },
                    },
                    options: {
                        orderBy: { order: 'asc' },
                    },
                },
            });
        });
    }

    async delete(id) {
        return prisma.multiChoice.delete({
            where: { id },
        });
    }
}

module.exports = new MultiChoiceService();