import { ApiProperty } from '@nestjs/swagger';

/**
 * A package name units of a workspace can give, the installed package that serves it there, and how large that
 * package is unpacked: what playing a unit that names it brings along.
 */
export class ResourcePackageSizeDto {
  @ApiProperty({ description: 'The name units give, without the ending', example: 'GeoGebra' })
  packageName!: string;

  @ApiProperty({ description: 'The installed package that serves it in the workspace', example: 'GeoGebra-5.3' })
  name!: string;

  @ApiProperty({ description: 'The bytes of its unpacked files, without the zip kept beside them' })
  size!: number;
}
