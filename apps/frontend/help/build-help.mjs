/*
 * Builds the studio's help (#2524) from apps/frontend/help/<language>/*.md into dist/help/: a page per chapter and
 * language, one style sheet, the script of the search with its list of sections per language (#2575), and the
 * screenshots of each language, which the help scenes take (`npm run help-screenshots`). The frontend's build serves
 * dist/help under /help/. Fails on a heading without its id and on an unknown placeholder of the layout. A missing
 * screenshot is only reported: the scenes that take it need the studio running, and so its build. The help-files spec
 * fails on it.
 *
 * A heading of a chapter carries its id at its end, `## Eine Aufgabe öffnet zum Lesen {#read-only}`, the same in
 * every language: the studio opens a chapter at a section by it. The frontend's help-files spec checks that every
 * language has the same chapters with the same sections and screenshots.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Buffer } from 'node:buffer';
import { Marked } from 'marked';

// beside the sources: the Docker build leaves out the repository's scripts folder
const helpDir = import.meta.dirname;
const root = path.resolve(helpDir, '..', '..', '..');
const outDir = path.join(root, 'dist', 'help');

const { languages, labels } = JSON.parse(fs.readFileSync(path.join(helpDir, 'structure.json'), 'utf8'));
const layout = fs.readFileSync(path.join(helpDir, 'layout.html'), 'utf8');
const HEADING_ID = /\s*\{#([a-z0-9-]+)\}\s*$/;

/**
 * A query that changes with the file's content. nginx lets browsers keep images and style sheets for a year, and an
 * installation keeps its own nginx configuration through updates: a screenshot taken anew under its old name would
 * not reach them otherwise.
 */
function versionQuery(file) {
  return `?v=${crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0, 10)}`;
}

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * The size a screenshot is shown at: half its pixels, as the scenes take them at twice the resolution. Read from the
 * PNG's header, so that the page keeps its place while the image loads, and a narrow window can tell that it shrinks
 * the screenshot. Of an image that is no PNG the size stays unknown.
 */
