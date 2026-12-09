import { ApiProperty } from '@nestjs/swagger';
import { VariableIdConflictDto } from './variable-id-conflict.dto';
import { SchemeProblemDto } from './scheme-problem.dto';

/**
 * Which of the optional export files a unit would fill. The export dialog offers a file only when
 * one of the chosen units has content for it, and the export writes no file without content.
 */
export class UnitExportContentsDto {
  @ApiProperty()
  unitId!: number;

  /** The unit's player: the dialog names the units it could not add a player for (#2288) */
  @ApiProperty({ type: String, nullable: true })
  player!: string | null;

  @ApiProperty()
  metadata!: boolean;

  @ApiProperty()
  items!: boolean;

  @ApiProperty()
  codingScheme!: boolean;

  @ApiProperty()
  comments!: boolean;

  @ApiProperty()
  richNotes!: boolean;

  /** The unit names a widget: not a file of the unit, but the dialog offers to add it (#2435) */
  @ApiProperty()
  widgets!: boolean;

  /** Ids the export would write twice; not a file, but asked with the rest before the export (#2119) */
  @ApiProperty({ type: [VariableIdConflictDto] })
  variableIdConflicts!: VariableIdConflictDto[];

  /** What the schemer finds that makes the coding fail; asked with the rest before the export (#2135) */
  @ApiProperty({ type: [SchemeProblemDto] })
  schemeProblems!: SchemeProblemDto[];
}
