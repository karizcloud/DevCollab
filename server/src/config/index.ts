import dns from 'node:dns';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';

// Load .env from the server package root (server/.env), not process.cwd().
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

if (!process.env.MONGODB_URI) {
  throw new Error(
    'MONGODB_URI is not set. Create server/.env (see server/.env.example).'
  );
}

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET ?? 'change-this-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1d',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
};

export async function connectDatabase() {
  // Use public DNS servers so mongodb+srv:// SRV look-ups work reliably
  // on Node 24, whose internal resolver may refuse SRV queries on some
  // networks / OS configurations.
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);

  // Log the database host so operators can verify the target cluster
  // without exposing credentials in the URI.
  try {
    const dbHost = new URL(config.mongoUri).hostname;
    console.log(`Connecting to MongoDB at host: ${dbHost}`);
  } catch {
    console.log('Connecting to MongoDB…');
  }

  await mongoose.connect(config.mongoUri, { family: 4 });
  console.log('Connected to MongoDB successfully');
}
