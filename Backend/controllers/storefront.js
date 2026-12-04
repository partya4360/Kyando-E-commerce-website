const crypto = require('crypto');
const StorefrontSettings = require('../models/storefrontSettings');
const cloudinary = require('../config/cloudinary');
const { getUploadFolder, verifyDirectUpload } = require('../utils/cloudinaryDirectUpload');

const uploadValidationError = (message) => Object.assign(new Error(message), { status: 400 });
const GUIDE_VIDEO_TITLES = {
  1: 'How to find Bra size',
  2: "9 Things You're Doing Wrong With Your Bra",
  3: 'How to Wear a Bra',
  4: '7 Essential Bras Every Woman Needs',
  5: 'Bra Accessories That Actually Work!',
  6: 'How To Pick The Perfect Everyday Bra',
  7: '8 Bra Hacks And Tricks - Styling Tips',
  8: 'Bra Fitting Guide - Easy Steps To Make Sure Your Bra Fits Right',
  9: 'Bra Fitting Guide - Easy Steps To Make Sure Your Bra Fits Right',
  10: 'How To Choose The Perfect Bra For Your Off Shoulder, One Shoulder & Backless Outfits!'
};
const GUIDE_VIDEO_SLOTS = [1, 3, 4, 2, 5, 6, 7, 8, 9, 10];
const getGuideVideoDeliveryUrl = (videoUrl) => {
  const uploadPath = '/video/upload/';
  if (typeof videoUrl !== 'string' || !videoUrl.includes(uploadPath)
    || videoUrl.includes(`${uploadPath}q_auto:eco,f_auto/`)) {
    return videoUrl || '';
  }
  return videoUrl.replace(uploadPath, `${uploadPath}q_auto:eco,f_auto/`);
};

const BLOG_POST_CONTENT = [
  {
    slot: 1,
    title: 'Navratri Outfit Guide: Choosing the Right Bra for Chaniya Choli',
    author: 'Shalibhadra Creations',
    date: 'october 16, 2026',
    text: 'Navratri is the time for colourful chaniya cholis, mirror-work blouses and energetic Garba nights. While choosing your outfit, do not overlook your innerwear. The right bra for a chaniya choli...',
    link: '/shop'
  },
  {
    slot: 2,
    title: 'How to Prevent Visible Bra Lines Under Traditional Clothes',
    author: 'Shalibhadra Creations',
    date: 'october 8, 2026',
    text: 'Traditional outfits such as sarees, lehengas, salwar suits and fitted kurtas can look elegant, but the wrong bra can sometimes create visible lines, bulges or straps. Visible bra lines are...',
    link: '/shop'
  },
  {
    slot: 3,
    title: 'Festive Lingerie Colours: What to Wear Under Red, Pink, Black & Gold Outfits',
    author: 'Shalibhadra Creations',
    date: 'october 5, 2026',
    text: 'Festive outfits often come in rich colours such as red, pink, black and gold. But choosing the right lingerie colour underneath can be just as important as choosing the outfit...',
    link: '/shop'
  }
];

const createUploadSignature = (req, res) => {
  try {
    const folder = typeof req.body.folder === 'string' ? req.body.folder : '';
    const resourceType = getUploadFolder(folder);
    const cloudName = cloudinary.config().cloud_name;
    const apiKey = cloudinary.config().api_key;
    if (!cloudName || !apiKey || !process.env.CLOUDINARY_API_SECRET) {
      return res.status(503).json({ message: 'Cloudinary is not configured.' });
    }
    const timestamp = Math.floor(Date.now() / 1000);
    const publicId = `${folder}/${crypto.randomUUID()}`;
    const signature = cloudinary.utils.api_sign_request(
      { public_id: publicId, timestamp },
      process.env.CLOUDINARY_API_SECRET
    );

    res.json({
      cloudName,
      apiKey,
      publicId,
      resourceType,
      timestamp,
      signature
    });
  } catch (error) {
    console.error('Failed to create Cloudinary upload signature:', error);
    res.status(error.status || 500).json({ message: error.message || 'Could not authorize media upload.' });
  }
};

const getHeroVideo = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('heroVideoUrl heroVideoPublicId heroVideos heroMobileVideos');
    const savedVideos = settings?.heroVideos || [];
    const videos = Array.from({ length: 4 }, (_, index) => {
      const slot = index + 1;
      const savedVideo = savedVideos.find((video) => video.slot === slot);
      return {
        slot,
        videoUrl: savedVideo?.videoUrl || (slot === 1 ? settings?.heroVideoUrl || '' : ''),
        videoPublicId: savedVideo?.videoPublicId || (slot === 1 ? settings?.heroVideoPublicId || '' : '')
      };
    });
    const savedMobileVideos = settings?.heroMobileVideos || [];
    const mobileVideos = Array.from({ length: 4 }, (_, index) => {
      const slot = index + 1;
      const savedVideo = savedMobileVideos.find((video) => video.slot === slot);
      return {
        slot,
        videoUrl: savedVideo?.videoUrl || '',
        videoPublicId: savedVideo?.videoPublicId || ''
      };
    });
    res.json({ videoUrl: videos[0].videoUrl, videos, mobileVideos });
  } catch (error) {
    console.error('Failed to load storefront hero video:', error);
    res.status(500).json({ message: 'Could not load the hero video.' });
  }
};

const setHeroVideoSlot = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a hero video slot from 1 to 4.' });
  }

  let uploadedVideo;
  try {
    uploadedVideo = verifyDirectUpload(req.body.upload, 'kyando/storefront');
    if (!uploadedVideo) {
      return res.status(400).json({ message: 'Upload a video before saving this hero slot.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    const previousVideos = [...(previousSettings?.heroVideos || [])];
    if (!previousVideos.some((video) => video.slot === 1) && previousSettings?.heroVideoUrl) {
      previousVideos.push({
        slot: 1,
        videoUrl: previousSettings.heroVideoUrl,
        videoPublicId: previousSettings.heroVideoPublicId || ''
      });
    }
    const previousVideo = previousVideos.find((video) => video.slot === slot);
    const heroVideos = previousVideos
      .filter((video) => video.slot !== slot)
      .concat({
        slot,
        videoUrl: uploadedVideo.secure_url,
        videoPublicId: uploadedVideo.public_id
      })
      .sort((first, second) => first.slot - second.slot);
    const updates = { heroVideos };
    if (slot === 1) {
      updates.heroVideoUrl = uploadedVideo.secure_url;
      updates.heroVideoPublicId = uploadedVideo.public_id;
    }
    await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    );

    if (previousVideo?.videoPublicId) {
      try {
        await cloudinary.uploader.destroy(previousVideo.videoPublicId, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove previous hero video ${slot}:`, cleanupError);
      }
    }

    res.json({ slot, videoUrl: uploadedVideo.secure_url, videoPublicId: uploadedVideo.public_id });
  } catch (error) {
    if (uploadedVideo?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedVideo.public_id, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted hero video ${slot}:`, cleanupError);
      }
    }
    console.error(`Failed to update hero video ${slot}:`, error);
    res.status(error.status || 500).json({ message: `Could not save hero video ${slot}: ${error.message}` });
  }
};

const deleteHeroVideoSlot = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a hero video slot from 1 to 4.' });
  }

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('heroVideoUrl heroVideoPublicId heroVideos heroMobileVideos');
    const video = settings?.heroVideos?.find((item) => item.slot === slot);
    const legacyVideoUrl = slot === 1 ? settings?.heroVideoUrl : '';
    const publicId = video?.videoPublicId
      || (slot === 1 ? settings?.heroVideoPublicId : '');

    if (!video?.videoUrl && !legacyVideoUrl && !publicId) {
      return res.status(404).json({ message: `Hero video ${slot} was not found.` });
    }

    const publicIdInUse = publicId && [
      ...(settings?.heroVideos || []).filter((item) => item.slot !== slot),
      ...(settings?.heroMobileVideos || []),
      ...(slot !== 1 && settings?.heroVideoPublicId
        ? [{ videoPublicId: settings.heroVideoPublicId }]
        : [])
    ].some((item) => item.videoPublicId === publicId);

    if (publicId && !publicIdInUse) {
      const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'video' });
      if (!['ok', 'not found'].includes(result.result)) {
        console.error(`Cloudinary did not confirm deletion of hero video ${slot}:`, result);
        return res.status(502).json({ message: `Could not delete hero video ${slot} from media storage.` });
      }
    }

    const update = { $pull: { heroVideos: { slot } } };
    if (slot === 1) {
      update.$set = { heroVideoUrl: '', heroVideoPublicId: '' };
    }
    await StorefrontSettings.updateOne({ key: 'default' }, update, { runValidators: true });

    res.json({ slot, message: `Hero video ${slot} deleted successfully.` });
  } catch (error) {
    console.error(`Failed to delete hero video ${slot}:`, error);
    res.status(500).json({ message: `Could not delete hero video ${slot}: ${error.message}` });
  }
};

