const mongoose = require('mongoose');

const connectDB = async () => {
    try {
        if (!process.env.MONGO_URL) {
            throw new Error('MONGO_URL is not configured in the environment.');
        }

        await mongoose.connect(process.env.MONGO_URL);
        console.log('MongoDB Connect Successfully.');
    } catch (error) {
        console.error('MongoDB Connection Error:', error.message);
        throw error; // हा एरर पुढे पाठवण्यासाठी
    }
};

module.exports = connectDB;