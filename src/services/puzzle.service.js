const crypto = require('crypto');
const prisma = require('../config/database');
const AppError = require('../utils/appError');

const VALID_STATUSES = ['PENDING', 'ACTIVE', 'INACTIVE'];
const MIN_LENGTH = 2;
const MAX_LENGTH = 20;

// ------------------------------------------------------------------
// به‌هم‌ریختن حروف کلمه (Word Scramble)
// ------------------------------------------------------------------

// حروف را بر اساس code point جدا می‌کنیم تا فارسی/یونیکد درست کار کند
const toLetters = (word) => Array.from(word);

const shuffleLetters = (letters) => {
  const arr = [...letters];

  // Fisher–Yates با منبع تصادفی امن
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }

  return arr;
};

/**
 * حروف کلمه را طوری بُر می‌زند که نتیجه با خود کلمه متفاوت باشد
 * (مگر این‌که همه‌ی حروف یکسان باشند، مثل «اا»).
 */
const scrambleWord = (word) => {
  const letters = toLetters(word);
  const canDiffer = new Set(letters).size > 1;

  if (!canDiffer) return letters;

  for (let attempt = 0; attempt < 20; attempt++) {
    const shuffled = shuffleLetters(letters);
    if (shuffled.join('') !== word) return shuffled;
  }

  // حالت بسیار نادر: چرخش یک‌واحدی تا مطمئن شویم با اصل فرق دارد
  const rotated = [...letters.slice(1), letters[0]];
  return rotated.join('') !== word ? rotated : letters.reverse();
};

const buildConfig = (answer) => {
  const letters = scrambleWord(answer);

  return JSON.stringify({
    type: 'WORD_SCRAMBLE',
    scrambled: letters.join(''),
    letters,
    length: letters.length,
  });
};

// ------------------------------------------------------------------
// فرمت خروجی
// ------------------------------------------------------------------

const parseStoredConfig = (config) => {
  if (!config) return null;

  try {
    return JSON.parse(config);
  } catch {
    return null;
  }
};

// نسخه‌ی کامل (مخصوص ادمین)
const formatPuzzle = (puzzle) => {
  if (!puzzle) return puzzle;

  return {
    ...puzzle,
    config: parseStoredConfig(puzzle.config),
  };
};

// نسخه‌ی بدون پاسخ (مخصوص بازیکن) — پاسخ هرگز نباید به کلاینت بازیکن برسد
const toPlayerView = (puzzle) => {
  if (!puzzle) return puzzle;

  const { answer, config, ...rest } = puzzle;
  const parsed = typeof config === 'string' ? parseStoredConfig(config) : config;

  return {
    ...rest,
    scrambled: parsed?.scrambled ?? null,
    letters: parsed?.letters ?? null,
    length: parsed?.length ?? toLetters(answer || '').length,
  };
};

// ------------------------------------------------------------------
// اعتبارسنجی
// ------------------------------------------------------------------

const validateAnswer = (answer) => {
  if (typeof answer !== 'string' || !answer.trim()) {
    throw new AppError('کلمه‌ی پازل الزامی است', 400);
  }

  const word = answer.trim();

  if (/\s/.test(word)) {
    throw new AppError('پاسخ باید فقط یک کلمه باشد (بدون فاصله)', 400);
  }

  const length = toLetters(word).length;

  if (length < MIN_LENGTH || length > MAX_LENGTH) {
    throw new AppError(
      `طول کلمه باید بین ${MIN_LENGTH} تا ${MAX_LENGTH} حرف باشد`,
      400
    );
  }

  return word;
};

const validatePuzzleData = (data, isUpdate = false) => {
  if (!isUpdate || data.title !== undefined) {
    if (typeof data.title !== 'string' || !data.title.trim()) {
      throw new AppError('عنوان پازل الزامی است', 400);
    }
  }

  if (!isUpdate || data.categoryId !== undefined) {
    if (typeof data.categoryId !== 'string' || !data.categoryId.trim()) {
      throw new AppError('دسته‌بندی پازل الزامی است', 400);
    }
  }

  if (!isUpdate || data.answer !== undefined) {
    validateAnswer(data.answer);
  }

  if (data.points !== undefined) {
    if (!Number.isInteger(data.points) || data.points < 0) {
      throw new AppError('امتیاز باید عدد صحیح و نامنفی باشد', 400);
    }
  }

  if (data.order !== undefined) {
    if (!Number.isInteger(data.order) || data.order < 0) {
      throw new AppError('ترتیب باید عدد صحیح و نامنفی باشد', 400);
    }
  }

  if (data.status !== undefined && !VALID_STATUSES.includes(data.status)) {
    throw new AppError('وضعیت پازل معتبر نیست', 400);
  }

  if (data.description !== undefined && data.description !== null &&
      typeof data.description !== 'string') {
    throw new AppError('توضیحات (راهنما) باید رشته باشد', 400);
  }

  if (data.imageUrl !== undefined && data.imageUrl !== null &&
      typeof data.imageUrl !== 'string') {
    throw new AppError('آدرس تصویر باید رشته باشد', 400);
  }

  if (data.reshuffle !== undefined && typeof data.reshuffle !== 'boolean') {
    throw new AppError('مقدار reshuffle باید true یا false باشد', 400);
  }
};

