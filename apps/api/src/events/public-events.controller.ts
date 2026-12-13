import { Controller, Get, Query, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { EventResponse } from '@tixcraft/contracts';
import type { Response } from 'express';
import { PageQueryDto } from '../common/pagination/page-query.dto';
import { EventsService } from './events.service';

/**
 * Read-only discovery for visitors. The assessment routes under /events stay protected; this
 * is a separate, narrow surface that returns only presentation fields (no user or booking data).
 */
@ApiTags('public')
@Controller('public/events')
export class PublicEventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  async list(
    @Query() query: PageQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<EventResponse[]> {
    const page = await this.events.listUpcoming(query);
    if (page.nextCursor) {
      res.setHeader('X-Next-Cursor', page.nextCursor);
    }
    return page.items.map((e) => ({
      id: e.id,
      eventCode: e.eventCode,
      name: e.name,
      venue: e.venue,
      category: e.category,
      startsAt: e.startsAt,
      ticketPriceMinor: e.ticketPriceMinor,
      seatsAvailable: e.seatsAvailable,
    }));
  }
}