function displaySize(file) {
  const header = fs.readFileSync(file).subarray(0, 24);
  if (header.length < 24 || !header.subarray(0, 8).equals(PNG_SIGNATURE)) return undefined;
  return { width: Math.round(header.readUInt32BE(16) / 2), height: Math.round(header.readUInt32BE(20) / 2) };
}

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function readPages(language) {
  const dir = path.join(helpDir, language);
  return fs.readdirSync(dir)
    .filter(file => file.endsWith('.md'))
    .map(file => {
      const source = fs.readFileSync(path.join(dir, file), 'utf8');
      const title = source.match(/^# (.+)$/m)?.[1]?.trim();
      if (!title) throw new Error(`help/${language}/${file} has no title (a line "# …")`);
      // the chapter list and the browser's tab show the title as it is written
      if (/[*_`[\]<>\\]/.test(title)) {
        throw new Error(`help/${language}/${file}: the title "${title}" is to be plain text`);
      }
      return { name: file.replace(/\.md$/, ''), source, title };
    });
}

/** The text a reader sees in inline tokens: links by their text, images left out. */
function inlineText(tokens = []) {
  return tokens.map(token => {
    if (token.type === 'image') return '';
    return token.tokens ? inlineText(token.tokens) : token.text ?? '';
  }).join('');
}

/** The text a reader sees in block tokens, without code blocks and HTML. */
function blockText(tokens = []) {
  return tokens.map(token => {
    switch (token.type) {
      case 'paragraph':
      case 'text':
        return token.tokens ? inlineText(token.tokens) : token.text;
      case 'list':
        return token.items.map(item => blockText(item.tokens)).join(' ');
      case 'table':
        return [token.header, ...token.rows].flat().map(cell => inlineText(cell.tokens)).join(' ');
      case 'blockquote':
        return blockText(token.tokens);
      default:
        return '';
    }
  }).join(' ');
}

/**
 * What the search finds of a page (#2575): one entry per section, a heading with its id, and one for the text before
 * the first heading, which belongs to the page itself. An entry holds the plain text a reader sees, without
 * screenshots and code; the page's title goes with each of its entries. The start page ends at its list of chapters,
 * the first heading without an id: what it lists, the search finds in the chapters themselves. In a chapter every
 * heading has its id.
 */
function searchEntries(page) {
  const plain = text => text.replace(/\s+/g, ' ').trim();
  const entries = [{ page: page.name, title: page.title, text: [] }];
  let listing = false;
  new Marked().lexer(page.source).forEach(token => {
    if (listing) return;
    if (token.type === 'heading' && token.depth > 1) {
      const section = HEADING_ID.exec(token.text)?.[1];
      listing = !section;
      if (listing) return;
      entries.push({
        page: page.name,
        title: page.title,
        section,
        heading: plain(inlineText(token.tokens).replace(HEADING_ID, '')),
        text: []
      });
    } else if (token.type !== 'heading') {
      entries[entries.length - 1].text.push(blockText([token]));
    }
  });
  return entries.map(entry => ({ ...entry, text: plain(entry.text.join(' ')) }));
}

function render(page, language, usedImages) {
  const isChapter = page.name !== 'index';
  const marked = new Marked({
    renderer: {
      // an image on a line of its own becomes a figure, which a paragraph must not hold
      paragraph({ tokens }) {
        const content = this.parser.parseInline(tokens);
        return tokens.length === 1 && tokens[0].type === 'image' ? `${content}\n` : `<p>${content}</p>\n`;
      },
      heading({ tokens, depth, text }) {
        const inline = this.parser.parseInline(tokens).replace(HEADING_ID, '');
        const id = HEADING_ID.exec(text)?.[1];
        if (isChapter && depth > 1 && !id) {
          throw new Error(`help/${language}/${page.name}.md: the heading "${text}" has no id ({#…} at its end)`);
        }
        return `<h${depth}${id ? ` id="${id}"` : ''}>${inline}</h${depth}>\n`;
      },
      image({ href, title, text }) {
        usedImages.add(href);
        const file = path.join(helpDir, 'img', language, href);
        const exists = fs.existsSync(file);
        const query = exists ? versionQuery(file) : '';
        const size = exists ? displaySize(file) : undefined;
        const sizeAttributes = size ? ` width="${size.width}" height="${size.height}"` : '';
        const caption = title ? `<figcaption>${escapeHtml(title)}</figcaption>` : '';
        return `<figure><img src="../img/${language}/${encodeURI(href)}${query}"${sizeAttributes} ` +
          `alt="${escapeHtml(text)}" loading="lazy">${caption}</figure>`;
      }
    }
  });
  return marked.parse(page.source);
}

function build() {
  fs.rmSync(outDir, { recursive: true, force: true });
  const styleSheet = `../help.css${versionQuery(path.join(helpDir, 'help.css'))}`;
  const searchScript = `../search.js${versionQuery(path.join(helpDir, 'search.js'))}`;
  let imageCount = 0;

  languages.forEach(language => {
    const pages = readPages(language);
    const usedImages = new Set();
    // the studio's order of texts (rules.md, Sorting): as compareText in libs/shared-code orders, which node cannot
    // import here, without TypeScript
    const collator = new Intl.Collator('de', { numeric: true });
    const compareText = (a, b) => {
      const collated = collator.compare(a, b);
      if (collated !== 0 || a === b) return collated;
      return a < b ? -1 : 1;
    };
    const chapters = pages
      .filter(page => page.name !== 'index')
      .sort((a, b) => compareText(a.title, b.title));
    fs.mkdirSync(path.join(outDir, language), { recursive: true });
    // the chapters in the order of the list of chapters, as the search ranks what it finds alike, and the start page
    // after them: it leads to the chapters
    const searchIndex = path.join(outDir, language, 'search.json');
    const startPage = pages.filter(page => page.name === 'index');
    fs.writeFileSync(searchIndex, JSON.stringify([...chapters, ...startPage].flatMap(searchEntries)));
    const searchIndexAddress = `search.json${versionQuery(searchIndex)}`;
    pages.forEach(page => {
      const nav = chapters
        .map(chapter => {
          const current = chapter.name === page.name ? ' aria-current="page"' : '';
          return `      <li><a href="${chapter.name}.html"${current}>${escapeHtml(chapter.title)}</a></li>`;
        })
        .join('\n');
      const otherLanguages = languages
        .filter(other => other !== language)
        .map(other => `<a href="../${other}/${page.name}.html" hreflang="${other}" lang="${other}">` +
          `${escapeHtml(labels[other].language)}</a>`)
        .join(' ');
      const replacements = {
        LANG: language,
        PAGE: escapeHtml(page.name),
        STYLE_SHEET: styleSheet,
        // the start page bears the help's own title
        TITLE: escapeHtml(page.name === 'index' ? labels[language].help : `${page.title} – ${labels[language].help}`),
        HELP_TITLE: escapeHtml(labels[language].help),
        LANGUAGES: otherLanguages,
        NAV_LABEL: escapeHtml(labels[language].chapters),
        ZOOM_LABEL: escapeHtml(labels[language].zoom),
        SEARCH_LABEL: escapeHtml(labels[language].search),
        NO_RESULTS: escapeHtml(labels[language].noResults),
        SEARCH_INDEX: searchIndexAddress,
        SEARCH_SCRIPT: searchScript,
        NAV: nav,
        CONTENT: render(page, language, usedImages)
      };
      const html = layout.replace(/%%([A-Z_]+)%%/g, (match, key) => {
        if (!(key in replacements)) throw new Error(`help/layout.html: unknown placeholder ${match}`);
        return replacements[key];
      });
      fs.writeFileSync(path.join(outDir, language, `${page.name}.html`), html);
    });

    const imageDir = path.join(helpDir, 'img', language);
    const [present, missing] = [...usedImages].reduce(
      ([found, lacking], image) => (fs.existsSync(path.join(imageDir, image)) ?
        [[...found, image], lacking] : [found, [...lacking, image]]),
      [[], []]
    );
    if (missing.length) {
      console.warn(`Screenshots missing in apps/frontend/help/img/${language}: ${missing.join(', ')}. ` +
        'Take them with `npm run help-screenshots`.');
    }
    fs.mkdirSync(path.join(outDir, 'img', language), { recursive: true });
    present.forEach(image => fs.copyFileSync(path.join(imageDir, image), path.join(outDir, 'img', language, image)));
    imageCount += present.length;
  });

  fs.copyFileSync(path.join(helpDir, 'help.css'), path.join(outDir, 'help.css'));
  fs.copyFileSync(path.join(helpDir, 'search.js'), path.join(outDir, 'search.js'));
  console.log(`Help: ${languages.length} languages, ${imageCount} screenshots → dist/help`);
}

build();