const deleteHeroMobileVideoSlot = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a phone hero video slot from 1 to 4.' });
  }

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('heroVideoPublicId heroVideos heroMobileVideos');
    const video = settings?.heroMobileVideos?.find((item) => item.slot === slot);
    if (!video?.videoUrl) {
      return res.status(404).json({ message: `Phone hero video ${slot} was not found.` });
    }

    const publicIdInUse = video.videoPublicId && [
      ...(settings?.heroVideos || []),
      ...(settings?.heroMobileVideos || []).filter((item) => item.slot !== slot),
      ...(settings?.heroVideoPublicId ? [{ videoPublicId: settings.heroVideoPublicId }] : [])
    ].some((item) => item.videoPublicId === video.videoPublicId);

    if (video.videoPublicId && !publicIdInUse) {
      const result = await cloudinary.uploader.destroy(video.videoPublicId, { resource_type: 'video' });
      if (!['ok', 'not found'].includes(result.result)) {
        console.error(`Cloudinary did not confirm deletion of phone hero video ${slot}:`, result);
        return res.status(502).json({ message: `Could not delete phone hero video ${slot} from media storage.` });
      }
    }

    await StorefrontSettings.updateOne(
      { key: 'default' },
      { $pull: { heroMobileVideos: { slot } } },
      { runValidators: true }
    );
    res.json({ slot, message: `Phone hero video ${slot} deleted successfully.` });
  } catch (error) {
    console.error(`Failed to delete phone hero video ${slot}:`, error);
    res.status(500).json({ message: `Could not delete phone hero video ${slot}: ${error.message}` });
  }
};

const setHeroMobileVideoSlot = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 4) {
    return res.status(400).json({ message: 'Choose a phone hero video slot from 1 to 4.' });
  }

  let uploadedVideo;
  try {
    uploadedVideo = verifyDirectUpload(req.body.upload, 'kyando/storefront');
    if (!uploadedVideo) {
      return res.status(400).json({ message: 'Upload a video before saving this phone hero slot.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    const previousVideos = [...(previousSettings?.heroMobileVideos || [])];
    const previousVideo = previousVideos.find((video) => video.slot === slot);
    const heroMobileVideos = previousVideos
      .filter((video) => video.slot !== slot)
      .concat({
        slot,
        videoUrl: uploadedVideo.secure_url,
        videoPublicId: uploadedVideo.public_id
      })
      .sort((first, second) => first.slot - second.slot);

    await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { heroMobileVideos } },
      { new: true, upsert: true, runValidators: true }
    );

    if (previousVideo?.videoPublicId) {
      try {
        await cloudinary.uploader.destroy(previousVideo.videoPublicId, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove previous phone hero video ${slot}:`, cleanupError);
      }
    }

    res.json({ slot, videoUrl: uploadedVideo.secure_url, videoPublicId: uploadedVideo.public_id });
  } catch (error) {
    if (uploadedVideo?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedVideo.public_id, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted phone hero video ${slot}:`, cleanupError);
      }
    }
    console.error(`Failed to update phone hero video ${slot}:`, error);
    res.status(error.status || 500).json({ message: `Could not save phone hero video ${slot}: ${error.message}` });
  }
};

const getGalleryVideos = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('galleryVideos');
    const savedVideos = settings?.galleryVideos || [];
    res.json({
      videos: Array.from({ length: 10 }, (_, index) => {
        const slot = index + 1;
        const video = savedVideos.find((item) => item.slot === slot);
        return {
          slot,
          videoUrl: video?.videoUrl || ''
        };
      })
    });
  } catch (error) {
    console.error('Failed to load storefront gallery videos:', error);
    res.status(500).json({ message: 'Could not load the storefront videos.' });
  }
};

const setGalleryVideo = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
    return res.status(400).json({ message: 'Choose a video slot from 1 to 10.' });
  }
  let uploadedVideo;
  try {
    uploadedVideo = verifyDirectUpload(req.body.upload, 'kyando/storefront/gallery');
    if (!uploadedVideo) {
      return res.status(400).json({ message: 'Upload a video before saving this gallery slot.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    const previousVideo = previousSettings?.galleryVideos?.find((video) => video.slot === slot);
    const galleryVideos = (previousSettings?.galleryVideos || [])
      .filter((video) => video.slot !== slot)
      .concat({
        slot,
        videoUrl: uploadedVideo.secure_url,
        videoPublicId: uploadedVideo.public_id
      })
      .sort((first, second) => first.slot - second.slot);
    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { galleryVideos } },
      { new: true, upsert: true, runValidators: true }
    );
    const savedVideo = settings.galleryVideos.find((video) => video.slot === slot);

    if (previousVideo?.videoPublicId) {
      try {
        await cloudinary.uploader.destroy(previousVideo.videoPublicId, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove previous gallery video ${slot}:`, cleanupError);
      }
    }

    res.json({
      slot: savedVideo.slot,
      videoUrl: savedVideo.videoUrl
    });
  } catch (error) {
    if (uploadedVideo?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedVideo.public_id, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted gallery video ${slot}:`, cleanupError);
      }
    }
    console.error(`Failed to update storefront gallery video ${slot}:`, error);
    res.status(error.status || 500).json({ message: `Could not save video ${slot}: ${error.message}` });
  }
};

