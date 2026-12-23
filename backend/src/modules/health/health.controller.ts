import { Controller, Get, Inject, Req } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Request } from 'express';
import { DB } from '../../core/tokens.js';
import type { Db } from '../../db/client.js';
import { HttpError } from '../../shared/errors.js';

@Controller('health')
export class HealthController {
  constructor(@Inject(DB) private readonly db: Db) {}

  @Get()
  async check(@Req() req: Request): Promise<{ status: 'ok' }> {
    try {
      await this.db.execute(sql`select 1`);
    } catch (err) {
      req.log.error({ err }, 'Database ping failed');
      throw new HttpError(503, 'database_unavailable', 'Database is not reachable');
    }
    return { status: 'ok' };
  }
}
