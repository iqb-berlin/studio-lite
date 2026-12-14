import { ApiProperty } from '@nestjs/swagger';
import { UnitDependencyDto } from './unit-dependency.dto';

/**
 * What the overview of a workspace draws of a unit beside the unit list: the Verona modules it names, by key
 * (`id@major.minor`), '' where it names none, to show which units still use an older version; whether it needs
 * a coding, to leave out a unit that needs no schemer; the size of its definition, to show which units are
 * large; and what it needs to be played beside its player, to count what a review of it brings along.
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

  /**
   * Whether the unit needs a coding, and so a schemer: it has a coding scheme, or its stored variables do not
   * all report nothing to code -- as the unit check asks (`needsCoding`, #2135).
   */
  @ApiProperty()
  codingNeeded!: boolean;

  /** The stored definition's size in bytes (UTF-8), null without one or with an empty one (#2285). */
  @ApiProperty({ type: Number, nullable: true })
  definitionSize!: number | null;

  /**
   * What the unit needs to be played beside its player, as the editor reported it with the definition (#1602):
   * empty where it needs nothing, and also where it was not saved since 23.0.0, which kept no such list before.
   */
  @ApiProperty({ type: [UnitDependencyDto] })
  dependenciesToPlay!: UnitDependencyDto[];
}