const deleteGalleryVideo = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!Number.isInteger(slot) || slot < 1 || slot > 10) {
    return res.status(400).json({ message: 'Choose a video slot from 1 to 10.' });
  }

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('galleryVideos');
    const video = settings?.galleryVideos?.find((item) => item.slot === slot);
    if (!video) {
      return res.status(404).json({ message: `Video ${slot} was not found.` });
    }

    if (video.videoPublicId) {
      const result = await cloudinary.uploader.destroy(video.videoPublicId, { resource_type: 'video' });
      if (!['ok', 'not found'].includes(result.result)) {
        console.error(`Cloudinary did not confirm deletion of gallery video ${slot}:`, result);
        return res.status(502).json({ message: `Could not delete video ${slot} from media storage.` });
      }
    }

    await StorefrontSettings.updateOne(
      { key: 'default' },
      { $pull: { galleryVideos: { slot } } },
      { runValidators: true }
    );
    res.json({ slot, message: `Video ${slot} deleted successfully.` });
  } catch (error) {
    console.error(`Failed to delete storefront gallery video ${slot}:`, error);
    res.status(500).json({ message: `Could not delete video ${slot}: ${error.message}` });
  }
};

const getGuideVideo = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('guideVideos guideVideoUrl guideVideoPublicId');
    const videos = GUIDE_VIDEO_SLOTS.map((slot) => {
      const savedVideo = settings?.guideVideos?.find((video) => video.slot === slot);
      const videoUrl = savedVideo?.videoUrl || (slot === 1 ? settings?.guideVideoUrl || '' : '');
      return {
        slot,
        title: GUIDE_VIDEO_TITLES[slot],
        videoUrl: getGuideVideoDeliveryUrl(videoUrl),
        videoPublicId: savedVideo?.videoPublicId || (slot === 1 ? settings?.guideVideoPublicId || '' : '')
      };
    });
    res.json({
      videoUrl: videos[0].videoUrl,
      videoPublicId: videos[0].videoPublicId,
      videos
    });
  } catch (error) {
    console.error('Failed to load the guide video:', error);
    res.status(500).json({ message: 'Could not load the guide video.' });
  }
};

const setGuideVideo = async (req, res) => {
  const slot = Number(req.body.slot || 1);
  if (!GUIDE_VIDEO_SLOTS.includes(slot)) {
    return res.status(400).json({ message: 'Choose an available Guide video option.' });
  }

  let uploadedVideo;
  try {
    uploadedVideo = verifyDirectUpload(req.body.upload, 'kyando/guide');
    if (!uploadedVideo) {
      return res.status(400).json({ message: 'Upload a video before saving the Guide section.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    const previousVideo = previousSettings?.guideVideos?.find((video) => video.slot === slot);
    const previousVideoPublicId = previousVideo?.videoPublicId
      || (slot === 1 ? previousSettings?.guideVideoPublicId : '');
    const guideVideos = (previousSettings?.guideVideos || [])
      .filter((video) => video.slot !== slot)
      .concat({
        slot,
        videoUrl: uploadedVideo.secure_url,
        videoPublicId: uploadedVideo.public_id
      })
      .sort((first, second) => first.slot - second.slot);
    const updates = { guideVideos };
    if (slot === 1) {
      updates.guideVideoUrl = uploadedVideo.secure_url;
      updates.guideVideoPublicId = uploadedVideo.public_id;
    }
    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: updates },
      { new: true, upsert: true, runValidators: true }
    );

    if (previousVideoPublicId && previousVideoPublicId !== uploadedVideo.public_id) {
      try {
        await cloudinary.uploader.destroy(previousVideoPublicId, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error(`Failed to remove the previous Guide video option ${slot}:`, cleanupError);
      }
    }

    const savedVideo = settings.guideVideos.find((video) => video.slot === slot);
    res.json({
      slot,
      title: GUIDE_VIDEO_TITLES[slot],
      videoUrl: getGuideVideoDeliveryUrl(savedVideo.videoUrl),
      videoPublicId: savedVideo.videoPublicId
    });
  } catch (error) {
    if (uploadedVideo?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedVideo.public_id, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error('Failed to remove an uncommitted Guide video:', cleanupError);
      }
    }
    console.error('Failed to update Guide video:', error);
    res.status(error.status || 500).json({ message: `Could not save the Guide video: ${error.message}` });
  }
};

const deleteGuideVideo = async (req, res) => {
  const slot = Number(req.params.slot);
  if (!GUIDE_VIDEO_SLOTS.includes(slot)) {
    return res.status(400).json({ message: 'Choose an available Guide video option.' });
  }
  const title = GUIDE_VIDEO_TITLES[slot] || 'Guide video';

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('guideVideos guideVideoUrl guideVideoPublicId');
    const video = settings?.guideVideos?.find((item) => item.slot === slot);
    const videoUrl = video?.videoUrl || (slot === 1 ? settings?.guideVideoUrl || '' : '');
    const videoPublicId = video?.videoPublicId || (slot === 1 ? settings?.guideVideoPublicId || '' : '');
    if (!videoUrl && !videoPublicId) {
      return res.status(404).json({ message: `${title} was not found.` });
    }

    if (videoPublicId) {
      const result = await cloudinary.uploader.destroy(videoPublicId, { resource_type: 'video' });
      if (!['ok', 'not found'].includes(result.result)) {
        console.error(`Cloudinary did not confirm deletion of Guide video option ${slot}:`, result);
        return res.status(502).json({ message: `Could not delete ${title} from media storage.` });
      }
    }

    const update = { $pull: { guideVideos: { slot } } };
    if (slot === 1) {
      update.$set = { guideVideoUrl: '', guideVideoPublicId: '' };
    }
    await StorefrontSettings.updateOne({ key: 'default' }, update, { runValidators: true });
    res.json({ slot, message: `${title} deleted successfully.` });
  } catch (error) {
    console.error(`Failed to delete Guide video option ${slot}:`, error);
    res.status(500).json({ message: `Could not delete ${title}: ${error.message}` });
  }
};

const getHomeBanner = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('homeBannerImageUrl homeBannerImagePublicId homeBannerImages homeBannerMobileImages homeBannerTitle homeBannerText');
    const images = settings?.homeBannerImages?.length
      ? settings.homeBannerImages.map((image) => ({
        imageUrl: image.imageUrl || '',
        imagePublicId: image.imagePublicId || ''
      }))
      : settings?.homeBannerImageUrl
        ? [{ imageUrl: settings.homeBannerImageUrl, imagePublicId: settings.homeBannerImagePublicId || '' }]
        : [];
    res.json({
      images,
      mobileImages: (settings?.homeBannerMobileImages || []).map((image) => ({
        imageUrl: image.imageUrl || '',
        imagePublicId: image.imagePublicId || ''
      })),
      imageUrl: images[0]?.imageUrl || '',
      title: settings?.homeBannerTitle || '',
      text: settings?.homeBannerText || ''
    });
  } catch (error) {
    console.error('Failed to load home banner:', error);
    res.status(500).json({ message: 'Could not load the home banner.' });
  }
};

const getDiscoverSection = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('discoverTitle discoverText discoverButtonText discoverLink discoverImages');
    res.json({
      title: settings?.discoverTitle || '',
      text: settings?.discoverText || '',
      buttonText: settings?.discoverButtonText || 'Discover Now',
      link: settings?.discoverLink || '/shop',
      images: [0, 1].map((index) => ({
        imageUrl: settings?.discoverImages?.[index]?.imageUrl || '',
        imagePublicId: settings?.discoverImages?.[index]?.imagePublicId || ''
      }))
    });
  } catch (error) {
    console.error('Failed to load Discover section:', error);
    res.status(500).json({ message: 'Could not load the Discover section.' });
  }
};

