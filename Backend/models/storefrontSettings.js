const mongoose = require('mongoose');

const storefrontSettingsSchema = new mongoose.Schema({
    key: { type: String, required: true, unique: true },
    heroVideoUrl: { type: String, default: '' },
    heroVideoPublicId: { type: String, default: '' },
    heroVideos: [{
        slot: { type: Number, enum: [1, 2, 3, 4], required: true },
        videoUrl: { type: String, default: '' },
        videoPublicId: { type: String, default: '' }
    }],
    heroMobileVideos: [{
        slot: { type: Number, enum: [1, 2, 3, 4], required: true },
        videoUrl: { type: String, default: '' },
        videoPublicId: { type: String, default: '' }
    }],
    galleryVideos: [{
        slot: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], required: true },
        videoUrl: { type: String, default: '' },
        videoPublicId: { type: String, default: '' }
    }],
    guideVideos: [{
        slot: { type: Number, enum: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], required: true },
        videoUrl: { type: String, default: '' },
        videoPublicId: { type: String, default: '' }
    }],
    guideVideoUrl: { type: String, default: '' },
    guideVideoPublicId: { type: String, default: '' },
    homeBannerImageUrl: { type: String, default: '' },
    homeBannerImagePublicId: { type: String, default: '' },
    homeBannerTitle: { type: String, default: '' },
    homeBannerText: { type: String, default: '' },
    homeBannerImages: [{
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    homeBannerMobileImages: [{
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    pngBannerImageUrl: { type: String, default: '' },
    pngBannerImagePublicId: { type: String, default: '' },
    pngBannerTitle: { type: String, default: '' },
    pngBannerText: { type: String, default: '' },
    pngBannerButtonText: { type: String, default: 'Explore' },
    pngBannerButtonLink: { type: String, default: '/shop' },
    discoverTitle: { type: String, default: '' },
    discoverText: { type: String, default: '' },
    discoverButtonText: { type: String, default: 'Discover Now' },
    discoverLink: { type: String, default: '/shop' },
    discoverImages: [{
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    aboutTitle: { type: String, default: '' },
    aboutText: { type: String, default: '' },
    aboutImageUrl: { type: String, default: '' },
    aboutImagePublicId: { type: String, default: '' },
    contactEmail: { type: String, default: '' },
    footerTagline: { type: String, default: '' },
    mostLovedProducts: [{
        slot: { type: Number, enum: [1, 2, 3], required: true },
        name: { type: String, default: '' },
        description: { type: String, default: '' },
        price: { type: Number, default: 0, min: 0 },
        rating: { type: Number, default: 0, min: 0, max: 5 },
        numReviews: { type: Number, default: 0, min: 0 },
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    categoryCards: [{
        key: { type: String, enum: ['bra', 'panties'], required: true },
        title: { type: String, default: '' },
        text: { type: String, default: '' },
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    testSectionCards: [{
        slot: { type: Number, enum: [1, 2, 3], required: true },
        title: { type: String, default: '' },
        text: { type: String, default: '' },
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' }
    }],
    whyChooseBraImageUrl: { type: String, default: '' },
    whyChooseBraImagePublicId: { type: String, default: '' },
    blogPostCards: [{
        slot: { type: Number, enum: [1, 2, 3], required: true },
        title: { type: String, default: '' },
        author: { type: String, default: '' },
        date: { type: String, default: '' },
        text: { type: String, default: '' },
        content: { type: String, default: '' },
        link: { type: String, default: '' },
        imageUrl: { type: String, default: '' },
        imagePublicId: { type: String, default: '' },
        videoUrl: { type: String, default: '' },
        videoPublicId: { type: String, default: '' }
    }]
}, { timestamps: true });

module.exports = mongoose.model('StorefrontSettings', storefrontSettingsSchema);
