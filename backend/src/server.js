import 'dotenv/config';
import { createApp } from './app.js';
import { initializeDatabase } from './db.js';

initializeDatabase();
const port = Number(process.env.PORT || 3001);
createApp().listen(port, () => console.log(`Blanket Run API listening on http://localhost:${port}`));