const setDiscoverSection = async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  const buttonText = typeof req.body.buttonText === 'string' ? req.body.buttonText.trim() : '';
  const link = typeof req.body.link === 'string' ? req.body.link.trim() : '';
  const uploads = [];
  let previousImages = [];

  try {
    if (!title || title.length > 120 || !text || text.length > 500) {
      return res.status(400).json({
        message: 'Enter a Discover heading (up to 120 characters) and description (up to 500 characters).'
      });
    }
    if (!buttonText || buttonText.length > 40) {
      return res.status(400).json({ message: 'Enter a Discover button label (up to 40 characters).' });
    }
    if (!link.startsWith('/') || link.startsWith('//')) {
      return res.status(400).json({ message: 'Enter a valid website path for the Discover button.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    previousImages = [0, 1].map((index) => ({
      imageUrl: previousSettings?.discoverImages?.[index]?.imageUrl || '',
      imagePublicId: previousSettings?.discoverImages?.[index]?.imagePublicId || ''
    }));

    for (let index = 0; index < 2; index += 1) {
      if (!req.body.uploads?.[`image${index + 1}`] && !previousImages[index].imageUrl) {
        return res.status(400).json({ message: `Choose image ${index + 1} for the Discover section.` });
      }
    }

    const images = [];
    for (let index = 0; index < 2; index += 1) {
      const upload = req.body.uploads?.[`image${index + 1}`];
      if (upload) {
        const uploaded = verifyDirectUpload(upload, 'kyando/discover');
        if (!uploaded) {
          throw uploadValidationError(`Upload Discover image ${index + 1} before saving.`);
        }
        uploads.push({ index, ...uploaded });
        images.push({ imageUrl: uploaded.secure_url, imagePublicId: uploaded.public_id });
      } else {
        images.push(previousImages[index]);
      }
    }

    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          discoverTitle: title,
          discoverText: text,
          discoverButtonText: buttonText,
          discoverLink: link,
          discoverImages: images
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousImage = previousImages[upload.index];
      if (previousImage.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previousImage.imagePublicId);
        } catch (cleanupError) {
          console.error(`Failed to remove previous Discover image ${upload.index + 1}:`, cleanupError);
        }
      }
    }

    res.json({
      title: settings.discoverTitle,
      text: settings.discoverText,
      buttonText: settings.discoverButtonText,
      link: settings.discoverLink,
      images: settings.discoverImages.map((image) => ({
        imageUrl: image.imageUrl,
        imagePublicId: image.imagePublicId
      }))
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id);
      } catch (cleanupError) {
        console.error(`Failed to remove an uncommitted Discover image ${upload.index + 1}:`, cleanupError);
      }
    }));
    console.error('Failed to update Discover section:', error);
    res.status(error.status || 500).json({ message: `Could not save the Discover section: ${error.message}` });
  }
};

const getCategoryCards = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('categoryCards');
    const cards = settings?.categoryCards || [];
    res.json({
      cards: ['bra', 'panties'].map((key) => {
        const card = cards.find((item) => item.key === key);
        return {
          key,
          title: card?.title || '',
          text: card?.text || '',
          imageUrl: card?.imageUrl || ''
        };
      })
    });
  } catch (error) {
    console.error('Failed to load home category cards:', error);
    res.status(500).json({ message: 'Could not load home category cards.' });
  }
};

const getTestSection = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('testSectionCards');
    const cards = settings?.testSectionCards || [];
    res.json({
      cards: [1, 2, 3].map((slot) => {
        const card = cards.find((item) => item.slot === slot);
        return {
          slot,
          title: card?.title || '',
          text: card?.text || '',
          imageUrl: card?.imageUrl || ''
        };
      })
    });
  } catch (error) {
    console.error('Failed to load Test Section:', error);
    res.status(500).json({ message: 'Could not load Test Section.' });
  }
};

