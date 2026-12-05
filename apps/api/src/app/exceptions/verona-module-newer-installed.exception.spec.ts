import { VeronaModuleNewerInstalledException } from './verona-module-newer-installed.exception';

describe('VeronaModuleNewerInstalledException', () => {
  // the upload window reads the installed version from the answer (#2268)
  it('should answer 409 with the installed version', () => {
    const exception = new VeronaModuleNewerInstalledException('iqb-player-aspect@3.1', '3.1.2', '3.1.9');
    expect(exception.getStatus()).toBe(409);
    expect(exception.getResponse()).toEqual({
      id: 'iqb-player-aspect@3.1',
      controller: 'verona-modules',
      method: 'POST',
      description: 'Verona module iqb-player-aspect@3.1: version 3.1.9 is installed, 3.1.2 is older',
      installedVersion: '3.1.9'
    });
  });
});
