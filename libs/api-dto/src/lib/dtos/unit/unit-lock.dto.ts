import { ApiProperty } from '@nestjs/swagger';

/** Who is editing a unit, and since when (#87). */
export class UnitLockDto {
  @ApiProperty()
  unitId!: number;

  /** The display name of the person whose session holds the lock. */
  @ApiProperty()
  userName!: string;

  @ApiProperty({
    type: 'string',
    format: 'date-time'
  })
  acquiredAt!: Date;

  /** Whether the session that asked holds the lock itself. */
  @ApiProperty()
  ownSession!: boolean;
}