const setTestSection = async (req, res) => {
  const uploads = [];

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' });
    const currentCards = settings?.testSectionCards || [];
    const cards = [];

    for (const slot of [1, 2, 3]) {
      const title = typeof req.body[`title${slot}`] === 'string' ? req.body[`title${slot}`].trim() : '';
      const text = typeof req.body[`text${slot}`] === 'string' ? req.body[`text${slot}`].trim() : '';
      const currentCard = currentCards.find((card) => card.slot === slot);
      const upload = req.body.uploads?.[`image${slot}`];

      if (!title || title.length > 120 || !text || text.length > 500) {
        return res.status(400).json({
          message: `Enter a heading (up to 120 characters) and description (up to 500 characters) for Test Section card ${slot}.`
        });
      }
      if (!upload && !currentCard?.imageUrl) {
        return res.status(400).json({ message: `Choose an image for Test Section card ${slot}.` });
      }

      cards.push({
        slot,
        title,
        text,
        imageUrl: currentCard?.imageUrl || '',
        imagePublicId: currentCard?.imagePublicId || ''
      });
    }

    for (const slot of [1, 2, 3]) {
      const upload = req.body.uploads?.[`image${slot}`];
      if (!upload) continue;

      const uploaded = verifyDirectUpload(upload, 'kyando/test-section');
      if (!uploaded) {
        throw uploadValidationError(`Upload Test Section image ${slot} before saving.`);
      }
      uploads.push({ slot, ...uploaded });
      cards[slot - 1].imageUrl = uploaded.secure_url;
      cards[slot - 1].imagePublicId = uploaded.public_id;
    }

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { testSectionCards: cards } },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousCard = currentCards.find((card) => card.slot === upload.slot);
      if (previousCard?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previousCard.imagePublicId);
        } catch (cleanupError) {
          console.error(`Failed to remove previous Test Section image ${upload.slot}:`, cleanupError);
        }
      }
    }

    res.json({
      cards: savedSettings.testSectionCards.map((card) => ({
        slot: card.slot,
        title: card.title,
        text: card.text,
        imageUrl: card.imageUrl
      }))
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id);
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted Test Section image ${upload.slot}:`, cleanupError);
      }
    }));
    console.error('Failed to update Test Section:', error);
    res.status(error.status || 500).json({ message: `Could not save Test Section: ${error.message}` });
  }
};

const getWhyChooseBraSection = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('whyChooseBraImageUrl');
    res.json({ imageUrl: settings?.whyChooseBraImageUrl || '' });
  } catch (error) {
    console.error('Failed to load Why Choose Kyando Bra section:', error);
    res.status(500).json({ message: 'Could not load Why Choose Kyando Bra section.' });
  }
};

const setWhyChooseBraSection = async (req, res) => {
  let uploadedImage;

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('whyChooseBraImageUrl whyChooseBraImagePublicId');
    if (!req.body.upload && !settings?.whyChooseBraImageUrl) {
      return res.status(400).json({ message: 'Choose an image for the Why Choose Kyando Bra section.' });
    }

    if (req.body.upload) {
      uploadedImage = verifyDirectUpload(req.body.upload, 'kyando/why-choose-bra');
      if (!uploadedImage) {
        throw uploadValidationError('Upload the Why Choose section image before saving.');
      }
    }

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          whyChooseBraImageUrl: uploadedImage?.secure_url || settings.whyChooseBraImageUrl,
          whyChooseBraImagePublicId: uploadedImage?.public_id || settings.whyChooseBraImagePublicId || ''
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    if (uploadedImage && settings?.whyChooseBraImagePublicId) {
      try {
        await cloudinary.uploader.destroy(settings.whyChooseBraImagePublicId);
      } catch (cleanupError) {
        console.error('Failed to remove previous Why Choose Kyando Bra image:', cleanupError);
      }
    }

    res.json({ imageUrl: savedSettings.whyChooseBraImageUrl });
  } catch (error) {
    if (uploadedImage?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        console.error('Failed to remove uncommitted Why Choose Kyando Bra image:', cleanupError);
      }
    }
    console.error('Failed to update Why Choose Kyando Bra section:', error);
    res.status(error.status || 500).json({ message: `Could not save Why Choose Kyando Bra section: ${error.message}` });
  }
};

const getBlogPostSection = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('blogPostCards');
    const cards = settings?.blogPostCards || [];
    res.json({
      cards: BLOG_POST_CONTENT.map((defaults) => {
        const card = cards.find((item) => item.slot === defaults.slot);
        return {
          slot: defaults.slot,
          title: card?.title || defaults.title,
          author: card?.author || defaults.author,
          date: card?.date || defaults.date,
          text: card?.text || defaults.text,
          content: card?.content || defaults.text,
          link: `/blog/${defaults.slot}`,
          imageUrl: card?.imageUrl || '',
          videoUrl: card?.videoUrl || ''
        };
      })
    });
  } catch (error) {
    console.error('Failed to load Blog Post section:', error);
    res.status(500).json({ message: 'Could not load Blog Post section.' });
  }
};

const setBlogPostSection = async (req, res) => {
  const uploads = [];

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' });
    const currentCards = settings?.blogPostCards || [];
    const submittedCards = req.body.cards;
    if (!Array.isArray(submittedCards) || submittedCards.length !== BLOG_POST_CONTENT.length) {
      return res.status(400).json({ message: 'Submit all three Blog Post entries.' });
    }

    const cards = [];

    for (const defaults of BLOG_POST_CONTENT) {
      const { slot } = defaults;
      const submittedCard = submittedCards.find((item) => item && Number(item.slot) === slot);
      const currentCard = currentCards.find((card) => card.slot === slot);
      const title = typeof submittedCard?.title === 'string' ? submittedCard.title.trim() : '';
      const author = typeof submittedCard?.author === 'string' ? submittedCard.author.trim() : '';
      const date = typeof submittedCard?.date === 'string' ? submittedCard.date.trim() : '';
      const text = typeof submittedCard?.text === 'string' ? submittedCard.text.trim() : '';
      const content = typeof submittedCard?.content === 'string' ? submittedCard.content.trim() : '';
      const imageUpload = req.body.uploads?.[`image${slot}`];
      const videoUpload = req.body.uploads?.[`video${slot}`];

      if (!title || title.length > 140 || author.length > 100 || date.length > 60
        || !text || text.length > 500 || !content || content.length > 10000) {
        return res.status(400).json({
          message: `Enter a title, short description (up to 500 characters), and article content (up to 10000 characters) for Blog Post ${slot}.`
        });
      }
      if (!imageUpload && !currentCard?.imageUrl) {
        return res.status(400).json({ message: `Choose an image for Blog Post ${slot}.` });
      }
      if (!videoUpload && !currentCard?.videoUrl) {
        return res.status(400).json({ message: `Choose a video for Blog Post ${slot}.` });
      }

      cards.push({
        slot,
        title,
        author,
        date,
        text,
        content,
        link: `/blog/${slot}`,
        imageUrl: currentCard?.imageUrl || '',
        imagePublicId: currentCard?.imagePublicId || '',
        videoUrl: currentCard?.videoUrl || '',
        videoPublicId: currentCard?.videoPublicId || ''
      });
    }

    for (const slot of [1, 2, 3]) {
      for (const media of [
        { key: `image${slot}`, folder: 'kyando/blog-posts', fields: ['imageUrl', 'imagePublicId'] },
        { key: `video${slot}`, folder: 'kyando/blog-post-videos', fields: ['videoUrl', 'videoPublicId'] }
      ]) {
        const upload = req.body.uploads?.[media.key];
        if (!upload) continue;

        const uploaded = verifyDirectUpload(upload, media.folder);
        if (!uploaded) {
          throw uploadValidationError(`Upload Blog Post media ${slot} before saving.`);
        }
        uploads.push({ slot, fields: media.fields, ...uploaded });
        cards[slot - 1][media.fields[0]] = uploaded.secure_url;
        cards[slot - 1][media.fields[1]] = uploaded.public_id;
      }
    }

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { blogPostCards: cards } },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousCard = currentCards.find((card) => card.slot === upload.slot);
      const previousPublicId = previousCard?.[upload.fields[1]];
      if (previousPublicId) {
        try {
          await cloudinary.uploader.destroy(previousPublicId, { resource_type: upload.resource_type });
        } catch (cleanupError) {
          console.error(`Failed to remove previous Blog Post media ${upload.slot}:`, cleanupError);
        }
      }
    }

    res.json({
      cards: savedSettings.blogPostCards.map((card) => ({
        slot: card.slot,
        title: card.title,
        author: card.author,
        date: card.date,
        text: card.text,
        content: card.content,
        link: card.link,
        imageUrl: card.imageUrl,
        videoUrl: card.videoUrl
      }))
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id, { resource_type: upload.resource_type });
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted Blog Post media ${upload.slot}:`, cleanupError);
      }
    }));
    console.error('Failed to update Blog Post section:', error);
    res.status(error.status || 500).json({ message: `Could not save Blog Post section: ${error.message}` });
  }
};

const getMostLovedProducts = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' }).select('mostLovedProducts');
    const products = settings?.mostLovedProducts || [];
    res.json({
      products: [1, 2, 3].map((slot) => {
        const product = products.find((item) => item.slot === slot);
        return {
          slot,
          name: product?.name || '',
          description: product?.description || '',
          price: product?.price ?? '',
          rating: product?.rating ?? 0,
          numReviews: product?.numReviews ?? 0,
          imageUrl: product?.imageUrl || ''
        };
      })
    });
  } catch (error) {
    console.error('Failed to load Most loved products:', error);
    res.status(500).json({ message: 'Could not load Most loved products.' });
  }
};

