import { ApiProperty } from '@nestjs/swagger';
import { VeronaModuleMetadataDto } from './verona-module-metadata.dto';

export class VeronaModuleInListDto {
  [index: string]: unknown;

  @ApiProperty()
  key!: string;

  @ApiProperty()
  sortKey!: string;

  @ApiProperty()
  metadata!: VeronaModuleMetadataDto;

  @ApiProperty()
  fileSize?: number;

  @ApiProperty()
  fileDateTime?: number;

  @ApiProperty({
    required: false,
    nullable: true,
    description: 'Address of the module\'s help; {version} stands for the version, {lang} for the language.'
  })
  helpUrl?: string | null;
}
