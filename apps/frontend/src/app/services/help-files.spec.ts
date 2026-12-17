import { existsSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { DEFAULT_UI_LANGUAGE, UI_LANGUAGES } from '@studio-lite/shared-code';
import { HELP_PAGE_BY_PLACE, HELP_PAGES_OPENED } from '../models/help-sections';

/**
 * The sources of the help (#2524) against the language list: every language has the same chapters, each with the
 * same sections in the same order and the same screenshots. The studio opens a chapter at a section by its id, the
 * same in every language, and the scenes take every screenshot in every language.
 *
 * Failing here after changing a chapter: change it in every language (rules.md, *Help*). Failing at a screenshot:
 * take it with `npm run help-screenshots`, or delete the one no chapter shows any more.
 */
describe('help files', () => {
  const directory = join(__dirname, '../../../help');
  const imageDirectory = join(directory, 'img');
  const offered = UI_LANGUAGES.map(language => language.code);
  // a hidden directory is no language: an editor or a tool may leave one
  const subdirectories = (path: string): string[] => readdirSync(path, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('.'))
    .map(entry => entry.name);
  const pages = (code: string): string[] => readdirSync(join(directory, code))
    .filter(file => file.endsWith('.md'))
    .map(file => file.replace(/\.md$/, ''));
  // fenced code is left out: a line of it may look like a heading or an image
  const read = (code: string, page: string): string => readFileSync(join(directory, code, `${page}.md`), 'utf8')
    .replace(/^```[\s\S]*?^```/gm, '');
  const sectionIds = (source: string): string[] => [...source.matchAll(/^#{2,6} .*\{#([a-z0-9-]+)\}\s*$/gm)]
    .map(match => match[1]);
  const headingsWithoutId = (source: string): string[] => [...source.matchAll(/^#{2,6} (.*)$/gm)]
    .map(match => match[1])
    .filter(heading => !/\{#[a-z0-9-]+\}\s*$/.test(heading));
  const images = (source: string): string[] => [...source.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)]
    .map(match => match[1]);
  // the links within the help, to a page with the section if they name one; a link to a section alone stays on its
  // page. A link of any other form than `page.html#section`, as `./page.html`, `page.htm` or `#Section`, leads
  // nowhere: it is kept with `page` empty. Links with a scheme (`https:`, `mailto:`) lead out of the help.
  const pageLinks = (source: string, page: string): { page: string; section?: string; target: string }[] => [
    ...source.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]*)/g)
  ]
    .map(match => match[1])
    .filter(target => !/^[a-z][a-z0-9+.-]*:/i.test(target))
    .map(target => {
      const form = /^(?:([a-z0-9-]+)\.html)?(?:#([a-z0-9-]+))?$/.exec(target);
      return form && (form[1] || form[2]) ?
        { page: form[1] ?? page, section: form[2], target } :
        { page: '', target };
    });

  it('should have the sources and the screenshots of every language offered, and offer every language', () => {
    const structure = JSON.parse(readFileSync(join(directory, 'structure.json'), 'utf8'));

    expect(subdirectories(directory).filter(name => name !== 'img').sort()).toEqual([...offered].sort());
    expect(subdirectories(imageDirectory).sort()).toEqual([...offered].sort());
    expect([...structure.languages].sort()).toEqual([...offered].sort());
    expect(Object.keys(structure.labels).sort()).toEqual([...offered].sort());
    expect(structure.languages[0]).toBe(DEFAULT_UI_LANGUAGE);
  });

  offered.forEach(code => {
    it(`should give every section of the chapters in ${code} an id once, and link only to what exists`, () => {
      const broken = pages(code).flatMap(page => {
        const source = read(code, page);
        const ids = sectionIds(source);
        return [
          ...(page === 'index' ? [] : headingsWithoutId(source).map(heading => `${page}: no id at "${heading}"`)),
          ...ids.filter((id, i) => ids.indexOf(id) !== i).map(id => `${page}: #${id} twice`),
          ...pageLinks(source, page)
            .filter(link => !pages(code).includes(link.page) ||
              (link.section && !sectionIds(read(code, link.page)).includes(link.section)))
            .map(link => `${page}: link to ${link.target}`)
        ];
      });

      expect(broken).toEqual([]);
    });

    // in a review the window shows this chapter alone (#2524): a link to another page would leave it, and one to a
    // section that names its page would lose the address's `?alone`
    it(`should link the chapter on reviewing in ${code} only to its own sections, by their ids alone`, () => {
      const chapter = read(code, HELP_PAGE_BY_PLACE.review.replace(/\.html$/, ''));
      // inline links, reference definitions and links written in HTML
      const links = [
        ...chapter.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]*)/g),
        ...chapter.matchAll(/^\s*\[[^\]]+\]:\s*(\S+)/gm),
        ...chapter.matchAll(/href="([^"]*)"/g)
      ].map(match => match[1]);

      expect(links.filter(href => !href.startsWith('#'))).toEqual([]);
    });

    // the studio opens the help at these, in every language (#2525)
    it(`should have in ${code} every page and section the studio opens the help at`, () => {
      const missing = HELP_PAGES_OPENED.filter(target => {
        const [page, section] = target.replace(/\.html/, '').split('#');
        return !pages(code).includes(page) ||
          (section !== undefined && !sectionIds(read(code, page)).includes(section));
      });

      expect(HELP_PAGES_OPENED.length).toBeGreaterThan(0);
      expect(missing).toEqual([]);
    });

    it(`should have every screenshot the chapters in ${code} show, and no other`, () => {
      const shown = new Set(pages(code).flatMap(page => images(read(code, page))));
      const files = readdirSync(join(imageDirectory, code)).filter(file => !file.startsWith('.'));

      expect([...shown].filter(image => !existsSync(join(imageDirectory, code, image)))).toEqual([]);
      expect(files.filter(file => !shown.has(file))).toEqual([]);
    });
  });

  offered
    .filter(code => code !== DEFAULT_UI_LANGUAGE)
    .forEach(code => {
      it(`should have the German chapters in ${code}, with the same sections and screenshots in the same order`, () => {
        const outline = (language: string) => Object.fromEntries(pages(language).sort().map(page => {
          const source = read(language, page);
          return [page, { sections: sectionIds(source), images: images(source) }];
        }));

        expect(outline(code)).toEqual(outline(DEFAULT_UI_LANGUAGE));
      });
    });
});