const setMostLovedProduct = async (req, res) => {
  const slot = Number(req.params.slot);
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
  const price = Number(req.body.price);
  const rating = req.body.rating === '' || req.body.rating === undefined ? 0 : Number(req.body.rating);
  const numReviews = req.body.numReviews === '' || req.body.numReviews === undefined
    ? 0
    : Number(req.body.numReviews);
  let uploadedImage;

  try {
    if (![1, 2, 3].includes(slot)) {
      return res.status(400).json({ message: 'Choose one of the three Most loved product slots.' });
    }
    if (!name || name.length > 120 || description.length > 500) {
      return res.status(400).json({ message: 'Enter a product name (up to 120 characters) and description (up to 500 characters).' });
    }
    if (!Number.isFinite(price) || price < 0 || !Number.isFinite(rating) || rating < 0 || rating > 5
      || !Number.isInteger(numReviews) || numReviews < 0) {
      return res.status(400).json({ message: 'Enter a valid price, a rating from 0 to 5, and a non-negative review count.' });
    }

    const settings = await StorefrontSettings.findOne({ key: 'default' });
    const currentProduct = settings?.mostLovedProducts.find((product) => product.slot === slot);
    if (!req.body.upload && !currentProduct?.imageUrl) {
      return res.status(400).json({ message: 'Choose an image for this Most loved product.' });
    }

    if (req.body.upload) {
      uploadedImage = verifyDirectUpload(req.body.upload, 'kyando/most-loved-products');
      if (!uploadedImage) {
        throw uploadValidationError('Upload the product image before saving.');
      }
    }

    const nextProducts = [1, 2, 3].map((productSlot) => {
      const existingProduct = settings?.mostLovedProducts.find((product) => product.slot === productSlot);
      if (productSlot !== slot) {
        return existingProduct?.toObject ? existingProduct.toObject() : existingProduct || { slot: productSlot };
      }
      return {
        slot,
        name,
        description,
        price,
        rating,
        numReviews,
        imageUrl: uploadedImage?.secure_url || currentProduct?.imageUrl || '',
        imagePublicId: uploadedImage?.public_id || currentProduct?.imagePublicId || ''
      };
    });

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { mostLovedProducts: nextProducts } },
      { new: true, upsert: true, runValidators: true }
    );
    const savedProduct = savedSettings.mostLovedProducts.find((product) => product.slot === slot);

    if (uploadedImage && currentProduct?.imagePublicId) {
      try {
        await cloudinary.uploader.destroy(currentProduct.imagePublicId);
      } catch (cleanupError) {
        console.error(`Failed to remove the previous Most loved product ${slot} image:`, cleanupError);
      }
    }

    res.json({
      product: {
        slot: savedProduct.slot,
        name: savedProduct.name,
        description: savedProduct.description,
        price: savedProduct.price,
        rating: savedProduct.rating,
        numReviews: savedProduct.numReviews,
        imageUrl: savedProduct.imageUrl
      }
    });
  } catch (error) {
    if (uploadedImage?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        console.error(`Failed to remove an uncommitted Most loved product ${slot} image:`, cleanupError);
      }
    }
    console.error(`Failed to update Most loved product ${slot}:`, error);
    res.status(error.status || 500).json({ message: `Could not save Most loved product ${slot}: ${error.message}` });
  }
};

const getSiteContent = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('aboutTitle aboutText aboutImageUrl contactEmail footerTagline');
    res.json({
      aboutTitle: settings?.aboutTitle || '',
      aboutText: settings?.aboutText || '',
      aboutImageUrl: settings?.aboutImageUrl || '',
      contactEmail: settings?.contactEmail || '',
      footerTagline: settings?.footerTagline || ''
    });
  } catch (error) {
    console.error('Failed to load site content:', error);
    res.status(500).json({ message: 'Could not load site content.' });
  }
};

const setSiteContent = async (req, res) => {
  const aboutTitle = typeof req.body.aboutTitle === 'string' ? req.body.aboutTitle.trim() : '';
  const aboutText = typeof req.body.aboutText === 'string' ? req.body.aboutText.trim() : '';
  const contactEmail = typeof req.body.contactEmail === 'string' ? req.body.contactEmail.trim() : '';
  const footerTagline = typeof req.body.footerTagline === 'string' ? req.body.footerTagline.trim() : '';
  let uploadedImage;

  try {
    if (!aboutTitle || !aboutText || !contactEmail || !footerTagline) {
      return res.status(400).json({ message: 'Fill in the about page, contact email, and footer tagline.' });
    }
    if (aboutTitle.length > 120 || aboutText.length > 1200 || footerTagline.length > 180) {
      return res.status(400).json({ message: 'Some content is too long. Check the title, about text, and footer tagline limits.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      return res.status(400).json({ message: 'Enter a valid contact email address.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    if (req.body.upload) {
      uploadedImage = verifyDirectUpload(req.body.upload, 'kyando/about');
      if (!uploadedImage) {
        throw uploadValidationError('Upload the About page image before saving.');
      }
    } else if (!previousSettings?.aboutImageUrl) {
      return res.status(400).json({ message: 'Choose an About page photo.' });
    }

    const update = {
      aboutTitle,
      aboutText,
      contactEmail,
      footerTagline
    };
    if (uploadedImage) {
      update.aboutImageUrl = uploadedImage.secure_url;
      update.aboutImagePublicId = uploadedImage.public_id;
    }

    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: update },
      { new: true, upsert: true, runValidators: true }
    );

    if (uploadedImage && previousSettings?.aboutImagePublicId) {
      try {
        await cloudinary.uploader.destroy(previousSettings.aboutImagePublicId);
      } catch (cleanupError) {
        console.error('Failed to remove the previous About page image:', cleanupError);
      }
    }
    res.json({
      aboutTitle: settings.aboutTitle,
      aboutText: settings.aboutText,
      aboutImageUrl: settings.aboutImageUrl,
      contactEmail: settings.contactEmail,
      footerTagline: settings.footerTagline
    });
  } catch (error) {
    if (uploadedImage?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedImage.public_id);
      } catch (cleanupError) {
        console.error('Failed to remove an uncommitted About page image:', cleanupError);
      }
    }
    console.error('Failed to update site content:', error);
    res.status(error.status || 500).json({ message: `Could not save site content: ${error.message}` });
  }
};

const designSectionClearConfig = {
  'most-loved-products': {
    fields: { mostLovedProducts: [] },
    media: [{ array: 'mostLovedProducts', id: 'imagePublicId', resourceType: 'image' }]
  },
  'hero-videos': {
    fields: { heroVideos: [], heroMobileVideos: [], heroVideoUrl: '', heroVideoPublicId: '' },
    media: [
      { array: 'heroVideos', id: 'videoPublicId', resourceType: 'video' },
      { array: 'heroMobileVideos', id: 'videoPublicId', resourceType: 'video' },
      { field: 'heroVideoPublicId', resourceType: 'video' }
    ]
  },
  'hero-mobile-videos': {
    fields: { heroMobileVideos: [] },
    media: [{ array: 'heroMobileVideos', id: 'videoPublicId', resourceType: 'video' }]
  },
  'gallery-videos': {
    fields: { galleryVideos: [] },
    media: [{ array: 'galleryVideos', id: 'videoPublicId', resourceType: 'video' }]
  },
  'guide-video': {
    fields: { guideVideos: [], guideVideoUrl: '', guideVideoPublicId: '' },
    media: [
      { array: 'guideVideos', id: 'videoPublicId', resourceType: 'video' },
      { field: 'guideVideoPublicId', resourceType: 'video' }
    ]
  },
  'home-banner': {
    fields: {
      homeBannerImages: [],
      homeBannerMobileImages: [],
      homeBannerImageUrl: '',
      homeBannerImagePublicId: '',
      homeBannerTitle: '',
      homeBannerText: ''
    },
    media: [
      { array: 'homeBannerImages', id: 'imagePublicId', resourceType: 'image' },
      { array: 'homeBannerMobileImages', id: 'imagePublicId', resourceType: 'image' },
      { field: 'homeBannerImagePublicId', resourceType: 'image' }
    ]
  },
  'home-banner-mobile-images': {
    fields: { homeBannerMobileImages: [] },
    media: [{ array: 'homeBannerMobileImages', id: 'imagePublicId', resourceType: 'image' }]
  },
  'png-banner': {
    fields: {
      pngBannerImageUrl: '',
      pngBannerImagePublicId: '',
      pngBannerTitle: '',
      pngBannerText: '',
      pngBannerButtonText: 'Explore',
      pngBannerButtonLink: '/shop'
    },
    media: [{ field: 'pngBannerImagePublicId', resourceType: 'image' }]
  },
  'category-cards': {
    fields: { categoryCards: [] },
    media: [{ array: 'categoryCards', id: 'imagePublicId', resourceType: 'image' }]
  },
  discover: {
    fields: {
      discoverTitle: '',
      discoverText: '',
      discoverButtonText: 'Discover Now',
      discoverLink: '/shop',
      discoverImages: []
    },
    media: [{ array: 'discoverImages', id: 'imagePublicId', resourceType: 'image' }]
  },
  'test-section': {
    fields: { testSectionCards: [] },
    media: [{ array: 'testSectionCards', id: 'imagePublicId', resourceType: 'image' }]
  },
  'why-choose-bra': {
    fields: { whyChooseBraImageUrl: '', whyChooseBraImagePublicId: '' },
    media: [{ field: 'whyChooseBraImagePublicId', resourceType: 'image' }]
  },
  'blog-posts': {
    fields: { blogPostCards: [] },
    media: [
      { array: 'blogPostCards', id: 'imagePublicId', resourceType: 'image' },
      { array: 'blogPostCards', id: 'videoPublicId', resourceType: 'video' }
    ]
  },
  'about-footer': {
    fields: {
      aboutTitle: '',
      aboutText: '',
      aboutImageUrl: '',
      aboutImagePublicId: '',
      contactEmail: '',
      footerTagline: ''
    },
    media: [{ field: 'aboutImagePublicId', resourceType: 'image' }]
  }
};

