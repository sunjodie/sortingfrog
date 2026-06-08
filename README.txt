The Sorting Frog - Static Browser Game

How to run:
1. Open index.html in Chrome, Edge, Safari, or another modern browser.
2. Keep index.html, style.css, game.js, and word_forms.csv together.
3. For GitHub Pages or any hosted version, word_forms.csv loads automatically.

Editable CSV columns:
- id: optional unique ID
- word: the word card shown to the player
- correct_category: Noun, Verb, Adjective, or Adverb
- accepted_categories: use | for multiple valid categories, e.g. Noun|Verb
- sentence: one clue sentence showing the word in context
- explanation: feedback shown after the answer
- difficulty: 1, 2, or 3
- word_family: optional grouping label
- trap_type: optional pattern label such as suffix, ly-trap, context, exam
- hint: optional hint shown when the player asks for help
- common_wrong: optional likely wrong category
- why_wrong: optional reason that wrong answer is tempting
- repair_test: optional checking question, e.g. What kind of smile?

Notes:
- This game is separate from the existing spelling game.
- It supports mouse drag, category click/tap, and keyboard-accessible buttons.
- The default play style shows one word card at a time.
- On phones, tap a category. This is more reliable than touch dragging in many mobile browsers.
- Sprint Mode uses a visual timer and soft final-countdown ticks. Practice Mode has no timer pressure.
- Each card asks for the word's job in the one sentence shown. Use separate rows for flexible words in different sentences.
- Sprint Mode includes a Lily Pad Meter that fills as students answer correctly.
- Put fields with commas inside quotes if you add commas to a sentence or explanation.
