const crypto = require('crypto');
const StorefrontSettings = require('../models/storefrontSettings');
const cloudinary = require('../config/cloudinary');
const { getUploadFolder, verifyDirectUpload } = require('../utils/cloudinaryDirectUpload');

const uploadValidationError = (message) => Object.assign(new Error(message), { status: 400 });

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
      .select('heroVideoUrl heroVideoPublicId heroVideos');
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
    res.json({ videoUrl: videos[0].videoUrl, videos });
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

const getHomeBanner = async (req, res) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('homeBannerImageUrl homeBannerImagePublicId homeBannerImages homeBannerTitle homeBannerText');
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
      cards: BLOG_POST_CONTENT.map((content) => {
        const card = cards.find((item) => item.slot === content.slot);
        return {
          ...content,
          imageUrl: card?.imageUrl || ''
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
    const cards = [];

    for (const content of BLOG_POST_CONTENT) {
      const { slot } = content;
      const currentCard = currentCards.find((card) => card.slot === slot);
      const upload = req.body.uploads?.[`image${slot}`];

      if (!upload && !currentCard?.imageUrl) {
        return res.status(400).json({ message: `Choose an image for Blog Post ${slot}.` });
      }

      cards.push({
        slot,
        title: content.title,
        author: content.author,
        date: content.date,
        text: content.text,
        link: content.link,
        imageUrl: currentCard?.imageUrl || '',
        imagePublicId: currentCard?.imagePublicId || ''
      });
    }

    for (const slot of [1, 2, 3]) {
      const upload = req.body.uploads?.[`image${slot}`];
      if (!upload) continue;

      const uploaded = verifyDirectUpload(upload, 'kyando/blog-posts');
      if (!uploaded) {
        throw uploadValidationError(`Upload Blog Post image ${slot} before saving.`);
      }
      uploads.push({ slot, ...uploaded });
      cards[slot - 1].imageUrl = uploaded.secure_url;
      cards[slot - 1].imagePublicId = uploaded.public_id;
    }

    const savedSettings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      { $set: { blogPostCards: cards } },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousCard = currentCards.find((card) => card.slot === upload.slot);
      if (previousCard?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previousCard.imagePublicId);
        } catch (cleanupError) {
          console.error(`Failed to remove previous Blog Post image ${upload.slot}:`, cleanupError);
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
        link: card.link,
        imageUrl: card.imageUrl
      }))
    });
  } catch (error) {
    await Promise.all(uploads.map(async (upload) => {
      try {
        await cloudinary.uploader.destroy(upload.public_id);
      } catch (cleanupError) {
        console.error(`Failed to remove uncommitted Blog Post image ${upload.slot}:`, cleanupError);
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

const setHomeBanner = async (req, res) => {
  const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
  const text = typeof req.body.text === 'string' ? req.body.text.trim() : '';
  const uploads = [];
  let previousImages = [];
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
        uploads.push({ index, ...uploaded });
        images.push({ imageUrl: uploaded.secure_url, imagePublicId: uploaded.public_id });
      } else if (previousImage?.imageUrl) {
        images.push(previousImage);
      }
    }

    const settings = await StorefrontSettings.findOneAndUpdate(
      { key: 'default' },
      {
        $set: {
          homeBannerImages: images,
          homeBannerImageUrl: images[0].imageUrl,
          homeBannerImagePublicId: images[0].imagePublicId,
          homeBannerTitle: title,
          homeBannerText: text
        }
      },
      { new: true, upsert: true, runValidators: true }
    );

    for (const upload of uploads) {
      const previousImage = previousImages[upload.index];
      if (previousImage?.imagePublicId) {
        try {
          await cloudinary.uploader.destroy(previousImage.imagePublicId);
        } catch (cleanupError) {
          console.error(`Failed to remove previous homepage banner image ${upload.index + 1}:`, cleanupError);
        }
      }
    }

    res.json({
      images: settings.homeBannerImages.map((image) => ({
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
        console.error(`Failed to remove an uncommitted homepage banner image ${upload.index + 1}:`, cleanupError);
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
  setHeroVideo,
  getGalleryVideos,
  setGalleryVideo,
  deleteGalleryVideo,
  getHomeBanner,
  setHomeBanner,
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
  getCategoryCards,
  setCategoryCards,
  getMostLovedProducts,
  setMostLovedProduct
};
