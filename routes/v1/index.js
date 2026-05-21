'use strict';

const router = require('express').Router();

router.use('/public', require('../publicApi'));

// Future endpoints will be mounted here
// router.use('/orders', require('../orders'));
// router.use('/products', require('../inventory'));
// router.use('/auth', require('../adminAuth'));

module.exports = router;
