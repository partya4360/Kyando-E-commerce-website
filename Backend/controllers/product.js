const Product = require('../models/product');
const cloudinary = require("../config/cloudinary");
const { verifyDirectUpload } = require('../utils/cloudinaryDirectUpload');

const uploadValidationError = (message) => Object.assign(new Error(message), { status: 400 });

const removeUncommittedCloudinaryImages = async (images) => {
    await Promise.all(images.map(async (image) => {
        try {
            await cloudinary.uploader.destroy(image.public_id, { resource_type: 'image' });
        } catch (error) {
            console.error('Failed to remove an uncommitted product image:', error);
        }
    }));
};

const getProducts = async (req, res) => {
    try {
        const products = await Product.find({});
        res.json(products);
    } catch (error) {
        console.error('Failed to fetch products:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

const getProductById = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (product) {
            res.json(product);
        } else {
            res.status(404).json({ message: 'Product nor Found' });
        }

    } catch (error) {
        console.error('Failed to fetch product:', error);
        res.status(500).json({ message: 'Server Error' });
    }
};

const createProduct = async (req, res) => {
    const uploadedImages = [];
    try{
        const {name, description, price, category, stock, rating, numReviews} = req.body;
        const mainImageResult = verifyDirectUpload(req.body.image, 'kyando/products');
        if (!mainImageResult) {
            return res.status(400).json({ message: 'Main product image is required.' });
        }
        uploadedImages.push(mainImageResult);
        const galleryUploads = req.body.galleryImages ?? [];
        if (!Array.isArray(galleryUploads) || galleryUploads.length > 10) {
            throw uploadValidationError('Upload up to 10 additional product images.');
        }
        const galleryResults = [];
        for (const image of galleryUploads) {
            const result = verifyDirectUpload(image, 'kyando/products');
            if (!result) {
                throw uploadValidationError('A product gallery image is invalid.');
            }
            uploadedImages.push(result);
            galleryResults.push(result);
        }
        const product = new Product({
            name,
            description,
            price,
            category,
            stock,
            rating: rating === undefined || rating === '' ? 0 : Number(rating),
            numReviews: numReviews === undefined || numReviews === '' ? 0 : Number(numReviews),
            imageUrl: mainImageResult.secure_url,
            imagePublicId: mainImageResult.public_id,
            galleryImages: galleryResults.map(result => ({
                url: result.secure_url,
                publicId: result.public_id
            }))
        });
        const savedProduct = await product.save();
        uploadedImages.length = 0;
        res.status(201).json(savedProduct);
    }catch (error) {
        await removeUncommittedCloudinaryImages(uploadedImages);
        console.error('Failed to create product:', error);
        res.status(error.status || 500).json({ message: `Could not save product images or details: ${error.message}` });
    }
};

const updateProduct = async (req, res) => {
    const uploadedImages = [];
    try {
        const { name, description, price, category, stock, rating, numReviews } = req.body;
        const product = await Product.findById(req.params.id);

        if (product) {
            product.name = name ?? product.name;
            product.description = description ?? product.description;
            product.price = price ?? product.price;
            product.category = category ?? product.category;
            product.stock = stock ?? product.stock;
            if (rating !== undefined && rating !== '') {
                product.rating = Number(rating);
            }
            if (numReviews !== undefined && numReviews !== '') {
                product.numReviews = Number(numReviews);
            }

            const directMainImage = verifyDirectUpload(req.body.image, 'kyando/products');
            if (directMainImage) {
                uploadedImages.push(directMainImage);
                product.imageUrl = directMainImage.secure_url;
                product.imagePublicId = directMainImage.public_id;
            }

            const galleryResults = [];
            const galleryUploads = req.body.galleryImages ?? [];
            if (!Array.isArray(galleryUploads)) {
                throw uploadValidationError('Product gallery images must be a list.');
            }
            if (galleryUploads.length > 10) {
                throw uploadValidationError('Upload up to 10 additional product images at a time.');
            }
            for (const image of galleryUploads) {
                const result = verifyDirectUpload(image, 'kyando/products');
                if (!result) {
                    throw uploadValidationError('A product gallery image is invalid.');
                }
                uploadedImages.push(result);
                galleryResults.push(result);
            }
            product.galleryImages.push(...galleryResults.map(result => ({
                url: result.secure_url,
                publicId: result.public_id
            })));

            const updatedProduct = await product.save();
            uploadedImages.length = 0;
            res.json(updatedProduct);
        } else {
            res.status(404).json({ message: 'Product Not Found' });
        }
    } catch (error) {
        await removeUncommittedCloudinaryImages(uploadedImages);
        console.error('Failed to update product:', error);
        res.status(error.status || 500).json({ message: `Could not save product images or details: ${error.message}` });
    }
};

const deleteGalleryImage = async (req, res) => {
    try {
        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: 'Product Not Found' });
        }

        const image = product.galleryImages.id(req.params.imageId);
        if (!image) {
            return res.status(404).json({ message: 'Gallery image not found' });
        }

        await cloudinary.uploader.destroy(image.publicId);
        product.galleryImages.pull({ _id: image._id });
        await product.save();
        res.json({ message: 'Gallery image deleted.', galleryImages: product.galleryImages });
    } catch (error) {
        res.status(500).json({ message: 'Error deleting gallery image.', error: error.message });
    }
};

const deleteProduct = async (req, res) =>{
    try{
        const product = await Product.findById(req.params.id);
        if(product){
            await product.deleteOne();
            res.json({message: 'Product Deleted..'});
        }else {
        res.status(404).json({message: 'Product Not Found'});
       }
    }catch (error) {
        res.status(500).json({ message: 'Server Error',error: error.message });
    }
};

module.exports = {getProductById, getProducts, updateProduct, deleteProduct, deleteGalleryImage, createProduct};