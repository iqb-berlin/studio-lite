import type { VeronaModuleInListDto } from '@studio-lite-lib/api-dto';

// The address of a module's help belongs to the module, not to one file of it (#2526): installing the same key again
// keeps it, and a new minor version, which has a key of its own, takes it from the highest version installed, also
// where that has none.
describe('The address of a Verona module\'s help (#2526)', () => {
  const module = 'verona-test-player-2.0.0.html';
  const address = 'https://example.org/help/{version}/{lang}/';
  let token = '';

  const helpUrlOf = (key: string) => cy.getModulesAPI(token).then(resp => {
    expect(resp.status, 'module list').to.equal(200);
    return (resp.body as VeronaModuleInListDto[]).find(m => m.key === key)?.helpUrl ?? null;
  });

  before(() => {
    cy.addFirstUserAPI(Cypress.expose('username'), Cypress.expose('password')).then(init => {
      expect(init.status, 'first user').to.equal(201);
      token = init.body.accessToken;
    });
  });

  afterEach(() => {
    cy.deleteModulesAPI(['verona-test-player@2.0', 'verona-test-player@2.1', 'verona-test-player@2.2'], token)
      .its('status').should('equal', 200);
  });

  it('should keep the address for the same key and hand it on to a new minor version', () => {
    cy.addModuleVersionAPI(module, '2.0.0', token).its('status').should('equal', 201);
    cy.setModuleHelpUrlAPI('verona-test-player@2.0', ` ${address} `, token).its('status').should('equal', 200);
    helpUrlOf('verona-test-player@2.0').should('equal', address);

    cy.addModuleVersionAPI(module, '2.0.1', token).its('status').should('equal', 201);
    helpUrlOf('verona-test-player@2.0').should('equal', address);

    cy.addModuleVersionAPI(module, '2.1.0', token).its('status').should('equal', 201);
    helpUrlOf('verona-test-player@2.1').should('equal', address);

    cy.setModuleHelpUrlAPI('verona-test-player@2.1', '', token).its('status').should('equal', 200);
    helpUrlOf('verona-test-player@2.1').should('equal', null);

    // removed from the highest version, the address does not come back from a lower one
    cy.addModuleVersionAPI(module, '2.2.0', token).its('status').should('equal', 201);
    helpUrlOf('verona-test-player@2.2').should('equal', null);
  });

  it('should refuse an address that is no https: one, and a module that is not installed', () => {
    cy.addModuleVersionAPI(module, '2.0.0', token).its('status').should('equal', 201);

    cy.setModuleHelpUrlAPI('verona-test-player@2.0', 'http://example.org/help/', token)
      .its('status').should('equal', 406);
    cy.setModuleHelpUrlAPI('verona-test-player@9.9', address, token).its('status').should('equal', 404);
    helpUrlOf('verona-test-player@2.0').should('equal', null);
  });
});
