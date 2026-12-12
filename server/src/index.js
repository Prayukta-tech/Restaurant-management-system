import { createApp } from './app.js';

const port = Number(process.env.PORT || 4000);
const { server } = await createApp();

server.listen(port, () => {
  console.log(`Darbar-e-Khaas RMS Server (REST + Socket.io) listening on http://localhost:${port}`);
});
