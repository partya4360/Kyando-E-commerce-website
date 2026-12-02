const StorefrontSettings = require('../models/storefrontSettings');

const guideVideoTitles = {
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

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[character]);

const getGuideVideoEmailSection = async (slots) => {
  try {
    const settings = await StorefrontSettings.findOne({ key: 'default' })
      .select('guideVideos guideVideoUrl');
    const links = slots.map((slot) => {
      const videoUrl = settings?.guideVideos?.find((video) => video.slot === slot)?.videoUrl
        || (slot === 1 ? settings?.guideVideoUrl || '' : '');
      if (!/^https:\/\//i.test(videoUrl)) {
        return '';
      }

      const deliveryUrl = videoUrl.includes('/video/upload/')
        && !videoUrl.includes('/video/upload/q_auto:eco,f_auto/')
        ? videoUrl.replace('/video/upload/', '/video/upload/q_auto:eco,f_auto/')
        : videoUrl;
      return `<p><a href="${escapeHtml(deliveryUrl)}" style="display:inline-block;padding:10px 16px;background:#1f2937;color:#ffffff;text-decoration:none;border-radius:6px;">Watch: ${escapeHtml(guideVideoTitles[slot])}</a></p>`;
    }).filter(Boolean);

    return links.length
      ? `<h3>Helpful Guide videos</h3>${links.join('')}`
      : '';
  } catch (error) {
    console.error('Could not load Guide videos for email:', error.message);
    return '';
  }
};

module.exports = getGuideVideoEmailSection;
