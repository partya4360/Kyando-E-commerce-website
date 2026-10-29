const express = require('express');

const {protect} = require('../middlewere/auth');
const { admin} = require('../middlewere/admin');
const {getProductById, getProducts, createProduct, updateProduct, deleteProduct, deleteGalleryImage} = require('../controllers/product');
const router = express.Router();

router.route('/').get(getProducts).post(protect, admin, createProduct);
router.route('/:id/gallery/:imageId').delete(protect, admin, deleteGalleryImage);
router.route('/:id').get(getProductById).put(protect, admin, updateProduct).delete(protect, admin, deleteProduct);
 module.exports = router;