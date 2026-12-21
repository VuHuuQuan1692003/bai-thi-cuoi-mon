let env;
let createApp;
try {
  ({ env } = await import('./config/env.js'));
  ({ createApp } = await import('./app.js'));
} catch (err) {
  console.error(`[startup] ${err.message}`);
  process.exit(1);
}

createApp().listen(env.port, () => {
  console.log(`Server chạy tại http://localhost:${env.port} (${env.nodeEnv})`);
});
