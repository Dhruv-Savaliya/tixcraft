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
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { EventResponse } from '@tixcraft/contracts';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { AddSeatsDto, CreateEventDto, SearchEventsQueryDto, UpdateEventDto } from './events.dto';
import { EventsService } from './events.service';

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
  list(): Promise<EventResponse[]> {
    return this.events.listUpcoming();
  }

  // Declared before ':id' routes so "search" is never parsed as an id.
  @Get('search')
  search(@Query() query: SearchEventsQueryDto): Promise<EventResponse[]> {
    return this.events.search(query);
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
