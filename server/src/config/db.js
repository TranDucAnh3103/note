const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // Mongoose 8+ doesn't need these options anymore
    });

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    // Ensure RefreshToken TTL index matches 30-day session lifetime
    conn.connection.db
      .command({
        collMod: 'refreshtokens',
        index: { keyPattern: { createdAt: 1 }, expireAfterSeconds: 30 * 24 * 60 * 60 },
      })
      .catch(() => {});
  } catch (error) {
    console.error(`❌ MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error(`❌ MongoDB error: ${err}`);
});

module.exports = connectDB;
