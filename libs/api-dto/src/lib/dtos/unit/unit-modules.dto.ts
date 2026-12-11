import { ApiProperty } from '@nestjs/swagger';

/**
 * The Verona modules a unit names, by key (`id@major.minor`), '' where it names none: what the overview
 * of a workspace counts to show which units still use an older version.
 */
export class UnitModulesDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  editor!: string;

  @ApiProperty()
  player!: string;

  @ApiProperty()
  schemer!: string;
}
