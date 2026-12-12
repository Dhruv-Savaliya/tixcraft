import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { BookingResponse } from '@tixcraft/contracts';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BookTicketsDto } from './bookings.dto';
import { BookingsService } from './bookings.service';

@ApiTags('bookings')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class BookingsController {
  constructor(private readonly bookings: BookingsService) {}

  @Post('events/:id/book')
  book(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) eventId: string,
    @Body() dto: BookTicketsDto,
  ): Promise<BookingResponse> {
    return this.bookings.book(user.id, eventId, dto.tickets);
  }

  @Get('bookings/me')
  listMine(@CurrentUser() user: AuthenticatedUser): Promise<BookingResponse[]> {
    return this.bookings.listMine(user.id);
  }

  @Post('bookings/:id/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) bookingId: string,
  ): Promise<BookingResponse> {
    return this.bookings.cancel(user.id, bookingId);
  }
}
