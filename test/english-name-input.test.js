import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("English Lesson 1 has usable name inputs in writing, conversation and lesson exercise", () => {
  const html = readFileSync(new URL("../English-Lesson1.html", import.meta.url), "utf8");
  for (const id of ["english-name-practice", "english-name-dialogue", "english-name-test"]) {
    const input = html.match(new RegExp('<input(?=[^>]*\\bid="' + id + '")[^>]*>'));
    assert.ok(input, id + " is a real text input");
    assert.match(input[0], /type="text"/);
    assert.match(input[0], /autocomplete="name"/);
    assert.match(input[0], /aria-label="Your name \/ آپ کا نام"/);
    assert.match(input[0], /placeholder="Type your name \/ اپنا نام لکھیں"/);
  }
});