// ------------------------------------------------------------------
// سرویس
// ------------------------------------------------------------------

class PuzzleService {
  async findAll(query = {}) {
    const {
      page = 1,
      limit = 20,
      search,
      categoryId,
      status,
    } = query;

    const currentPage = Math.max(1, Number(page) || 1);
    const perPage = Math.min(100, Math.max(1, Number(limit) || 20));

    const where = {};

    if (categoryId) where.categoryId = categoryId;
    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        throw new AppError('وضعیت پازل معتبر نیست', 400);
      }
      where.status = status;
    }

    if (search) {
      where.title = {
        contains: String(search),
      };
    }

    const [puzzles, total] = await prisma.$transaction([
      prisma.puzzle.findMany({
        where,
        include: {
          category: {
            select: {
              id: true,
              title: true,
            },
          },
        },
        orderBy: [
          { order: 'asc' },
          { createdAt: 'desc' },
        ],
        skip: (currentPage - 1) * perPage,
        take: perPage,
      }),
      prisma.puzzle.count({ where }),
    ]);

    return {
      data: puzzles.map(formatPuzzle),
      pagination: {
        total,
        page: currentPage,
        limit: perPage,
        totalPages: Math.ceil(total / perPage),
      },
    };
  }

  async findById(id) {
    const puzzle = await prisma.puzzle.findUnique({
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

    if (!puzzle) {
      throw new AppError('پازل موردنظر پیدا نشد', 404);
    }

    return formatPuzzle(puzzle);
  }

  async create(data) {
    validatePuzzleData(data);

    const category = await prisma.category.findUnique({
      where: { id: data.categoryId },
      select: { id: true },
    });

    if (!category) {
      throw new AppError('دسته‌بندی موردنظر پیدا نشد', 404);
    }

    const answer = data.answer.trim();

    const puzzle = await prisma.puzzle.create({
      data: {
        categoryId: data.categoryId,
        title: data.title.trim(),
        description: data.description ?? null,
        imageUrl: data.imageUrl ?? null,
        answer,
        // config را کلاینت تعیین نمی‌کند؛ سرور از روی کلمه می‌سازد
        config: buildConfig(answer),
        points: data.points ?? 20,
        status: data.status ?? 'PENDING',
        order: data.order ?? 0,
      },
    });

    return formatPuzzle(puzzle);
  }

  async update(id, data) {
    const existingPuzzle = await prisma.puzzle.findUnique({
      where: { id },
    });

    if (!existingPuzzle) {
      throw new AppError('پازل موردنظر پیدا نشد', 404);
    }

    validatePuzzleData(data, true);

    if (data.categoryId) {
      const category = await prisma.category.findUnique({
        where: { id: data.categoryId },
        select: { id: true },
      });

      if (!category) {
        throw new AppError('دسته‌بندی موردنظر پیدا نشد', 404);
      }
    }

    const updateData = {};

    if (data.categoryId !== undefined) updateData.categoryId = data.categoryId;
    if (data.title !== undefined) updateData.title = data.title.trim();
    if (data.description !== undefined) updateData.description = data.description;
    if (data.imageUrl !== undefined) updateData.imageUrl = data.imageUrl;
    if (data.points !== undefined) updateData.points = data.points;
    if (data.status !== undefined) updateData.status = data.status;
    if (data.order !== undefined) updateData.order = data.order;

    // اگر کلمه عوض شد یا ادمین «ترکیب مجدد» خواست، حروف دوباره بُر می‌خورند
    const newAnswer =
      data.answer !== undefined ? data.answer.trim() : existingPuzzle.answer;
    const answerChanged = newAnswer !== existingPuzzle.answer;

    if (answerChanged) updateData.answer = newAnswer;

    if (answerChanged || data.reshuffle === true || !existingPuzzle.config) {
      updateData.config = buildConfig(newAnswer);
    }

    const puzzle = await prisma.puzzle.update({
      where: { id },
      data: updateData,
    });

    return formatPuzzle(puzzle);
  }

  async delete(id) {
    const puzzle = await prisma.puzzle.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!puzzle) {
      throw new AppError('پازل موردنظر پیدا نشد', 404);
    }

    await prisma.puzzle.delete({
      where: { id },
    });

    return { message: 'پازل با موفقیت حذف شد' };
  }

  // برای استفاده در کنترلر بازیکن (بدون افشای پاسخ)
  toPlayerView(puzzle) {
    return toPlayerView(puzzle);
  }

  // بررسی حدس بازیکن
  checkGuess(puzzle, guess) {
    return (
      typeof guess === 'string' &&
      guess.trim() === String(puzzle.answer).trim()
    );
  }
}

module.exports = new PuzzleService();