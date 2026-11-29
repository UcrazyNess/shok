const prisma = require('../config/database');

class ConnectionsService {
    async create(data) {
        return prisma.connections.create({
            data: {
                categoryId: data.categoryId,
                title: data.title,
                description: data.description ?? null,
                imageUrl: data.imageUrl ?? null,
                points: data.points ?? 10,
                status: data.status ?? 'PENDING',
                order: data.order ?? 0,

                pairs: {
                    create: data.pairs.map((pair, index) => ({
                        leftValue: pair.leftValue,
                        rightValue: pair.rightValue,
                        order: pair.order ?? index,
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
                pairs: {
                    orderBy: { order: 'asc' },
                },
            },
        });
    }

    async findAll(filters = {}) {
        return prisma.connections.findMany({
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
                pairs: {
                    orderBy: { order: 'asc' },
                },
            },
        });
    }

    async findById(id) {
        return prisma.connections.findUnique({
            where: { id },
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
                pairs: {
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

            if (data.pairs !== undefined) {
                await tx.connectionPair.deleteMany({
                    where: { questionId: id },
                });

                updateData.pairs = {
                    create: data.pairs.map((pair, index) => ({
                        leftValue: pair.leftValue,
                        rightValue: pair.rightValue,
                        order: pair.order ?? index,
                    })),
                };
            }

            return tx.connections.update({
                where: { id },
                data: updateData,
                include: {
                    category: {
                        select: {
                            id: true,
                            title: true,
                        },
                    },
                    pairs: {
                        orderBy: { order: 'asc' },
                    },
                },
            });
        });
    }

    async delete(id) {
        return prisma.connections.delete({
            where: { id },
        });
    }
}

module.exports = new ConnectionsService();