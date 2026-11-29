const express = require('express');

const adminRoutes = require('./admin.routes');
const playerRoutes = require('./player.routes');

const router = express.Router();

router.use('/admin', adminRoutes);
router.use('/player', playerRoutes);

module.exports = router;