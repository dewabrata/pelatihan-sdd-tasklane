import './env.js';
import { createApp } from './app.js';

const PORT = Number(process.env.PORT ?? 3001);

createApp().listen(PORT, () => {
  console.log(`[tasklane-api] jalan di http://localhost:${PORT}`);
});
