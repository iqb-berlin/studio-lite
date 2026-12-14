import { Pipe, PipeTransform } from '@angular/core';
import { VeronaModuleFactory } from '@studio-lite/shared-code';
import { VeronaModuleClass } from '../../../models/verona-module.class';

/**
 * The name and version of the module a key names, as the workspace's settings store it: the one installed
 * under the key, or the later minor version that stands in for it. A key with neither stays as it is, and
 * no key gives an empty text. The modules are an argument so that a list loaded later names them anew.
 */
@Pipe({
  name: 'moduleName',
  standalone: true
})
export class ModuleNamePipe implements PipeTransform {
  // eslint-disable-next-line class-methods-use-this
  transform(key: string | undefined, modules: Record<string, VeronaModuleClass>): string {
    if (!key) return '';
    const match = VeronaModuleFactory.isValid(key, Object.keys(modules));
    if (match === false) return key;
    return modules[match === true ? key : match].nameAndVersion;
  }
}
