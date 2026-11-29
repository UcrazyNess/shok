const puzzleService = require('../services/puzzle.service');

class PuzzleController {
  async findAll(req, res, next) {
    try {
      const result = await puzzleService.findAll(req.query);

      res.status(200).json({
        status: 'success',
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }

  async findById(req, res, next) {
    try {
      const puzzle = await puzzleService.findById(req.params.id);

      res.status(200).json({
        status: 'success',
        data: puzzle,
      });
    } catch (error) {
      next(error);
    }
  }

  async create(req, res, next) {
    try {
      const puzzle = await puzzleService.create(req.body);

      res.status(201).json({
        status: 'success',
        message: 'پازل با موفقیت ایجاد شد',
        data: puzzle,
      });
    } catch (error) {
      next(error);
    }
  }

  async update(req, res, next) {
    try {
      const puzzle = await puzzleService.update(
        req.params.id,
        req.body
      );

      res.status(200).json({
        status: 'success',
        message: 'پازل با موفقیت ویرایش شد',
        data: puzzle,
      });
    } catch (error) {
      next(error);
    }
  }

  async delete(req, res, next) {
    try {
      const result = await puzzleService.delete(req.params.id);

      res.status(200).json({
        status: 'success',
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
}

module.exports = new PuzzleController();