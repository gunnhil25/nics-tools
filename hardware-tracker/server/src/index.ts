import { createDatabase } from './db/database.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3000);
const db = createDatabase();
const app = createApp(db);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Hardware Tracker server listening on http://0.0.0.0:${PORT}`);
});
