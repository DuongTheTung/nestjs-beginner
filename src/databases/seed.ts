import * as fs from 'fs';
import * as path from 'path';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  INIT_COMPANIES,
  INIT_JOBS,
  generateCompanyLogos,
} from './sample-companies-jobs';
import { HR_PERMISSIONS, INIT_HR_USERS } from './sample.data';

function loadEnvValue(key: string): string | undefined {
  if (process.env[key]) {
    return process.env[key];
  }
  const envPath = path.join(process.cwd(), '.env');
  if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    const match = content.match(new RegExp(`^${key}=(.+)$`, 'm'));
    if (match?.[1]) {
      return match[1].trim();
    }
  }
  return undefined;
}

function loadMongoUri(): string {
  return loadEnvValue('MONGODB_URI') ?? 'mongodb://localhost/nest';
}

async function seed() {
  const logoCount = generateCompanyLogos();
  console.log(`>>> Generated ${logoCount} company SVG avatars in public/images/company/`);

  const mongoUri = loadMongoUri();
  await mongoose.connect(mongoUri);
  console.log(`>>> Connected to MongoDB: ${mongoUri}`);

  const db = mongoose.connection.db!;
  const companiesCol = db.collection('companies');
  const jobsCol = db.collection('jobs');
  const usersCol = db.collection('users');
  const rolesCol = db.collection('roles');
  const permissionsCol = db.collection('permissions');

  const adminUser = await usersCol.findOne({ email: 'admin@gmail.com' });
  const createdBy = adminUser
    ? { _id: adminUser._id, email: adminUser.email }
    : { _id: new mongoose.Types.ObjectId(), email: 'admin@gmail.com' };

  const now = new Date();
  const companyMap = new Map<string, { _id: mongoose.Types.ObjectId; name: string; logo: string }>();

  let companiesInserted = 0;
  let companiesUpdated = 0;

  for (const company of INIT_COMPANIES) {
    const existing = await companiesCol.findOne({ name: company.name });
    if (existing) {
      await companiesCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            address: company.address,
            description: company.description,
            logo: company.logo,
            isDeleted: false,
            deletedAt: null,
            updatedAt: now,
            updatedBy: createdBy,
          },
        },
      );
      companyMap.set(company.name, {
        _id: existing._id as mongoose.Types.ObjectId,
        name: company.name,
        logo: company.logo,
      });
      companiesUpdated++;
    } else {
      await companiesCol.insertOne({
        _id: company._id,
        name: company.name,
        address: company.address,
        description: company.description,
        logo: company.logo,
        createdBy,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      companyMap.set(company.name, {
        _id: company._id,
        name: company.name,
        logo: company.logo,
      });
      companiesInserted++;
    }
  }

  let jobsInserted = 0;
  let jobsUpdated = 0;

  for (const job of INIT_JOBS) {
    const companyRef = companyMap.get(job.company.name) ?? job.company;
    const existing = await jobsCol.findOne({
      name: job.name,
      'company.name': companyRef.name,
    });

    if (existing) {
      await jobsCol.updateOne(
        { _id: existing._id },
        {
          $set: {
            skills: job.skills,
            location: job.location,
            salary: job.salary,
            quantity: job.quantity,
            level: job.level,
            description: job.description,
            startDate: job.startDate,
            endDate: job.endDate,
            isActive: job.isActive,
            company: {
              _id: companyRef._id,
              name: companyRef.name,
              logo: companyRef.logo,
            },
            isDeleted: false,
            deletedAt: null,
            updatedAt: now,
            updatedBy: createdBy,
          },
        },
      );
      jobsUpdated++;
    } else {
      await jobsCol.insertOne({
        name: job.name,
        skills: job.skills,
        location: job.location,
        salary: job.salary,
        quantity: job.quantity,
        level: job.level,
        description: job.description,
        startDate: job.startDate,
        endDate: job.endDate,
        isActive: job.isActive,
        company: {
          _id: companyRef._id,
          name: companyRef.name,
          logo: companyRef.logo,
        },
        createdBy,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      jobsInserted++;
    }
  }

  // Seed HR role & 2 sample HR accounts
  const hrPermissionDocs = await permissionsCol
    .find({ $or: HR_PERMISSIONS })
    .project({ _id: 1 })
    .toArray();
  const hrPermissionIds = hrPermissionDocs.map((p) => p._id);

  let hrRole = await rolesCol.findOne({ name: 'HR' });
  if (!hrRole) {
    const inserted = await rolesCol.insertOne({
      name: 'HR',
      description: 'HR role (Recruiter)',
      isActive: true,
      permissions: hrPermissionIds,
      createdBy,
      isDeleted: false,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    hrRole = { _id: inserted.insertedId };
    console.log('>>> Created HR role with permissions:', hrPermissionIds.length);
  } else {
    await rolesCol.updateOne(
      { _id: hrRole._id },
      {
        $set: {
          permissions: hrPermissionIds,
          isActive: true,
          isDeleted: false,
          deletedAt: null,
          updatedAt: now,
        },
      },
    );
    console.log('>>> Updated HR role permissions:', hrPermissionIds.length);
  }

  const initPassword = loadEnvValue('INIT_PASSWORD') ?? '123456';
  const hashedPassword = bcrypt.hashSync(initPassword, bcrypt.genSaltSync(10));

  let hrInserted = 0;
  let hrUpdated = 0;

  for (const hrUser of INIT_HR_USERS) {
    const companyRef = companyMap.get(hrUser.company.name) ?? hrUser.company;
    const existingHr = await usersCol.findOne({ email: hrUser.email });
    if (existingHr) {
      await usersCol.updateOne(
        { _id: existingHr._id },
        {
          $set: {
            name: hrUser.name,
            age: hrUser.age,
            gender: hrUser.gender,
            address: hrUser.address,
            role: hrRole._id,
            company: {
              _id: companyRef._id,
              name: companyRef.name,
            },
            isDeleted: false,
            deletedAt: null,
            updatedAt: now,
            updatedBy: createdBy,
          },
        },
      );
      hrUpdated++;
    } else {
      await usersCol.insertOne({
        name: hrUser.name,
        email: hrUser.email,
        password: hashedPassword,
        authType: 'LOCAL',
        age: hrUser.age,
        gender: hrUser.gender,
        address: hrUser.address,
        role: hrRole._id,
        company: {
          _id: companyRef._id,
          name: companyRef.name,
        },
        createdBy,
        isDeleted: false,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      hrInserted++;
    }
  }

  const totalCompanies = await companiesCol.countDocuments({ isDeleted: { $ne: true } });
  const totalJobs = await jobsCol.countDocuments({ isDeleted: { $ne: true } });

  console.log(
    `>>> Companies: +${companiesInserted} inserted, ${companiesUpdated} updated (total active: ${totalCompanies})`,
  );
  console.log(
    `>>> Jobs:      +${jobsInserted} inserted, ${jobsUpdated} updated (total active: ${totalJobs})`,
  );
  console.log(
    `>>> HR Users:  +${hrInserted} inserted, ${hrUpdated} updated (default password: ${initPassword})`,
  );

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
