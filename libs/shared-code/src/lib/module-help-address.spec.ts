import { isModuleHelpAddress, MODULE_HELP_ADDRESS_MAX_LENGTH, moduleHelpAddress } from './module-help-address';

// put together, so that ESLint does not take it for a script URL of the test itself
const SCRIPT_ADDRESS = ['javascript', 'alert(1)'].join(':');

describe('moduleHelpAddress', () => {
  it('puts the version and the language in', () => {
    expect(moduleHelpAddress(' https://example.org/help/{version}/{lang}/ ', '3.2.1', 'de'))
      .toBe('https://example.org/help/3.2.1/de/');
  });

  it('puts them in URL-encoded, so that they cannot leave their place in the path', () => {
    expect(moduleHelpAddress('https://example.org/help/{version}/', '1.0.0/../../x?y#z', 'de'))
      .toBe('https://example.org/help/1.0.0%2F..%2F..%2Fx%3Fy%23z/');
  });

  it.each([
    ['an http: address', 'http://example.org/help/'],
    ['a javascript: address', SCRIPT_ADDRESS],
    ['a data: address', 'data:text/html,<p>x</p>'],
    ['a relative address', '/help/{lang}/'],
    ['no address', 'help me'],
    ['an empty one', '   '],
    ['one that is too long', `https://example.org/${'a'.repeat(MODULE_HELP_ADDRESS_MAX_LENGTH)}`]
  ])('gives none for %s', (_, template) => {
    expect(moduleHelpAddress(template, '1.0.0', 'de')).toBeNull();
    expect(isModuleHelpAddress(template)).toBe(false);
  });

  it('takes an https: address', () => {
    expect(isModuleHelpAddress('https://iqb-berlin.github.io/verona-modules-aspect/help/{version}/{lang}/')).toBe(true);
  });
});
