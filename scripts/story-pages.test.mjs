import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { storyPages } from '../server/story-pages.js';
import { PICTURES } from '../src/coloring/catalog.js';
import { gifts, publicLink, storyPath } from '../src/gift/offers.js';

const files = new Map();
storyPages().generateBundle.call({ emitFile: ({ fileName, source }) => files.set(fileName, source) });

test('Public story links and sitemap point to complete localized books', () => {
  const art = new Set();
  for (const lang of ['en', 'my']) {
    for (const gift of gifts) {
      const path = storyPath(gift, lang);
      const url = 'https://trendyshop.app' + path;
      const html = files.get(path.slice(1) + 'index.html');
      assert.ok(files.get('sitemap.xml').includes('<loc>' + url + '</loc>'));
      assert.ok(html.includes('<html lang="' + lang + '">'));
      assert.ok(html.includes('rel="canonical" href="' + url + '"'));
      assert.ok(html.includes('theme=' + gift.id + '&amp;lang=' + lang));
      assert.equal(html.match(/<figure>/g).length, 10);
      assert.equal(html.split('class="translation" lang="' + (lang === 'en' ? 'my' : 'en') + '"').length, 11);
      assert.ok(html.includes('data-paired="false"'));
      assert.ok(html.includes('viewport-fit=cover'), 'the top bar must stay below the iPhone clock');
      assert.ok(html.includes(lang === 'my' ? 'ပင်မစာမျက်နှာ</a>' : 'Main page</a>'));
      if (gift.id === 'valley') {
        assert.ok(existsSync('public/lantern-valley-en-my.pdf'));
        assert.ok(html.includes('href="/lantern-valley-en-my.pdf" download'));
      }
      assert.ok(existsSync('public/cover-' + gift.id + '.jpg'));
      assert.ok(existsSync('public/story-thumbs/' + gift.id + '.webp'));
      assert.ok(existsSync('public/colour-together-' + lang + '.pdf'));
      assert.ok(html.includes('href="/colour-together-' + lang + '.pdf" download'));
      assert.ok(html.includes('href="/five-colouring-adventures.pdf" download'));
      assert.ok(existsSync('public/five-colouring-adventures.pdf'));
      assert.ok(html.includes('id="activity"'));
      assert.ok(html.includes('id="parent-poll" hidden'));
      assert.equal(html.match(/data-vote=/g).length, 3);
      assert.ok(html.includes('href="https://www.facebook.com/1733566293589061"'));
      assert.match(html, /class="promo-packs" href="(\/|\/coloring\/#packs)"/);
      assert.ok(html.includes('href="/coloring/#email"'));
      assert.ok(html.includes('class="promo-mail-link"'));
      assert.ok(html.includes('https://t.me/TrendyAppShop_bot?text='));
      assert.ok(html.includes('class="print-footer"'));
      for (const [, src] of html.matchAll(/src="(\/coloring-art\/[^"]+)"/g)) {
        assert.ok(existsSync('public' + src), src);
        if (src.endsWith('.png')) art.add(src);
      }
      assert.equal(publicLink(gift, lang, 'story', 'telegram'), url + '?via=telegram');
      assert.equal(publicLink(gift, lang, 'story', 'other&name=test'), url);
    }
  }
  // The fruits are colouring pages of their own and belong to no story.
  const inStories = PICTURES.filter(p => !p.artId.startsWith('fruit-'));
  assert.equal(PICTURES.length - inStories.length, 6);
  assert.equal(art.size, inStories.length);
  for (const { artId } of PICTURES) {
    if (inStories.some(p => p.artId === artId)) assert.ok(art.has('/coloring-art/' + artId + '.png'), artId);
    else for (const f of ['coloring-art/' + artId + '.png', 'coloring-lines/' + artId + '.svg', 'painted/' + artId + '.webp']) assert.ok(existsSync('public/' + f), f);
    assert.ok(existsSync('public/coloring-art/thumbs/' + artId + '.webp'), artId);
  }
});

test('Non-story shares keep the requested edition and only the public parameters', () => {
  const url = publicLink({ ...gifts[0], name: 'Private', wish: 'Private' }, 'my', 'all', 'copy');
  assert.equal(url, 'https://trendyshop.app/gift/?theme=stars&lang=my&book=all&via=copy');
});
