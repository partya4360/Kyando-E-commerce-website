const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},
    items: [
        {
            product: {type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true},
            quantity: {type: Number, required: true, min:1},
            price: {type: Number, required: true}
        }
    ],
    totalAmount: { type: Number, required: true},
    address: {
        fullName: {type: String, required: true},
        street:  {type: String, required: true},
        city:  {type: String, required: true},
        postalcode:  {type: String, required: true},
        country:  {type: String, required: true}
    },

    paymentId:  {type: String, default: ''},
    paymentStatus: {type: String, enum: ['pending', 'paid'], default: 'pending'},
    status: {type: String, enum: ['pending', 'shipped', 'delivered'], default: 'pending'}
},{timestamps: true});

module.exports = mongoose.model('Orders',orderSchema);