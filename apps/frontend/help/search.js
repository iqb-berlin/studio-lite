/*
 * The search over all chapters of the studio's help and its start page (#2575), in the help's own pages: in the
 * studio's help window, in a tab of its own and wherever else the pages are opened. The build writes a list of their
 * sections per language (`search.json`, build-help.mjs), which a page loads when it is first searched and searches
 * itself.
 *
 * A section is found when every word typed, of two characters or more, stands in its text, its heading or its
 * chapter's title, in capitals or not, also as part of a word, and at least one of them in the section itself: a word
 * found in the title alone finds the chapter, not each of its sections. Hits whose heading, or the chapter's title
 * for the chapter itself, holds more of the words come first, among them those whose chapter's title holds more, then
 * the order of the list: the chapters as their list orders them, the start page last.
 *
 * Under Node, as in its spec, the script hands out what it finds and how; in a page it connects the search field.
 */

// a script of its own, beside the layout's: what it names stays in here
(() => {
  /** A shorter word finds nearly every section: it is left out of the query. */
  const MIN_WORD_LENGTH = 2;
  /** The characters of text a hit shows before the first word found, and in all. */
  const SNIPPET_BEFORE = 60;
  const SNIPPET_LENGTH = 180;

  /** The words of a query, in lower case, without those too short to search for. */
  function queryWords(query) {
    return query.toLowerCase().split(/\s+/).filter(word => word.length >= MIN_WORD_LENGTH);
  }

  /**
   * Where the words stand in a text, as ranges [from, to), sorted and merged where they overlap: "sperr" and "sperre"
   * mark one stretch.
   */
  function wordRanges(text, words) {
    const lower = text.toLowerCase();
    // a few letters change their length in lower case, as "İ": places found in such a text would miss the original
    if (lower.length !== text.length) return [];
    // the pieces between the places a word stands: each but the last ends where it begins
    const ranges = words.flatMap(word => lower.split(word).slice(0, -1).reduce((found, piece) => {
      const from = (found.length ? found[found.length - 1][1] : 0) + piece.length;
      return [...found, [from, from + word.length]];
    }, [])).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    return ranges.reduce((merged, range) => {
      const last = merged[merged.length - 1];
      if (last && range[0] <= last[1]) {
        last[1] = Math.max(last[1], range[1]);
      } else {
        merged.push([...range]);
      }
      return merged;
    }, []);
  }

  /**
   * A stretch of a section's text around the first word found in it, as parts that are marked as found or not. Cut at
   * spaces and marked with "…" where the text goes on. Without a word in the text, as where only the heading holds
   * them, the stretch begins with the text.
   */
  function snippet(text, words) {
    const first = wordRanges(text, words)[0];
    let start = first ? Math.max(0, first[0] - SNIPPET_BEFORE) : 0;
    if (start > 0) {
      const space = text.indexOf(' ', start);
      start = space >= 0 && (!first || space < first[0]) ? space + 1 : start;
    }
    let end = Math.min(text.length, start + SNIPPET_LENGTH);
    if (end < text.length) {
      const space = text.lastIndexOf(' ', end);
      end = space > start && (!first || space >= first[1]) ? space : end;
    }
    const stretch = text.slice(start, end);
    const parts = [];
    let at = 0;
    wordRanges(stretch, words).forEach(([from, to]) => {
      if (from > at) parts.push({ text: stretch.slice(at, from), found: false });
      parts.push({ text: stretch.slice(from, to), found: true });
      at = to;
    });
    if (at < stretch.length) parts.push({ text: stretch.slice(at), found: false });
    if (start > 0) parts.unshift({ text: '…', found: false });
    if (end < text.length) parts.push({ text: '…', found: false });
    return parts;
  }

  /**
   * The sections a query finds, in the order they are shown, each with the stretch of its text to show. Nothing for a
   * query without a word of two characters or more.
   */
  function findSections(entries, query) {
    const words = queryWords(query);
    if (!words.length) return [];
    return entries
      .map((entry, index) => {
        const title = entry.title.toLowerCase();
        // a section's own heading, the chapter's title for the text before the first section
        const heading = entry.section ? (entry.heading ?? '').toLowerCase() : title;
        const own = `${heading} ${entry.text.toLowerCase()}`;
        const found = words.every(word => own.includes(word) || title.includes(word)) &&
          words.some(word => own.includes(word));
        const inHeading = words.filter(word => heading.includes(word)).length;
        const inTitle = words.filter(word => title.includes(word)).length;
        return { entry, index, found, inHeading, inTitle };
      })
      .filter(candidate => candidate.found)
      .sort((a, b) => b.inHeading - a.inHeading || b.inTitle - a.inTitle || a.index - b.index)
      .map(({ entry }) => ({ ...entry, snippet: snippet(entry.text, words) }));
  }

  /** The address of a section found, relative to the page searched in: the chapter, at the section if it is one. */
  function sectionAddress(entry) {
    return entry.section ? `${entry.page}.html#${entry.section}` : `${entry.page}.html`;
  }

  /**
   * Connects the search field of a page. The list of hits stands in the place of the chapters and the text while the
   * field holds a query, and Enter opens the first hit. A hit is a link like the others of the help, which the layout
   * follows in the studio's frame without a step in the browser's history.
   */
  function connectSearch(document) {
    const form = document.querySelector('header .search');
    if (!form) return;
    const field = form.querySelector('.search-field');
    const results = document.querySelector('.search-results');
    const page = document.querySelector('.page');
    let loading;
    // a list that could not be loaded is null, and asked for again with the next input
    const load = () => {
      loading ??= fetch(form.dataset.index)
        .then(response => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
        .catch(() => {
          loading = undefined;
          return null;
        });
      return loading;
    };

    const hitItem = hit => {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = sectionAddress(hit);
      link.textContent = hit.heading ? `${hit.title} › ${hit.heading}` : hit.title;
      item.append(link);
      // a section that only heads others has no text of its own
      if (!hit.snippet.length) return item;
      const text = document.createElement('p');
      hit.snippet.forEach(part => {
        if (part.found) {
          const mark = document.createElement('mark');
          mark.textContent = part.text;
          text.append(mark);
        } else {
          text.append(part.text);
        }
      });
      item.append(text);
      return item;
    };

    const showPage = () => {
      results.replaceChildren();
      results.hidden = true;
      page.hidden = false;
    };

    const show = async () => {
      const query = field.value;
      if (!queryWords(query).length) {
        showPage();
        return;
      }
      const entries = await load();
      // a later input is shown instead
      if (field.value !== query) return;
      // without its list the search cannot say that nothing was found
      if (!entries) {
        showPage();
        return;
      }
      const hits = findSections(entries, query);
      if (hits.length) {
        const list = document.createElement('ol');
        list.append(...hits.map(hitItem));
        results.replaceChildren(list);
      } else {
        const none = document.createElement('p');
        none.className = 'search-none';
        none.textContent = form.dataset.noResults;
        results.replaceChildren(none);
      }
      results.hidden = false;
      page.hidden = true;
    };

    field.addEventListener('focus', load, { once: true });
    field.addEventListener('input', show);
    // A hit on the page shown only moves within it, which loads nothing: the page comes back in place of the hits
    // before the link is followed.
    results.addEventListener('click', event => {
      // a link opened in another tab leaves this one as it is
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (event.target.closest('a[href]')?.pathname !== location.pathname) return;
      field.value = '';
      showPage();
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const query = field.value;
      // the first search of a page waits for the list of sections, and its hits are shown only then
      await show();
      if (field.value === query) results.querySelector('a')?.click();
    });
  }

  if (typeof module !== 'undefined') {
    module.exports = { findSections, sectionAddress };
  } else {
    connectSearch(document);
  }
})();
