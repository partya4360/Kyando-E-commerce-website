const crypto = require('crypto');
const cloudinary = require('../config/cloudinary');

const uploadFolders = new Map([
  ['kyando/products', 'image'],
  ['kyando/storefront', 'video'],
  ['kyando/storefront/gallery', 'video'],
  ['kyando/guide', 'video'],
  ['kyando/home-banner', 'image'],
  ['kyando/home-banner-mobile', 'image'],
  ['kyando/png-banner', 'image'],
  ['kyando/discover', 'image'],
  ['kyando/test-section', 'image'],
  ['kyando/why-choose-bra', 'image'],
  ['kyando/blog-posts', 'image'],
  ['kyando/blog-post-videos', 'video'],
  ['kyando/most-loved-products', 'image'],
  ['kyando/about', 'image'],
  ['kyando/home-category-cards', 'image']
]);

const getUploadFolder = (folder) => {
  const resourceType = uploadFolders.get(folder);
  if (!resourceType) {
    const error = new Error('Choose a valid upload folder.');
    error.status = 400;
    throw error;
  }
  return resourceType;
};

const verifyDirectUpload = (upload, folder) => {
  if (!upload) return null;

  const resourceType = getUploadFolder(folder);
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const cloudName = cloudinary.config().cloud_name;
  const publicId = typeof upload.public_id === 'string' ? upload.public_id : '';
  const version = Number(upload.version);
  const format = typeof upload.format === 'string' ? upload.format.toLowerCase() : '';
  const signature = typeof upload.signature === 'string' ? upload.signature : '';
  const allowedFormats = resourceType === 'video'
    ? ['mp4', 'webm', 'mov']
    : ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const publicIdSegments = publicId.split('/');

  if (!apiSecret || !cloudName) {
    const error = new Error('Cloudinary is not configured.');
    error.status = 503;
    throw error;
  }
  if (!publicId.startsWith(`${folder}/`) || publicId.includes('\\')
    || publicIdSegments.some((segment) => !/^[A-Za-z0-9_-][A-Za-z0-9_.-]*$/.test(segment) || segment === '..')
    || !Number.isSafeInteger(version) || version < 1
    || !allowedFormats.includes(format) || !/^[a-f\d]{40}$/i.test(signature)
    || upload.resource_type !== resourceType) {
    const error = new Error('The uploaded media details are invalid.');
    error.status = 400;
    throw error;
  }

  const expectedSignature = cloudinary.utils.api_sign_request({ public_id: publicId, version }, apiSecret);
  const signatureBuffer = Buffer.from(signature, 'hex');
  const expectedBuffer = Buffer.from(expectedSignature, 'hex');
  if (signatureBuffer.length !== expectedBuffer.length
    || !crypto.timingSafeEqual(signatureBuffer, expectedBuffer)) {
    const error = new Error('The uploaded media signature could not be verified.');
    error.status = 400;
    throw error;
  }

  return {
    public_id: publicId,
    secure_url: cloudinary.url(publicId, {
      secure: true,
      resource_type: resourceType,
      version,
      format
    }),
    resource_type: resourceType,
    version,
    format
  };
};

module.exports = { getUploadFolder, verifyDirectUpload };
