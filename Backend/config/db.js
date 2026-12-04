const mongoose = require('mongoose');

const connectDB = async () => {
    const startedAt = Date.now();
    try {
        if (!process.env.MONGO_URL) {
            throw new Error('MONGO_URL is not configured in the environment.');
        }

        await mongoose.connect(process.env.MONGO_URL, { maxPoolSize: 10 });
        console.log(`MongoDB connected in ${Date.now() - startedAt}ms.`);
    } catch (error) {
        console.error('MongoDB Connection Error:', error.message);
        throw error; // हा एरर पुढे पाठवण्यासाठी
    }
};

module.exports = connectDB;