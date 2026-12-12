import { ApiProperty } from '@nestjs/swagger';

/**
 * What the overview of a workspace draws of a unit beside the unit list: the Verona modules it names, by key
 * (`id@major.minor`), '' where it names none, to show which units still use an older version; and the size of
 * its definition, to show which units are large.
 */
export class UnitOverviewDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  editor!: string;

  @ApiProperty()
  player!: string;

  @ApiProperty()
  schemer!: string;

  /** The stored definition's size in bytes (UTF-8), null without one or with an empty one (#2285). */
  @ApiProperty({ type: Number, nullable: true })
  definitionSize!: number | null;
}
