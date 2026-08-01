require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    const adminEmail = process.env.ADMIN_EMAIL || 'admin@heritagepoly.edu.ng';
    const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMe123!';

    const existingAdmin = await User.findOne({ email: adminEmail });
    if (existingAdmin) {
      console.log(`Admin account already exists: ${adminEmail}`);
    } else {
      await User.create({
        firstName: 'Department',
        lastName: 'Administrator',
        email: adminEmail,
        password: adminPassword,
        role: 'admin',
        department: 'Computer Science (Software & Web Development)',
      });
      console.log(`Admin account created: ${adminEmail} / ${adminPassword}`);
    }

    const sampleLecturerEmail = 'j.daniel@heritagepoly.edu.ng';
    const existingLecturer = await User.findOne({ email: sampleLecturerEmail });
    if (!existingLecturer) {
      await User.create({
        firstName: 'Joseph',
        lastName: 'Daniel',
        email: sampleLecturerEmail,
        password: 'Lecturer123!',
        role: 'lecturer',
        department: 'Computer Science (Software & Web Development)',
      });
      console.log(`Sample lecturer account created: ${sampleLecturerEmail} / Lecturer123!`);
    }

    console.log('Seeding complete.');
    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exit(1);
  }
};

seed();
