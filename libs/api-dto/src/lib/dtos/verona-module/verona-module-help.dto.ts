import { ApiProperty } from '@nestjs/swagger';

/** The address of a module's help, as an administrator sets it (#2526). */
export class VeronaModuleHelpDto {
  @ApiProperty({
    nullable: true,
    description: 'An https: address; {version} stands for the version, {lang} for the language. Empty or null ' +
      'removes it.'
  })
  helpUrl!: string | null;
}
