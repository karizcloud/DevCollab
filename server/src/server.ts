import app from './app';
import { connectDatabase, config } from './config';

async function start() {
  await connectDatabase();

  app.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
  });
}

start().catch((error) => {
  console.error('Server failed to start', error);
  process.exit(1);
});
