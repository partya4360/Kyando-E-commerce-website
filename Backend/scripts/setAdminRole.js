const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const mongoose = require('mongoose');
const readline = require('readline/promises');
const { stdin, stdout } = require('process');
const connectDB = require('../config/db');
const User = require('../models/user');

const setAdminRole = async () => {
  const terminal = readline.createInterface({ input: stdin, output: stdout });
  try {
    const email = (await terminal.question('Existing account email to promote: ')).trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('Enter a valid email address.');
    }

    await connectDB();
    const user = await User.findOne({ email }).select('email role');
    if (!user) {
      throw new Error(`No account with that email exists in the "${mongoose.connection.name}" database. Create the account first.`);
    }

    if (user.role === 'admin') {
      console.log(`This account is already an admin in the "${mongoose.connection.name}" database.`);
      return;
    }

    console.log(`This will grant admin access to ${user.email} in the "${mongoose.connection.name}" database.`);
    const confirmation = await terminal.question('Type MAKE ADMIN to confirm: ');
    if (confirmation !== 'MAKE ADMIN') {
      console.log('No changes made.');
      return;
    }

    await User.updateOne({ _id: user._id }, { $set: { role: 'admin' } }, { runValidators: true });
    const updatedUser = await User.findById(user._id).select('role');
    if (updatedUser?.role !== 'admin') {
      throw new Error('Admin role could not be verified after update.');
    }
    console.log(`Admin role granted to ${user.email}. The existing password is unchanged.`);
  } finally {
    terminal.close();
    await mongoose.disconnect();
  }
};

setAdminRole().catch((error) => {
  console.error(`Could not set admin role: ${error.message}`);
  process.exitCode = 1;
});
