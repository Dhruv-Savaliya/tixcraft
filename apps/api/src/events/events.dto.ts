import { Type } from 'class-transformer';
import { MAX_LIMIT } from '../common/pagination/cursor';
import {
  IsInt,
  IsISO8601,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateEventDto {
  @IsString()
  @Matches(/\S/, { message: 'eventCode must not be blank' })
  @MaxLength(50)
  eventCode!: string;

  @IsString()
  @Matches(/\S/, { message: 'name must not be blank' })
  @MaxLength(200)
  name!: string;

  @IsString()
  @Matches(/\S/, { message: 'venue must not be blank' })
  @MaxLength(200)
  venue!: string;

  @IsString()
  @Matches(/\S/, { message: 'category must not be blank' })
  @MaxLength(100)
  category!: string;

  @IsISO8601({ strict: true })
  startsAt!: string;

  @IsInt()
  @Min(0)
  @Max(1_000_000_000)
  ticketPriceMinor!: number;
}

export class CreateEventDto extends UpdateEventDto {
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  seatsAvailable!: number;
}

export class AddSeatsDto {
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  seats!: number;
}

export class PageQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(MAX_LIMIT) limit?: number;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(500) cursor?: string;
}

export class SearchEventsQueryDto extends PageQueryDto {
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) name?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(200) venue?: string;
  @IsOptional() @IsString() @IsNotEmpty() @MaxLength(100) category?: string;
  @IsOptional() @IsISO8601({ strict: true }) dateFrom?: string;
  @IsOptional() @IsISO8601({ strict: true }) dateTo?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minPriceMinor?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) maxPriceMinor?: number;
}
