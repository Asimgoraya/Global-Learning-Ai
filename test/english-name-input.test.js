const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

test("English Lesson 1 has usable name inputs in writing, conversation and lesson exercise", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "English-Lesson1.html"), "utf8");
  for (const id of ["english-name-practice", "english-name-dialogue", "english-name-test"]) {
    const input = html.match(new RegExp('<input(?=[^>]*\\bid="' + id + '")[^>]*>'));
    assert.ok(input, id + " is a real text input");
    assert.match(input[0], /type="text"/);
    assert.match(input[0], /autocomplete="name"/);
    assert.match(input[0], /aria-label="Your name \/ آپ کا نام"/);
    assert.match(input[0], /placeholder="Type your name \/ اپنا نام لکھیں"/);
  }
});
