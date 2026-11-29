const prisma = require('../config/database');

class CategoryService {
    async create(data) {
        return prisma.category.create({
            data: {
                title: data.title,
                description: data.description || null,
                imageUrl: data.imageUrl || null,
                status: data.status || 'PENDING',
                order: data.order ?? 0,
            },
        });
    }

    async findAll() {
        return prisma.category.findMany({
            orderBy: [
                { order: 'asc' },
                { createdAt: 'desc' },
            ],
            include: {
                _count: {
                    select: {
                        trueFalseQuestions: true,
                        multiChoiceQuestions: true,
                        connectionsQuestions: true,
                        puzzleQuestions: true,
                        shortAnswerQuestions: true,
                    },
                },
            },
        });
    }

    async findById(id) {
        return prisma.category.findUnique({
            where: { id },
            include: {
                _count: {
                    select: {
                        trueFalseQuestions: true,
                        multiChoiceQuestions: true,
                        connectionsQuestions: true,
                        puzzleQuestions: true,
                        shortAnswerQuestions: true,
                    },
                },
            },
        });
    }

    async update(id, data) {
        return prisma.category.update({
            where: { id },
            data: {
                ...(data.title !== undefined && { title: data.title }),
                ...(data.description !== undefined && {
                    description: data.description,
                }),
                ...(data.imageUrl !== undefined && {
                    imageUrl: data.imageUrl,
                }),
                ...(data.status !== undefined && {
                    status: data.status,
                }),
                ...(data.order !== undefined && {
                    order: data.order,
                }),
            },
        });
    }

    async delete(id) {
        return prisma.category.delete({
            where: { id },
        });
    }
}

module.exports = new CategoryService();