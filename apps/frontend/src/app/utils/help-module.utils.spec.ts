import { DefaultUrlSerializer, UrlTree } from '@angular/router';
import {
  addressInWorkspace, helpModuleFor, InstalledModuleKeys, shownTab
} from './help-module.utils';

describe('help module utils (#2526)', () => {
  describe('shownTab', () => {
    const tree = (url: string): UrlTree => new DefaultUrlSerializer().parse(url);

    it.each([
      ['/a/5/12/editor', 'editor'],
      ['/a/5/12/(schemer//secondary:preview)', 'schemer'],
      ['/a/5', '5'],
      ['/', '']
    ])('should read %s as %s', (url, tab) => {
      expect(shownTab(tree(url))).toBe(tab);
    });
  });

  describe('addressInWorkspace', () => {
    it.each([
      ['/a/5/reports/metadata?view=diagram', 'reports/metadata'],
      ['/en/a/5/reviews', 'reviews'],
      ['/a/5/12/(editor//secondary:preview)', '12'],
      ['/a/5', ''],
      ['/admin/settings', '']
    ])('should read %s as "%s"', (url, address) => {
      expect(addressInWorkspace(new DefaultUrlSerializer().parse(url))).toBe(address);
    });
  });

  describe('helpModuleFor', () => {
    const installed: InstalledModuleKeys = {
      editors: ['editor-a@1.0', 'editor-b@2.3'],
      players: ['player-a@1.4'],
      schemers: ['schemer-a@2.0'],
      widgets: ['widget-a@1.0']
    };
    const workspace = {
      defaultEditor: 'editor-b@2.1', defaultPlayer: 'player-a@1.4', defaultSchemer: 'schemer-a@2.0'
    };

    it.each([
      ['schemer', 'schemer-a@2.0'],
      ['preview', 'player-a@1.4'],
      ['editor', 'editor-b@2.3'],
      ['properties', 'editor-b@2.3']
    ])('should offer in a workspace on the tab %s the module its settings name', (tab, key) => {
      expect(helpModuleFor(installed, workspace, tab, 'widget-a@1.0')).toBe(key);
    });

    it('should offer the module chosen last where the setting names none installed', () => {
      expect(helpModuleFor(installed, { defaultEditor: 'editor-c@1.0' }, 'editor', 'widget-a@1.0'))
        .toBe('widget-a@1.0');
    });

    it('should offer the module chosen last outside a workspace', () => {
      expect(helpModuleFor(installed, null, '', 'player-a@1.4')).toBe('player-a@1.4');
    });

    it('should offer the first editor when the module chosen last is no longer installed', () => {
      expect(helpModuleFor(installed, null, '', 'player-a@0.9')).toBe('editor-a@1.0');
    });

    it('should offer the first module of any kind without an editor, and none without any module', () => {
      expect(helpModuleFor({ ...installed, editors: [] }, null, '', null)).toBe('player-a@1.4');
      expect(helpModuleFor({
        editors: [], players: [], schemers: [], widgets: []
      }, null, '', null)).toBe('');
    });
  });
});
