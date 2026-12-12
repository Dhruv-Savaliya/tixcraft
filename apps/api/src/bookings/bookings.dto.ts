import { IsInt, Max, Min } from 'class-validator';

export class BookTicketsDto {
  @IsInt()
  @Min(1)
  @Max(1_000_000)
  tickets!: number;
}
