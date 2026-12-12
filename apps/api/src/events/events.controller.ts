import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { EventResponse } from '@tixcraft/contracts';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { Response } from 'express';
import type { Page } from '../common/pagination/cursor';
import { PageQueryDto } from '../common/pagination/page-query.dto';
import { AddSeatsDto, CreateEventDto, SearchEventsQueryDto, UpdateEventDto } from './events.dto';
import { EventsService } from './events.service';

/** Body stays a plain array (API contract); the next-page cursor travels in X-Next-Cursor. */
function sendPage<T>(res: Response, page: Page<T>): T[] {
  if (page.nextCursor) {
    res.setHeader('X-Next-Cursor', page.nextCursor);
  }
  return page.items;
}

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('events')
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Post()
  @Roles('ADMIN')
  create(@Body() dto: CreateEventDto): Promise<EventResponse> {
    return this.events.create(dto);
  }

  @Get()
  async list(
    @Query() query: PageQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<EventResponse[]> {
    return sendPage(res, await this.events.listUpcoming(query));
  }

  // Declared before ':id' routes so "search" is never parsed as an id.
  @Get('search')
  async search(
    @Query() query: SearchEventsQueryDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<EventResponse[]> {
    return sendPage(res, await this.events.search(query));
  }

  @Put(':id')
  @Roles('ADMIN')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEventDto,
  ): Promise<EventResponse> {
    return this.events.update(id, dto);
  }

  @Delete(':id')
  @Roles('ADMIN')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.events.remove(id);
  }

  @Post(':id/add-seats')
  @Roles('ADMIN')
  @HttpCode(200)
  addSeats(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddSeatsDto,
  ): Promise<EventResponse> {
    return this.events.addSeats(id, dto.seats);
  }
}
