import mongoose from 'mongoose';
import { env } from './env.js';

// Drop filter keys that are not in the schema. Operator injection is handled by
// the sanitize middleware plus Zod validation on every input.
mongoose.set('strictQuery', true);

export async function connectDatabase(uri = env.MONGODB_URI) {
  await mongoose.connect(uri, { autoIndex: !env.isProduction });
  return mongoose.connection;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
