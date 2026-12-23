import { startService } from './service';

const socketPath = process.env.LSP_SOCKET || '/tmp/ipp-lsp.sock';
const memoryMb = Number(process.env.LSP_MEMORY_MB || 1700);
if (!(memoryMb > 0)) throw new Error('LSP_MEMORY_MB must be a positive number');

const service = await startService({ socketPath, memoryMb });
console.log(`language servers on ${socketPath}, ${memoryMb} MB`);

for (const signal of ['SIGTERM', 'SIGINT'] as const)
  process.on(signal, () => void service.stop().then(() => process.exit(0)));
