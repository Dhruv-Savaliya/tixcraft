import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';
import { PageQueryDto } from '../common/pagination/page-query.dto';

export class ListBookingsQueryDto extends PageQueryDto {
  @IsOptional()
  @IsIn(['CONFIRMED', 'CANCELLED'])
  status?: 'CONFIRMED' | 'CANCELLED';
}

export class BookTicketsDto {
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  tickets!: number;
}
