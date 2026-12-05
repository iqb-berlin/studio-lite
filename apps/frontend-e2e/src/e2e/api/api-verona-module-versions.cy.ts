import type { VeronaModuleInListDto } from '@studio-lite-lib/api-dto';

// Every patch version of a minor version is installed under one key, here verona-test-player@2.0. The
// highest of them stays, in whatever order the files arrive; uploaded together they ended in 500s and in
// whichever version was written last (#2268).
describe('Patch versions of a Verona module (#2268)', () => {
  const module = 'verona-test-player-2.0.0.html';
  const key = 'verona-test-player@2.0';
  let token = '';

  const expectInstalled = (version: string) => cy.getModulesAPI(token).then(resp => {
    expect(resp.status, 'module list').to.equal(200);
    const installed = (resp.body as VeronaModuleInListDto[]).filter(m => m.key === key);
    expect(installed.map(m => m.metadata.version), `installed under ${key}`).to.deep.equal([version]);
  });

  before(() => {
    cy.addFirstUserAPI(Cypress.expose('username'), Cypress.expose('password')).then(init => {
      expect(init.status, 'first user').to.equal(201);
      token = init.body.accessToken;
    });
  });

  afterEach(() => {
    cy.deleteModulesAPI([key], token).its('status').should('equal', 200);
  });

  it('should replace a module by a higher patch version and keep it against a lower one', () => {
    cy.addModuleVersionAPI(module, '2.0.0', token).its('status').should('equal', 201);
    cy.addModuleVersionAPI(module, '2.0.10', token).its('status').should('equal', 201);
    cy.addModuleVersionAPI(module, '2.0.9', token).then(resp => {
      expect(resp.status, '2.0.9 after 2.0.10').to.equal(409);
      expect(resp.body.custom.installedVersion).to.equal('2.0.10');
    });
    expectInstalled('2.0.10');
  });

  it('should keep the highest of the patch versions uploaded at once', () => {
    const versions = ['2.0.3', '2.0.9', '2.0.0', '2.0.6', '2.0.1', '2.0.8', '2.0.4', '2.0.2', '2.0.7', '2.0.5'];
    cy.addModuleVersionsAtOnceAPI(module, versions, token).then(statuses => {
      statuses.forEach((status, i) => {
        expect([201, 409], versions[i]).to.include(status);
      });
    });
    expectInstalled('2.0.9');
  });
});
