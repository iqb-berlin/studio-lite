import { createMock } from '@golevelup/ts-jest';
import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { ModuleNamePipe } from './module-name.pipe';

describe('ModuleNamePipe', () => {
  const pipe = new ModuleNamePipe();
  const module = (key: string, name: string, version: string) => new VeronaModuleClass({
    key, sortKey: key, metadata: createMock<VeronaModuleMetadataDto>({ name, version })
  });
  const editors = {
    'iqb-editor-aspect@2.4': module('iqb-editor-aspect@2.4', 'Aspect-Editor', '2.4.1')
  };

  it.each([
    ['the module installed under the key', 'iqb-editor-aspect@2.4', 'Aspect-Editor 2.4.1'],
    ['the later minor version standing in for it', 'iqb-editor-aspect@2.3', 'Aspect-Editor 2.4.1'],
    ['the key, when no module stands in', 'iqb-editor-other@1.0', 'iqb-editor-other@1.0'],
    ['nothing, without a key', '', '']
  ])('should name %s', (_, key, name) => {
    expect(pipe.transform(key, editors)).toBe(name);
  });
});
