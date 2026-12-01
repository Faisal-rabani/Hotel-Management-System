import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { Employee } from './DB/Models/employee.model.js';
import { hashPassword, normalizeEmail } from './utils/password.js';

dotenv.config();

const upsertEmployee = async ({
  fullName,
  email,
  password,
  role,
  shift,
  salary,
}: {
  fullName: string;
  email: string;
  password: string;
  role: 'Admin' | 'Manager' | 'Receptionist' | 'Service';
  shift: 'Morning' | 'Evening' | 'Night';
  salary: number;
}) => {
  const normalizedEmail = normalizeEmail(email);
  const hashedPassword = await hashPassword(password);

  await Employee.findOneAndUpdate(
    { email: normalizedEmail },
    {
      $set: {
        fullName,
        email: normalizedEmail,
        password: hashedPassword,
        role,
        shift,
        salary,
        isActive: true,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  console.log(`Staff account ready (${role}): ${normalizedEmail} / ${password}`);
};

const run = async (): Promise<void> => {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error('MONGODB_URI is missing in .env');
  }

  await mongoose.connect(uri);
  console.log('MongoDB connected successfully');

  await upsertEmployee({
    fullName: process.env.FIRST_ADMIN_FULL_NAME?.trim() || 'Hotel Admin',
    email: process.env.FIRST_ADMIN_EMAIL?.trim() || 'admin@hotel.com',
    password: process.env.FIRST_ADMIN_PASSWORD?.trim() || 'admin123',
    role: 'Admin',
    shift: 'Morning',
    salary: 60000,
  });

  await upsertEmployee({
    fullName: 'Front Desk Receptionist',
    email: 'reception@hotel.com',
    password: process.env.FIRST_ADMIN_PASSWORD?.trim() || 'reception123',
    role: 'Receptionist',
    shift: 'Morning',
    salary: 30000,
  });

  await mongoose.disconnect();
};

run()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
