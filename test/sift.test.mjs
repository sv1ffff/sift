import test from "node:test";
import assert from "node:assert/strict";
import { TRANSFORMS, TRANSFORM_IDS, runTransforms, stats, punctuationNote } from "../src/sift.ts";

const apply = (id, text) => TRANSFORMS.find((t) => t.id === id).apply(text);

test("every transform has both labels and a unique id", () => {
  assert.equal(new Set(TRANSFORM_IDS).size, TRANSFORMS.length);
  for (const transform of TRANSFORMS) {
    assert.ok(transform.en.length > 0, transform.id);
    assert.ok(transform.ar.length > 0, transform.id);
  }
});

test("invisible characters are removed and nbsp becomes a space", () => {
  assert.equal(apply("invisible", "a\u200Bb\uFEFFc\u00ADd"), "abcd");
  assert.equal(apply("invisible", "a\u00A0b"), "a b");
});

test("tatweel and diacritics are removed", () => {
  assert.equal(apply("tatweel", "مـــرحبا"), "مرحبا");
  assert.equal(apply("diacritics", "مَرْحَبًا"), "مرحبا");
});

test("alef forms are unified and alef maqsura becomes yaa", () => {
  assert.equal(apply("alef", "أإآٱ"), "اااا");
  assert.equal(apply("yaa", "مصطفى"), "مصطفي");
  assert.equal(apply("taa", "مدرسة"), "مدرسه");
});

test("digits convert both ways", () => {
  assert.equal(apply("digitsLatin", "١٢٣٤٥٦٧٨٩٠"), "1234567890");
  assert.equal(apply("digitsLatin", "۱۲۳"), "123");
  assert.equal(apply("digitsArabic", "2026"), "٢٠٢٦");
});

test("spaces are tidied per line without joining lines", () => {
  assert.equal(apply("spaces", "  a\t b   c  \n  d  "), "a b c\n d");
});

test("three or more blank lines collapse to one", () => {
  assert.equal(apply("blank", "a\n\n\n\nb"), "a\n\nb");
  assert.equal(apply("blank", "a\n\nb"), "a\n\nb");
});

test("punctuation spacing is fixed on both sides", () => {
  assert.equal(apply("punct", "hello ,world !"), "hello, world!");
  assert.equal(apply("punct", "مرحبا ،عالم"), "مرحبا، عالم");
});

test("curly quotes become straight ones", () => {
  assert.equal(apply("quotes", "“hello” ‘there’"), '"hello" \'there\'');
});

test("html tags and entities are stripped", () => {
  assert.equal(apply("html", "<p>a &amp; b</p>&nbsp;c"), "a & b c");
});

test("duplicate lines go, blank lines stay", () => {
  assert.equal(apply("dedupe", "a\nb\na\n\nb"), "a\nb\n");
});

test("sort orders lines with Arabic collation", () => {
  const sorted = apply("sort", "banana\napple\ncherry");
  assert.deepEqual(sorted.split("\n"), ["apple", "banana", "cherry"]);
});

test("runTransforms reports only the transforms that changed something", () => {
  const result = runTransforms("مـــرحبا  ,عالم", ["tatweel", "spaces", "punct"]);
  assert.equal(result.output, "مرحبا, عالم");
  assert.deepEqual(result.applied, ["tatweel", "spaces", "punct"]);
  const quiet = runTransforms("plain text", ["tatweel"]);
  assert.deepEqual(quiet.applied, []);
  assert.equal(quiet.output, "plain text");
});

test("stats counts characters, words and lines", () => {
  assert.deepEqual(stats("a b\nc"), { chars: 5, charsNoSpaces: 3, words: 3, lines: 2 });
  assert.deepEqual(stats(""), { chars: 0, charsNoSpaces: 0, words: 0, lines: 0 });
});

test("punctuationNote sees Arabic and Latin punctuation", () => {
  assert.equal(punctuationNote("a, b"), true);
  assert.equal(punctuationNote("مرحبا، عالم"), true);
  assert.equal(punctuationNote("plain"), false);
});

test("zero-width joiners survive: they belong to the word in Persian and Urdu", () => {
  const word = "می\u200Cرود";
  assert.equal(apply("invisible", word), word);
  assert.equal(apply("invisible", "a\u200Db"), "a\u200Db");
  assert.equal(apply("invisible", "\u200Ba\u200Fb"), "ab");
});

test("the punctuation pass leaves domains, file names and times alone", () => {
  assert.equal(apply("punct", "see example.com for details"), "see example.com for details");
  assert.equal(apply("punct", "open index.html,then read it"), "open index.html, then read it");
  assert.equal(apply("punct", "at 10:30 we meet"), "at 10:30 we meet");
  assert.equal(apply("punct", "mail hi@example.com,thanks"), "mail hi@example.com, thanks");
});
