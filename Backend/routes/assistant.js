const express = require('express');
const { chat, generateImage } = require('../controllers/assistant');

const router = express.Router();

router.post('/chat', chat);
router.post('/generate-image', generateImage);

module.exports = router;
