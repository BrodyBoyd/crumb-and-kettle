// Starts the API: connects to MongoDB, then listens.
import http from 'node:http';
import { MongoClient } from 'mongodb';
import { createApp, prepare } from './app.mjs';

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is not set. Copy .env.example to .env and fill it in, or set it in Render under Environment.');
  process.exit(1);
}
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 10000, maxPoolSize: 10 });
try {
  await client.connect();
  const db = client.db(process.env.DB_NAME || 'crumb-and-kettle');
  await prepare(db);
  const port = Number(process.env.PORT) || 8787;
  const server = http.createServer(createApp(db));
  server.requestTimeout = 30000;
  server.listen(port, () => console.log(`Crumb & Kettle API listening on port ${port}, database "${db.databaseName}"`));
  process.on('SIGTERM', () => server.close(() => client.close().finally(() => process.exit(0))));
} catch (e) {
  // The message never includes the connection string.
  console.error('Could not start: ' + e.message);
  process.exit(1);
}
