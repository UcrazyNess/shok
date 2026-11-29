const prisma = require('../config/database');

class TrueFalseService {
    async create(data) {
        return prisma.trueFalse.create({
            data: {
                categoryId: data.categoryId,
                title: data.title,
                description: data.description ?? null,
                imageUrl: data.imageUrl ?? null,
                correctAnswer: data.correctAnswer,
                points: data.points ?? 10,
                status: data.status ?? 'PENDING',
                order: data.order ?? 0,
            },
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
        });
    }

    async findAll(filters = {}) {
        return prisma.trueFalse.findMany({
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
            },
        });
    }

    async findById(id) {
        return prisma.trueFalse.findUnique({
            where: { id },
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
        });
    }

    async update(id, data) {
        return prisma.trueFalse.update({
            where: { id },
            data: {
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
                ...(data.correctAnswer !== undefined && {
                    correctAnswer: data.correctAnswer,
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
            },
            include: {
                category: {
                    select: {
                        id: true,
                        title: true,
                    },
                },
            },
        });
    }

    async delete(id) {
        return prisma.trueFalse.delete({
            where: { id },
        });
    }
}

module.exports = new TrueFalseService();