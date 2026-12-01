import { Employee } from './DB/Models/employee.model.js';
import { hashPassword, normalizeEmail } from './utils/password.js';

export const seedDatabaseIfEmpty = async (): Promise<void> => {
  const count = await Employee.estimatedDocumentCount();
  if (count > 0) return;

  const adminEmail = normalizeEmail(process.env.FIRST_ADMIN_EMAIL || 'admin@hotel.com');
  const adminPassword = process.env.FIRST_ADMIN_PASSWORD || 'admin123';
  const adminName = process.env.FIRST_ADMIN_FULL_NAME || 'Hotel Administrator';

  const hashedPassword = await hashPassword(adminPassword);
  await Employee.create({
    fullName: adminName,
    email: adminEmail,
    password: hashedPassword,
    role: 'Admin',
    shift: 'Morning',
    salary: 50000,
    isActive: true,
  });

  console.log(`Seeded default admin account: ${adminEmail}`);
};