const clearDesignSection = async (req, res) => {
  const section = designSectionClearConfig[req.params.section];
  if (!section) {
    return res.status(400).json({ message: 'Choose a valid website design section to clear.' });
  }

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' });
    const media = new Map();
    for (const descriptor of section.media) {
      if (descriptor.field && settings?.[descriptor.field]) {
        media.set(`${descriptor.resourceType}:${settings[descriptor.field]}`, {
          publicId: settings[descriptor.field],
          resourceType: descriptor.resourceType
        });
      }
      if (descriptor.array) {
        for (const item of settings?.[descriptor.array] || []) {
          const publicId = item[descriptor.id];
          if (publicId) {
            media.set(`${descriptor.resourceType}:${publicId}`, {
              publicId,
              resourceType: descriptor.resourceType
            });
          }
        }
      }
    }

    for (const asset of media.values()) {
      const result = await cloudinary.uploader.destroy(asset.publicId, {
        resource_type: asset.resourceType
      });
      if (!['ok', 'not found'].includes(result.result)) {
        console.error(`Cloudinary did not confirm deletion of ${asset.resourceType} ${asset.publicId}:`, result);
        return res.status(502).json({ message: 'Could not remove all uploaded media for this section. The section was not cleared.' });
      }
    }

    await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: section.fields },
      { upsert: true, runValidators: true }
    );
    res.json({ section: req.params.section, message: 'Section content and uploaded media cleared.' });
  } catch (error) {
    console.error(`Failed to clear website design section ${req.params.section}:`, error);
    res.status(500).json({ message: `Could not clear this section: ${error.message}` });
  }
};

const setCategoryCards = async (req, res) => {
  const keys = ['bra', 'panties'];
  const uploads = [];

  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' });
    const nextCards = [];

    for (const key of keys) {
      const title = typeof req.body[`${key}Title`] === 'string'
        ? req.body[`${key}Title`].trim()
        : '';
      const text = typeof req.body[`${key}Text`] === 'string'
        ? req.body[`${key}Text`].trim()
        : '';
      const upload = req.body.uploads?.[`${key}Image`];
      const currentCard = settings?.categoryCards.find((card) => card.key === key);

      if (!title || !text || title.length > 120 || text.length > 500) {
        return res.status(400).json({
          message: `Enter a heading (up to 120 characters) and description (up to 500 characters) for ${key}.`
        });
      }
      if (!upload && !currentCard?.imageUrl) {
        return res.status(400).json({ message: `Choose an image for the ${key} card.` });
      }
    }

    for (const key of keys) {
      const title = req.body[`${key}Title`].trim();
      const text = req.body[`${key}Text`].trim();
      const upload = req.body.uploads?.[`${key}Image`];
      const currentCard = settings?.categoryCards.find((card) => card.key === key);
      nextCards.push({
        key,
        title,
        text,
        imageUrl: currentCard?.imageUrl || '',
        imagePublicId: currentCard?.imagePublicId || ''
      });

      if (upload) {
        const uploaded = verifyDirectUpload(upload, 'kyando/home-category-cards');
        if (!uploaded) {
          throw uploadValidationError(`Upload the ${key} card image before saving.`);
        }
        uploads.push({ key, ...uploaded });
        nextCards[nextCards.length - 1].imageUrl = uploaded.secure_url;
        nextCards[nextCards.length - 1].imagePublicId = uploaded.public_id;
      }
    }

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { categoryCards: nextCards } },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previous = settings?.categoryCards.find((card) => card.key === upload.key);
      if (previous?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previous.imagePublicId);
        } catch (cleanupError) {
          console.error(`Failed to remove the previous ${upload.key} card image:`, cleanupError);
        }
      }
    }

    res.json({
      cards: savedSettings.categoryCards.map((card) => ({
        key: card.key,
        title: card.title,
        text: card.text,
        imageUrl: card.imageUrl
      }))
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id);
      } catch (cleanupError) {
        console.error(`Failed to remove an uncommitted ${upload.key} card image:`, cleanupError);
      }
    }));
    console.error('Failed to update home category cards:', error);
    res.status(error.status || 500).json({ message: `Could not save home category cards: ${error.message}` });
  }
};

const getPngBanner = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('pngBannerImageUrl pngBannerImagePublicId pngBannerTitle pngBannerText pngBannerButtonText pngBannerButtonLink');
    res.json({
      imageUrl: settings?.pngBannerImageUrl || '',
      imagePublicId: settings?.pngBannerImagePublicId || '',
      title: settings?.pngBannerTitle || '',
      text: settings?.pngBannerText || '',
      buttonText: settings?.pngBannerButtonText || 'Explore',
      buttonLink: settings?.pngBannerButtonLink || '/shop'
    });
  } catch (error) {
    console.error('Failed to load PNG banner:', error);
    res.status(500).json({ message: 'Could not load the PNG banner.' });
  }
};

