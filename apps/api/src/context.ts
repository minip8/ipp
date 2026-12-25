import type { Db } from '@ipp/db';
import type { PriceBook } from '@ipp/interviewer';
import type { Redis } from 'ioredis';
import type { Logger } from 'pino';
import type postgres from 'postgres';
import type { AiKeyStore } from './ai/keys';
import type { Auth } from './auth';
import type { Config } from './config';
import type { InterviewerHost } from './interviewer/host';
import type { KeyVerifier, ModelLister } from './interviewer/wiring';
import type { RateLimiter } from './ratelimit';
import type { Collab } from './realtime/collab';
import type { LspGateway } from './realtime/lsp';
import type { Rooms } from './realtime/rooms';
import type { Tickets } from './realtime/tickets';
import type { RunService } from './runs/service';

export interface Ctx {
  config: Config;
  log: Logger;
  db: Db;
  sql: postgres.Sql;
  redis: Redis;
  auth: Auth;
  limiter: RateLimiter;
  rooms: Rooms;
  tickets: Tickets;
  collab: Collab;
  lsp: LspGateway;
  ai: InterviewerHost;
  aiKeys: AiKeyStore;
  verifyAiKey: KeyVerifier;
  listAiModels: ModelLister;
  prices: PriceBook;
  runs: RunService;
  dbNow(q: Pick<Db, 'execute'>): Promise<Date>;
}
