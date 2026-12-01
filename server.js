import dotenv from 'dotenv';

dotenv.config({ quiet: true });
const { app } = await import('./backend/app.js');
const port = Number(process.env.PORT || 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const host = process.env.HOST || '127.0.0.1';
const loopbackHosts = new Set(['127.0.0.1', 'localhost', '::1']);
if (process.env.DEMO_MODE === 'true' && !loopbackHosts.has(host)) {
  throw new Error(
    `Unsafe HOST "${host}" when DEMO_MODE=true. Simulated demo authentication must remain bound to loopback (127.0.0.1, localhost, or ::1).`,
  );
}

await app.locals.services?.marketplace?.coordinated?.recover?.().catch(() => {});
await app.locals.services?.wallet?.ensureAllRegisteredWallets?.().catch(() => {});

app.listen(port, host, () => {
  console.log(`AI Agriculture is running at http://${host}:${port}`);
});
