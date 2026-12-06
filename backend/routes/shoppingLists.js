const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { generateShoppingList } = require('../controllers/shoppingListController');

const router = express.Router();

router.use(requireAuth);
router.get('/generate', generateShoppingList);

module.exports = router;