const setPngBanner = async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  const buttonText = typeof req.body.buttonText === 'string' ? req.body.buttonText.trim() : 'Explore';
  const buttonLink = typeof req.body.buttonLink === 'string' ? req.body.buttonLink.trim() : '/shop';
  let uploaded = null;

  try {
    if (!title || !text) {
      return res.status(400).json({ message: 'Enter a PNG banner heading and description.' });
    }
    if (title.length > 120 || text.length > 500 || buttonText.length > 40) {
      return res.status(400).json({ message: 'The heading must be 120 characters or less, the description 500 characters or less, and the button text 40 characters or less.' });
    }

    const previous = await StorefrontSettings.findOne({ key: 'default' });
    if (req.body.upload) {
      uploaded = verifyDirectUpload(req.body.upload, 'kyando/png-banner');
      if (!uploaded) {
        throw uploadValidationError('Upload a valid PNG banner image.');
      }
    }
    if (!uploaded && !previous?.pngBannerImageUrl) {
      return res.status(400).json({ message: 'Choose a photo for the PNG banner.' });
    }

    const imageUrl = uploaded?.secure_url || previous?.pngBannerImageUrl || '';
    const imagePublicId = uploaded?.public_id || previous?.pngBannerImagePublicId || '';
    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          pngBannerImageUrl: imageUrl,
          pngBannerImagePublicId: imagePublicId,
          pngBannerTitle: title,
          pngBannerText: text,
          pngBannerButtonText: buttonText || 'Explore',
          pngBannerButtonLink: buttonLink || '/shop'
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    if (uploaded && previous?.pngBannerImagePublicId) {
      try {
        await cloudinary.uploader.destroy(previous.pngBannerImagePublicId);
      } catch (cleanupError) {
        console.error('Failed to remove previous PNG banner image:', cleanupError);
      }
    }

    res.json({
      imageUrl: settings.pngBannerImageUrl,
      imagePublicId: settings.pngBannerImagePublicId,
      title: settings.pngBannerTitle,
      text: settings.pngBannerText,
      buttonText: settings.pngBannerButtonText,
      buttonLink: settings.pngBannerButtonLink
    });
  } catch (error) {
    if (uploaded?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploaded.public_id);
      } catch (cleanupError) {
        console.error('Failed to remove uncommitted PNG banner image:', cleanupError);
      }
    }
    console.error('Failed to update PNG banner:', error);
    res.status(error.status || 500).json({ message: `Could not save the PNG banner: ${error.message}` });
  }
};

const setHomeBanner = async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  const uploads = [];
  let previousImages = [];
  let previousMobileImages = [];
  try {
    if (!title || !text) {
      return res.status(400).json({ message: 'Enter a banner heading and description.' });
    }
    if (title.length > 120 || text.length > 500) {
      return res.status(400).json({ message: 'The heading must be 120 characters or less and the description 500 characters or less.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    previousImages = previousSettings?.homeBannerImages?.length
      ? previousSettings.homeBannerImages.map((image) => ({
        imageUrl: image.imageUrl || '',
        imagePublicId: image.imagePublicId || ''
      }))
      : previousSettings?.homeBannerImageUrl
        ? [{
          imageUrl: previousSettings.homeBannerImageUrl,
          imagePublicId: previousSettings.homeBannerImagePublicId || ''
        }]
        : [];
    previousMobileImages = previousSettings?.homeBannerMobileImages?.map((image) => ({
      imageUrl: image.imageUrl || '',
      imagePublicId: image.imagePublicId || ''
    })) || [];

    for (let index = 0; index < 3; index += 1) {
      if (!req.body.uploads?.[`image${index + 1}`] && !previousImages[index]?.imageUrl) {
        return res.status(400).json({ message: `Choose image ${index + 1} for the homepage slideshow.` });
      }
    }

    const images = [];
    for (let index = 0; index < 3; index += 1) {
      const upload = req.body.uploads?.[`image${index + 1}`];
      const previousImage = previousImages[index];
      if (upload) {
        const uploaded = verifyDirectUpload(upload, 'kyando/home-banner');
        if (!uploaded) {
          throw uploadValidationError(`Upload homepage slideshow image ${index + 1} before saving.`);
        }
        uploads.push({ index, variant: 'desktop', ...uploaded });
        images.push({ imageUrl: uploaded.secure_url, imagePublicId: uploaded.public_id });
      } else if (previousImage?.imageUrl) {
        images.push(previousImage);
      }
    }

    const mobileImages = [];
    for (let index = 0; index < 3; index += 1) {
      const upload = req.body.uploads?.[`mobileImage${index + 1}`];
      const previousImage = previousMobileImages[index];
      if (upload) {
        const uploaded = verifyDirectUpload(upload, 'kyando/home-banner-mobile');
        if (!uploaded) {
          throw uploadValidationError(`Upload phone slideshow image ${index + 1} before saving.`);
        }
        uploads.push({ index, variant: 'mobile', ...uploaded });
        mobileImages.push({ imageUrl: uploaded.secure_url, imagePublicId: uploaded.public_id });
      } else if (previousImage?.imageUrl) {
        mobileImages.push(previousImage);
      } else {
        mobileImages.push({ imageUrl: '', imagePublicId: '' });
      }
    }

    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          homeBannerImages: images,
          homeBannerMobileImages: mobileImages,
          homeBannerImageUrl: images[0].imageUrl,
          homeBannerImagePublicId: images[0].imagePublicId,
          homeBannerTitle: title,
          homeBannerText: text
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousImage = upload.variant === 'mobile'
        ? previousMobileImages[upload.index]
        : previousImages[upload.index];
      if (previousImage?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previousImage.imagePublicId);
        } catch (cleanupError) {
          const imageType = upload.variant === 'mobile' ? 'phone' : 'desktop';
          console.error(`Failed to remove previous ${imageType} homepage banner image ${upload.index + 1}:`, cleanupError);
        }
      }
    }

    res.json({
      images: settings.homeBannerImages.map((image) => ({
        imageUrl: image.imageUrl,
        imagePublicId: image.imagePublicId
      })),
      mobileImages: settings.homeBannerMobileImages.map((image) => ({
        imageUrl: image.imageUrl,
        imagePublicId: image.imagePublicId
      })),
      imageUrl: settings.homeBannerImageUrl,
      title: settings.homeBannerTitle,
      text: settings.homeBannerText
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id);
      } catch (cleanupError) {
        const imageType = upload.variant === 'mobile' ? 'phone' : 'desktop';
        console.error(`Failed to remove an uncommitted ${imageType} homepage banner image ${upload.index + 1}:`, cleanupError);
      }
    }));
    console.error('Failed to update home banner:', error);
    res.status(error.status || 500).json({ message: `Could not save the home banner: ${error.message}` });
  }
};

const setHeroVideo = async (req, res) => {
  let uploadedVideo;
  try {
    uploadedVideo = verifyDirectUpload(req.body.upload, 'kyando/storefront');
    if (!uploadedVideo) {
      return res.status(400).json({ message: 'Upload a video before saving the hero video.' });
    }

    const previousSettings = await StorefrontSettings.findOne({ key: 'default' });
    const heroVideos = (previousSettings?.heroVideos || [])
      .filter((video) => video.slot !== 1)
      .concat({
        slot: 1,
        videoUrl: uploadedVideo.secure_url,
        videoPublicId: uploadedVideo.public_id
      })
      .sort((first, second) => first.slot - second.slot);
    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          heroVideoUrl: uploadedVideo.secure_url,
          heroVideoPublicId: uploadedVideo.public_id,
          heroVideos
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    const previousHeroVideo = previousSettings?.heroVideos?.find((video) => video.slot === 1);
    const previousPublicId = previousHeroVideo?.videoPublicId || previousSettings?.heroVideoPublicId;
    if (previousPublicId) {
      try {
        await cloudinary.uploader.destroy(previousPublicId, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error('Failed to remove the previous storefront hero video:', cleanupError);
      }
    }

    res.json({ videoUrl: settings.heroVideoUrl });
  } catch (error) {
    if (uploadedVideo?.public_id) {
      try {
        await cloudinary.uploader.destroy(uploadedVideo.public_id, { resource_type: 'video' });
      } catch (cleanupError) {
        console.error('Failed to remove an uncommitted storefront hero video:', cleanupError);
      }
    }
    console.error('Failed to update storefront hero video:', error);
    res.status(error.status || 500).json({ message: `Could not save the hero video: ${error.message}` });
  }
};

module.exports = {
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
};
