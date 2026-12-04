const express = require('express');
const { protect } = require('../middlewere/auth');
const { admin } = require('../middlewere/admin');
const {
  createUploadSignature,
  getHeroVideo,
  setHeroVideoSlot,
  deleteHeroVideoSlot,
  deleteHeroMobileVideoSlot,
  setHeroMobileVideoSlot,
  setHeroVideo,
  getGalleryVideos,
  setGalleryVideo,
  deleteGalleryVideo,
  getGuideVideo,
  setGuideVideo,
  deleteGuideVideo,
  getHomeBanner,
  setHomeBanner,
  getPngBanner,
  setPngBanner,
  getDiscoverSection,
  setDiscoverSection,
  getTestSection,
  setTestSection,
  getWhyChooseBraSection,
  setWhyChooseBraSection,
  getBlogPostSection,
  setBlogPostSection,
  getSiteContent,
  setSiteContent,
  clearDesignSection,
  getCategoryCards,
  setCategoryCards,
  getMostLovedProducts,
  setMostLovedProduct
} = require('../controllers/storefront');

const router = express.Router();

router.post('/upload-signature', protect, admin, createUploadSignature);
router.get('/hero-video', getHeroVideo);
router.get('/gallery-videos', getGalleryVideos);
router.get('/guide-video', getGuideVideo);
router.get('/home-banner', getHomeBanner);
router.get('/png-banner', getPngBanner);
router.get('/discover', getDiscoverSection);
router.get('/test-section', getTestSection);
router.get('/why-choose-bra', getWhyChooseBraSection);
router.get('/blog-posts', getBlogPostSection);
router.get('/home-category-cards', getCategoryCards);
router.get('/most-loved-products', getMostLovedProducts);
router.get('/site-content', getSiteContent);
router.put('/hero-video', protect, admin, setHeroVideo);
router.put('/hero-videos/:slot', protect, admin, (req, res, next) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a hero video slot from 1 to 4.' });
  }

  next();
}, setHeroVideoSlot);
router.delete('/hero-videos/:slot', protect, admin, (req, res, next) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a hero video slot from 1 to 4.' });
  }

  next();
}, deleteHeroVideoSlot);
router.put('/hero-mobile-videos/:slot', protect, admin, (req, res, next) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a phone hero video slot from 1 to 4.' });
  }

  next();
}, setHeroMobileVideoSlot);
router.delete('/hero-mobile-videos/:slot', protect, admin, (req, res, next) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a phone hero video slot from 1 to 4.' });
  }

  next();
}, deleteHeroMobileVideoSlot);
router.put('/gallery-videos/:slot', protect, admin, (req, res, next) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
    return res.status(400).json({ message: 'Choose a video slot from 1 to 10.' });
  }

  next();
}, setGalleryVideo);
router.delete('/gallery-videos/:slot', protect, admin, deleteGalleryVideo);
router.put('/guide-video', protect, admin, setGuideVideo);
router.delete('/guide-video/:slot', protect, admin, deleteGuideVideo);
router.put('/home-banner', protect, admin, setHomeBanner);
router.put('/png-banner', protect, admin, setPngBanner);
router.put('/discover', protect, admin, setDiscoverSection);
router.put('/test-section', protect, admin, setTestSection);
router.put('/why-choose-bra', protect, admin, setWhyChooseBraSection);
router.put('/blog-posts', protect, admin, setBlogPostSection);
router.put('/home-category-cards', protect, admin, setCategoryCards);
router.put('/most-loved-products/:slot', protect, admin, setMostLovedProduct);
router.put('/site-content', protect, admin, setSiteContent);
router.delete('/design-sections/:section', protect, admin, clearDesignSection);

module.exports = router;
