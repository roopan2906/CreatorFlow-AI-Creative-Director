import { createApp } from "./app.js";

function readPort(value: string | undefined): number {
  const port = Number(value ?? "3001");

  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }

  return port;
}

const port = readPort(process.env.PORT);
const host = process.env.HOST ?? "0.0.0.0";
const app = createApp();

const server = app.listen(port, host, () => {
  console.log(`CreatorFlow backend listening on ${host}:${port}`);
});

server.on("error", (error: Error) => {
  console.error(`Backend server error: ${error.message}`);
  process.exitCode = 1;
});
