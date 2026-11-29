    const prisma = require('../config/database');
    const AppError = require('../utils/appError');

    class PlayerAnswerService {
        static QUESTION_TYPE_MAP = {
            trueFalse: 'TRUE_FALSE',
            multiChoice: 'MULTI_CHOICE',
            connections: 'CONNECTIONS',
            puzzle: 'PUZZLE',
            shortAnswer: 'SHORT_ANSWER',

            TRUE_FALSE: 'TRUE_FALSE',
            MULTI_CHOICE: 'MULTI_CHOICE',
            CONNECTIONS: 'CONNECTIONS',
            PUZZLE: 'PUZZLE',
            SHORT_ANSWER: 'SHORT_ANSWER',
        };

        static QUESTION_TYPES = Object.values(this.QUESTION_TYPE_MAP);

        // نرمال‌سازی پاسخ‌های متنی
        static normalizeAnswer(value) {
            return String(value)
                .trim()
                .replace(/[ي]/g, 'ی')
                .replace(/[ك]/g, 'ک')
                .replace(/\u200c/g, ' ')
                .replace(/\s+/g, ' ')
                .toLowerCase();
        }

        // دریافت سؤال از دیتابیس
        static async getQuestion(tx, questionType, questionId) {
            const questionModels = {
                TRUE_FALSE: 'trueFalse',
                MULTI_CHOICE: 'multiChoice',
                CONNECTIONS: 'connections',
                PUZZLE: 'puzzle',
                SHORT_ANSWER: 'shortAnswer',
            };

            const modelName = questionModels[questionType];

            if (!modelName) {
                throw new AppError('نوع سؤال معتبر نیست.', 400);
            }

            const question = await tx[modelName].findUnique({
                where: { id: questionId },
            });

            if (!question) {
                throw new AppError('سؤال پیدا نشد.', 404);
            }

            if (question.status !== 'ACTIVE') {
                throw new AppError('این سؤال در حال حاضر فعال نیست.', 403);
            }

            return question;
        }

        // بررسی پاسخ و محاسبه امتیاز
        static async checkAnswer(tx, questionType, questionId, answer) {
            const question = await this.getQuestion(
                tx,
                questionType,
                questionId
            );

            let isCorrect = false;

            switch (questionType) {
                // درست و غلط
                case 'TRUE_FALSE': {
                    if (typeof answer !== 'boolean') {
                        throw new AppError('پاسخ باید از نوع boolean باشد.', 400);
                    }

                    isCorrect = answer === question.correctAnswer;
                    break;
                }

                // چندگزینه‌ای
                case 'MULTI_CHOICE': {
                    if (typeof answer !== 'string' || !answer.trim()) {
                        throw new AppError('گزینه انتخاب‌شده معتبر نیست.', 400);
                    }

                    const selectedOption = await tx.multiChoiceOption.findFirst({
                        where: {
                            id: answer,
                            questionId,
                        },
                        select: {
                            id: true,
                            isCorrect: true,
                        },
                    });

                    if (!selectedOption) {
                        throw new AppError('گزینه انتخاب‌شده متعلق به این سؤال نیست.', 400);
                    }

                    isCorrect = selectedOption.isCorrect;
                    break;
                }

                // اتصال‌ها
                case 'CONNECTIONS': {
                    if (!Array.isArray(answer)) {
                        throw new AppError('پاسخ اتصال‌ها باید آرایه باشد.', 400);
                    }

                    const pairs = await tx.connectionPair.findMany({
                        where: { questionId },
                    });

                    if (answer.length !== pairs.length) {
                        isCorrect = false;
                        break;
                    }

                    const submitted = new Map();
                    const usedRightValues = new Set();

                    for (const item of answer) {
                        if (
                            !item ||
                            typeof item.leftValue !== 'string' ||
                            typeof item.rightValue !== 'string' ||
                            submitted.has(item.leftValue) ||
                            usedRightValues.has(item.rightValue)
                        ) {
                            throw new AppError('ساختار پاسخ اتصال‌ها معتبر نیست.', 400);
                        }

                        submitted.set(item.leftValue, item.rightValue);
                        usedRightValues.add(item.rightValue);
                    }

                    isCorrect =
                        pairs.length > 0 &&
                        pairs.every(
                            (pair) =>
                                submitted.get(pair.leftValue) === pair.rightValue
                        );

                    break;
                }

                // پازل
                case 'PUZZLE': {
                    if (typeof answer !== 'string' || !answer.trim()) {
                        throw new AppError('پاسخ پازل معتبر نیست.', 400);
                    }

                    isCorrect =
                        this.normalizeAnswer(answer) ===
                        this.normalizeAnswer(question.answer);

                    break;
                }

                // پاسخ کوتاه
                case 'SHORT_ANSWER': {
                    if (typeof answer !== 'string' || !answer.trim()) {
                        throw new AppError('پاسخ متنی معتبر نیست.', 400);
                    }

                    let acceptedAnswers = [];

                    if (question.acceptedAnswers) {
                        try {
                            acceptedAnswers = JSON.parse(question.acceptedAnswers);

                            if (!Array.isArray(acceptedAnswers)) {
                                acceptedAnswers = [];
                            }
                        } catch {
                            acceptedAnswers = [];
                        }
                    }

                    const validAnswers = [
                        question.correctAnswer,
                        ...acceptedAnswers,
                    ];

                    isCorrect = validAnswers.some(
                        (validAnswer) =>
                            this.normalizeAnswer(validAnswer) ===
                            this.normalizeAnswer(answer)
                    );

                    break;
                }
            }

            return {
                isCorrect,
                earnedPoints: isCorrect ? question.points : 0,
            };
        }

        // ثبت پاسخ بازیکن و محاسبه فوری امتیاز در سرور
        static async create(playerId, data) {
            const questionType = this.QUESTION_TYPE_MAP[data.questionType];

            if (!questionType) {
                throw new AppError('نوع سؤال معتبر نیست.', 400);
            }

            data = {
                ...data,
                questionType,
            };

            if (!data.questionId) {
                throw new AppError('شناسه سؤال الزامی است.', 400);
            }

            if (data.answer === undefined || data.answer === null) {
                throw new AppError('پاسخ الزامی است.', 400);
            }

            return prisma.$transaction(async (tx) => {
                const player = await tx.player.findUnique({
                    where: { id: playerId },
                    select: {
                        id: true,
                        completed: true,
                    },
                });

                if (!player) {
                    throw new AppError('بازیکن پیدا نشد.', 404);
                }

                if (player.completed) {
                    throw new AppError('مسابقه شما به پایان رسیده است.', 403);
                }

                const existingAnswer = await tx.playerAnswer.findUnique({
                    where: {
                        playerId_questionType_questionId: {
                            playerId,
                            questionType: data.questionType,
                            questionId: data.questionId,
                        },
                    },
                });

                if (existingAnswer) {
                    throw new AppError('شما قبلاً به این سؤال پاسخ داده‌اید.', 409);
                }

                // محاسبه پاسخ در سمت سرور
                const result = await this.checkAnswer(
                    tx,
                    data.questionType,
                    data.questionId,
                    data.answer
                );

                const answerString = JSON.stringify(data.answer);

                // ذخیره پاسخ به همراه نتیجه واقعی در دیتابیس
                const playerAnswer = await tx.playerAnswer.create({
                    data: {
                        playerId,
                        questionType: data.questionType,
                        questionId: data.questionId,
                        answer: answerString,
                        isCorrect: result.isCorrect,
                        earnedPoints: result.earnedPoints,
                    },
                    select: {
                        id: true,
                        questionType: true,
                        questionId: true,
                        answeredAt: true,
                    },
                });

                // افزایش امتیاز بازیکن در صورت پاسخ صحیح
                await tx.player.update({
                    where: { id: playerId },
                    data: {
                        score: {
                            increment: result.earnedPoints,
                        },
                        lastActiveAt: new Date(),
                    },
                });

                // اطلاعات صحت پاسخ و امتیاز به بازیکن برگردانده نمی‌شود
                return {
                    message: 'پاسخ شما با موفقیت ثبت شد.',
                    data: playerAnswer,
                };
            });
        }

        // دریافت پاسخ‌های بازیکن بدون نمایش نتیجه
        static async findByPlayer(playerId) {
            return prisma.playerAnswer.findMany({
                where: { playerId },
                orderBy: { answeredAt: 'desc' },
                select: {
                    id: true,
                    questionType: true,
                    questionId: true,
                    answeredAt: true,
                },
            });
        }

        // دریافت پاسخ‌های همه بازیکنان برای ادمین
        static async findAll({
            playerId,
            questionType,
            page = 1,
            limit = 20,
        } = {}) {
            page = Math.max(1, Number(page) || 1);
            limit = Math.min(100, Math.max(1, Number(limit) || 20));

            const where = {};

            if (playerId) where.playerId = playerId;

            if (questionType) {
                if (!this.QUESTION_TYPES.includes(questionType)) {
                    throw new AppError('نوع سؤال معتبر نیست.', 400);
                }

                where.questionType = questionType;
            }

            const [answers, total] = await prisma.$transaction([
                prisma.playerAnswer.findMany({
                    where,
                    skip: (page - 1) * limit,
                    take: limit,
                    orderBy: { answeredAt: 'desc' },
                    include: {
                        player: {
                            select: {
                                id: true,
                                username: true,
                            },
                        },
                    },
                }),

                prisma.playerAnswer.count({ where }),
            ]);

            return {
                answers,
                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit),
                },
            };
        }

        // دریافت یک پاسخ برای ادمین
        static async findById(id) {
            const answer = await prisma.playerAnswer.findUnique({
                where: { id },
                include: {
                    player: {
                        select: {
                            id: true,
                            username: true,
                        },
                    },
                },
            });

            if (!answer) {
                throw new AppError('پاسخ پیدا نشد.', 404);
            }

            return answer;
        }
    }

    module.exports = PlayerAnswerService;