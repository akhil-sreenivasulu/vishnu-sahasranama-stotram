import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const rawDir = path.join(rootDir, 'raw');
const dataDir = path.join(rootDir, 'data');

const SECTION_CONFIG = [
  {
    slug: 'poorva-peetika',
    title: 'Poorva Peetika',
    summary:
      'Invocation, opening questions, and meditation verses that prepare the mind before the Sahasranama proper begins.',
    groups: [
      { slug: 'meditation-on-vishnu', title: 'Meditation on Vishnu', file: 'vishnu_invo.html', mode: 'meaning' },
      { slug: 'dhyanam', title: 'Dhyanam', file: 'vishnu_dhyanam.html', mode: 'meaning' },
    ],
  },
  {
    slug: 'main-stotram',
    title: 'Main Stotram',
    summary:
      'The central Vishnu Sahasranama sequence, presented one shloka at a time with the associated name-by-name meanings from the source text.',
    groups: [
      { slug: 'slokas-1-36', title: 'Slokas 1-36', file: 'vishnu_1.html', mode: 'names' },
      { slug: 'slokas-37-72', title: 'Slokas 37-72', file: 'vishnu_2.html', mode: 'names' },
      { slug: 'slokas-73-108', title: 'Slokas 73-108', file: 'vishnu_3.html', mode: 'names' },
    ],
  },
  {
    slug: 'uttara-peetika',
    title: 'Uttara Peetika',
    summary:
      'The concluding portion and phalashruti, describing the benefits, reflections, and closing verses traditionally recited after the Sahasranama.',
    groups: [
      { slug: 'phalasruthi', title: 'Phalasruthi', file: 'vishnu_phala.html', mode: 'meaning' },
    ],
  },
];

const ENTITY_MAP = {
  '&nbsp;': ' ',
  '&ndash;': '-',
  '&mdash;': '-',
  '&rsquo;': "'",
  '&lsquo;': "'",
  '&ldquo;': '"',
  '&rdquo;': '"',
  '&hellip;': '...',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
};

function decodeHtml(text) {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&(nbsp|ndash|mdash|rsquo|lsquo|ldquo|rdquo|hellip|amp|lt|gt);/g, (entity) => ENTITY_MAP[entity] ?? entity);
}

function cleanInlineHtml(html) {
  return decodeHtml(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/\u00a0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
  );
}

function extractPrintPage(html) {
  const match = html.match(/<div class="rightcontent random_pg span8" id="PrintPg">([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/i);
  if (!match) {
    throw new Error('Could not locate PrintPg content block');
  }

  return match[1].replace(/<\/li>\s*<ol class="VishnuNames"/gi, '</p><ol class="VishnuNames"');
}

function extractTitle(block) {
  const match = block.match(/<h3>([\s\S]*?)<\/h3>/i);
  return match ? cleanInlineHtml(match[1]) : 'Untitled';
}

function extractBlocks(block) {
  const blocks = [];
  const regex = /<(p|ol)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  let match;

  while ((match = regex.exec(block))) {
    const [, tag, attrs, inner] = match;
    const classMatch = attrs.match(/class="([^"]+)"/i);
    blocks.push({
      tag,
      className: classMatch ? classMatch[1] : '',
      inner,
    });
  }

  return blocks;
}

function parseList(html) {
  return [...html.matchAll(/<li>([\s\S]*?)<\/li>/gi)]
    .map((match) => cleanInlineHtml(match[1]))
    .filter(Boolean);
}

function parseVerseNumber(transliteration) {
  const matches = [...transliteration.matchAll(/\((\d+)\)/g)];
  if (matches.length === 0) return null;
  return Number.parseInt(matches[matches.length - 1][1], 10);
}

function parsePage({ title, mode, html }) {
  const printPage = extractPrintPage(html);
  const blocks = extractBlocks(printPage);
  const verses = [];

  for (let index = 0; index < blocks.length; index += 1) {
    const current = blocks[index];
    if (current.tag !== 'p' || !current.className.includes('nirmalaVishnu')) continue;

    const transliterationBlock = blocks[index + 1];
    if (!transliterationBlock || transliterationBlock.tag !== 'p' || !transliterationBlock.className.includes('VishnuT')) {
      continue;
    }

    const verse = {
      sourceTitle: title,
      sanskrit: cleanInlineHtml(current.inner),
      transliteration: cleanInlineHtml(transliterationBlock.inner),
      localNumber: parseVerseNumber(cleanInlineHtml(transliterationBlock.inner)),
      meaning: '',
      names: [],
    };

    const nextBlock = blocks[index + 2];
    if (mode === 'names' && nextBlock?.tag === 'ol' && nextBlock.className.includes('VishnuName')) {
      verse.names = parseList(nextBlock.inner);
      index += 2;
    } else if (nextBlock?.tag === 'p' && nextBlock.className.includes('VishnuT')) {
      verse.meaning = cleanInlineHtml(nextBlock.inner);
      index += 2;
    } else {
      index += 1;
    }

    verses.push(verse);
  }

  return verses;
}

async function build() {
  const sections = [];
  const entries = [];
  let sequence = 1;

  for (const sectionConfig of SECTION_CONFIG) {
    const sectionGroups = [];
    let sectionCount = 0;

    for (const groupConfig of sectionConfig.groups) {
      const filePath = path.join(rawDir, groupConfig.file);
      const html = await fs.readFile(filePath, 'utf8');
      const pageTitle = extractTitle(extractPrintPage(html));
      const verses = parsePage({ title: pageTitle, mode: groupConfig.mode, html }).map((verse, index) => {
        const entry = {
          id: `${groupConfig.slug}-${index + 1}`,
          sequence,
          sectionSlug: sectionConfig.slug,
          sectionTitle: sectionConfig.title,
          groupSlug: groupConfig.slug,
          groupTitle: groupConfig.title,
          pageTitle,
          localNumber: verse.localNumber ?? index + 1,
          sanskrit: verse.sanskrit,
          transliteration: verse.transliteration,
          meaning: verse.meaning,
          names: verse.names,
        };

        sequence += 1;
        entries.push(entry);
        return entry;
      });

      sectionGroups.push({
        slug: groupConfig.slug,
        title: groupConfig.title,
        pageTitle,
        verseCount: verses.length,
      });
      sectionCount += verses.length;
    }

    sections.push({
      slug: sectionConfig.slug,
      title: sectionConfig.title,
      summary: sectionConfig.summary,
      verseCount: sectionCount,
      groups: sectionGroups,
    });
  }

  const output = {
    title: 'Vishnu Sahasranama Stotram',
    subtitle: 'Poorva Peetika, main Sahasranama, and Uttara Peetika in a shloka-by-shloka reader',
    totalEntries: entries.length,
    sections,
    entries,
  };

  await fs.mkdir(dataDir, { recursive: true });
  await fs.writeFile(path.join(dataDir, 'vishnu-sahasranama.json'), `${JSON.stringify(output, null, 2)}\n`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
