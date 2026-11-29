import assert from "node:assert/strict";
import {
  PRESETS, newQuestion, questionProblem, surveyProblem, cleanQuestions, cleanAnswers,
  hasAnyAnswer, questionText, summarise, MAX_QUESTIONS,
} from "../src/utils/sellerSurvey.js";

// Every preset is a valid question once it has an id (choice presets ship starter options).
for (const p of PRESETS) {
  const q = newQuestion([], p);
  // "build" ships blank choices on purpose: it cannot be saved until the owner writes them.
  if (p.key === "build") { assert.ok(questionProblem(q), "build preset needs choices written"); q.options = ["A", "B", "C"]; }
  assert.equal(questionProblem(q), null, `preset ${p.key} is valid`);
  assert.ok(p.text_ms, `preset ${p.key} has BM wording`);
}

// An empty custom question is NOT valid until the owner writes it.
const blank = newQuestion([], { type: "text" });
assert.equal(blank.id, "q1");
assert.ok(questionProblem(blank), "blank question refused");
assert.deepEqual(newQuestion([], { type: "choice" }).options, ["", ""]);
assert.ok(questionProblem({ ...newQuestion([], { type: "choice" }), text: "Which one?" }), "empty choices refused");

// Ids fill gaps and stop at the cap.
const two = [{ id: "q1" }, { id: "q3" }];
assert.equal(newQuestion(two, { type: "text" }).id, "q2");
const full = Array.from({ length: MAX_QUESTIONS }, (_, i) => ({ id: `q${i + 1}` }));
assert.equal(newQuestion(full, { type: "text" }), null);

// Survey rules.
const good = [{ id: "q1", type: "stars", text: "How was it?" }];
assert.equal(surveyProblem({ title: "Nov check-in", audience: "all", questions: good }), null);
assert.ok(surveyProblem({ title: "x", audience: "all", questions: good }), "short title");
assert.ok(surveyProblem({ title: "Nov check-in", audience: "dealer", questions: good }), "bad audience");
assert.ok(surveyProblem({ title: "Nov check-in", audience: "lite", questions: [] }), "no questions");
assert.ok(surveyProblem({ title: "Nov check-in", audience: "lite", questions: [good[0], good[0]] }), "duplicate id");
assert.ok(questionProblem({ id: "q1", type: "choice", text: "Pick", options: ["a", "A"] }), "same choice twice");
assert.ok(questionProblem({ id: "q1", type: "choice", text: "Pick", options: ["a"] }), "one choice");
assert.ok(questionProblem({ id: "q1", type: "stars", text: "x".repeat(201) }), "long text");

// What is saved is trimmed, empty BM dropped, options only on choice.
assert.deepEqual(
  cleanQuestions([{ id: "q1", type: "stars", text: " Hi there ", text_ms: "  ", options: ["a", "b"] }]),
  [{ id: "q1", type: "stars", text: "Hi there" }],
);

// Answers: only valid ones survive, skipped questions are absent.
const qs = [
  { id: "q1", type: "stars", text: "a" }, { id: "q2", type: "yesno", text: "b" },
  { id: "q3", type: "choice", text: "c", options: ["x", "y"] }, { id: "q4", type: "text", text: "d" },
];
assert.deepEqual(cleanAnswers(qs, { q1: 6, q2: "maybe", q3: "z", q4: "   " }), {}, "all invalid -> nothing");
assert.deepEqual(cleanAnswers(qs, { q1: "4", q2: "yes", q3: "y", q4: " hi " }), { q1: 4, q2: "yes", q3: "y", q4: "hi" });
assert.equal(cleanAnswers(qs, { q4: "x".repeat(2000) }).q4.length, 1000);
assert.equal(hasAnyAnswer({}), false);
assert.equal(hasAnyAnswer({ q1: 3 }), true);

// Words follow the seller's language, English when no BM line.
assert.equal(questionText({ text: "Hi", text_ms: "Hai" }, "ms"), "Hai");
assert.equal(questionText({ text: "Hi" }, "ms"), "Hi");
assert.equal(questionText({ text: "Hi", text_ms: "Hai" }, "en"), "Hi");

// Results: an average is withheld under 5 answers.
const rows = [{ answers: { q1: 5 } }, { answers: { q1: 4 } }, { answers: { q1: 5, q2: "no" } }];
const s = summarise(qs, rows);
assert.equal(s[0].n, 3);
assert.equal(s[0].avg, null, "under 5 answers: no average");
assert.deepEqual(s[0].spread, [0, 0, 0, 1, 2]);
const five = summarise(qs, [...rows, { answers: { q1: 3 } }, { answers: { q1: 3 } }]);
assert.equal(five[0].avg, 4);
assert.equal(s[1].no, 1);
console.log("sellerSurvey tests passed");
