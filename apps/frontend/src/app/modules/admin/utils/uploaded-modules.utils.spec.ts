import { VeronaModuleMetadataDto } from '@studio-lite-lib/api-dto';
import { VeronaModuleClass } from '../../../models/verona-module.class';
import { moduleDates, uploadedModules } from './uploaded-modules.utils';

describe('uploadedModules (#2526)', () => {
  const module = (key: string, name: string, fileDateTime: number) => new VeronaModuleClass({
    key,
    sortKey: key,
    metadata: { name, version: '1.0.0' } as VeronaModuleMetadataDto,
    fileDateTime
  });

  it('should give the modules new on the page and those stored again, by name, and none other', () => {
    const before = moduleDates([module('kept@1.0', 'Kept', 100), module('again@1.0', 'again', 100),
      module('gone@1.0', 'Gone', 100)]);

    const uploaded = uploadedModules(before, [module('kept@1.0', 'Kept', 100), module('new@2.0', 'New', 300),
      module('again@1.0', 'again', 200)]);

    expect(uploaded.map(found => found.key)).toEqual(['again@1.0', 'new@2.0']);
  });
});
