
const PlayerService = require('../services/player.service');
const AppError = require('../utils/appError');

const protectPlayer = async (req, res, next) => {
  try {
    const authorization = req.headers.authorization;

    if (!authorization || !authorization.startsWith('Bearer ')) {
      throw new AppError('برای دسترسی باید وارد مسابقه شوید.', 401);
    }

    const browserKey = authorization.split(' ')[1];

    if (!browserKey || !/^[a-f0-9]{64}$/i.test(browserKey)) {
      throw new AppError('توکن بازیکن معتبر نیست.', 401);
    }

    const player = await PlayerService.findByBrowserKey(browserKey);

    if (!player) {
      throw new AppError('نشست بازیکن معتبر نیست.', 401);
    }

    req.player = {
      id: player.id,
      browserKey,
    };

    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { protectPlayer };
