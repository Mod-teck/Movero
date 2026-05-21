'use strict';
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/landingController');

router.get('/', ctrl.renderLanding);

module.exports = router;
