import { ApiProperty } from '@nestjs/swagger';
import { UnitMetadataValues } from './profile-metadata-values.class';

/** A unit of the metadata report: its key and its current metadata, nothing else of it (#2288). */
export class UnitMetadataReportDto {
  @ApiProperty()
  id!: number;

  @ApiProperty()
  key!: string;

  @ApiProperty()
  metadata!: UnitMetadataValues;
}
