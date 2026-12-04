import 'dotenv/config';
import { config } from './config.js';
import { createApp } from './app.js';
import { PrismaStore } from './store.js';

const app = createApp(new PrismaStore());

app.listen(config.port, () => {
  console.log(`FoundIt API listening on http://localhost:${config.port}/api`);
});
