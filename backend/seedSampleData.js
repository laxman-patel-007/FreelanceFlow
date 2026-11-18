const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

const User = require('./models/User');
const { createSampleDataForUser } = require('./utils/createSampleDataForUser');

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/freelanceflow';

async function seed() {
  await mongoose.connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  console.log('Connected to MongoDB');

  // Sample users
  const sampleUsers = [
    {
      name: 'Alex Johnson',
      email: 'alex@freelanceflow.test',
      password: 'Password123!',
      role: 'freelancer',
      hourlyRate: 75,
      currency: 'USD',
      companyName: 'AJ Creative Studio',
    },
    {
      name: 'Maria Gomez',
      email: 'maria@freelanceflow.test',
      password: 'Password123!',
      role: 'freelancer',
      hourlyRate: 60,
      currency: 'USD',
      companyName: 'MG Digital',
    },
  ];

  try {
    const createdUsers = [];

    for (const userData of sampleUsers) {
      let user = await User.findOne({ email: userData.email });
      if (!user) {
        user = await User.create(userData);
        console.log(`Created user: ${user.email}`);
      } else {
        // Reset password and key profile fields so sample logins always work
        user.password = userData.password;
        user.name = userData.name;
        user.role = userData.role;
        user.hourlyRate = userData.hourlyRate;
        user.currency = userData.currency;
        user.companyName = userData.companyName;
        await user.save();
        console.log(`Updated existing user (reset password): ${user.email}`);
      }
      createdUsers.push(user);
    }

    // Only create sample related data once per user (if they have no clients yet)
    for (const user of createdUsers) {
      await createSampleDataForUser(user);
    }

    console.log('Seeding completed.');
  } catch (err) {
    console.error('Error while seeding sample data:', err);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

seed();


