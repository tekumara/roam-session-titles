// The title context is a bounded selection, not a copy of the complete transcript.

import assert from "node:assert/strict";
import { it } from "node:test";
import { formatTitleContext, selectTitleContext, type TitleMessage } from "../context.ts";

it("keeps the first user message and the newest exchanges in conversation order", () => {
	const messages: TitleMessage[] = [
		{ role: "user", text: "The durable goal is to add offline support." },
		{ role: "assistant", text: "I will inspect the existing sync flow." },
		{ role: "user", text: "The issue is that queued uploads disappear after restart." },
		{ role: "assistant", text: "I changed the recovery path and am running tests." },
	];

	assert.deepEqual(selectTitleContext(messages), messages);
	assert.equal(
		formatTitleContext(messages),
		"USER: The durable goal is to add offline support.\n\n" +
			"ASSISTANT: I will inspect the existing sync flow.\n\n" +
			"USER: The issue is that queued uploads disappear after restart.\n\n" +
			"ASSISTANT: I changed the recovery path and am running tests.",
	);
});

it("preserves the first user message and recent content within the character budget", () => {
	const messages: TitleMessage[] = [
		{ role: "user", text: `goal:${"a".repeat(3_000)}` },
		{ role: "assistant", text: "older".repeat(800) },
		{ role: "user", text: "latest question".repeat(200) },
		{ role: "assistant", text: `latest answer:${"z".repeat(800)}` },
	];

	const selected = selectTitleContext(messages, 8_000);
	assert.equal(
		selected.reduce((count, message) => count + message.text.length, 0),
		8_000,
	);
	assert.equal(selected[0]?.role, "user");
	assert.ok(selected[0]?.text.startsWith("goal:"));
	assert.ok(selected.at(-1)?.text.endsWith("z"));
	assert.deepEqual(
		selected.map(({ role }) => role),
		["user", "assistant", "user", "assistant"],
	);
});

it("keeps user requests across the thread when recent replies consume the budget", () => {
	const messages: TitleMessage[] = [
		{ role: "user", text: "First request: build a notes editor." },
		{ role: "assistant", text: "Early reply. ".repeat(120) },
		{ role: "user", text: `Middle request: sync saved views. ${"m".repeat(500)}` },
		{ role: "user", text: `Recent request: improve search. ${"r".repeat(500)}` },
		...Array.from({ length: 6 }, (_, index) => ({
			role: "assistant" as const,
			text: `Reply ${index + 1}. ${"a".repeat(1_600)}`,
		})),
	];

	const selected = selectTitleContext(messages);
	const userContext = selected
		.filter(({ role }) => role === "user")
		.map(({ text }) => text)
		.join("\n");
	assert.match(userContext, /First request: build a notes editor/u);
	assert.match(userContext, /Middle request: sync saved views/u);
	assert.match(userContext, /Recent request: improve search/u);
	assert.ok(selected.some(({ text }) => text.startsWith("Reply 6.")));
	assert.ok(selected.reduce((count, message) => count + message.text.length, 0) <= 8_000);
});

it("returns no title context without a non-empty user message", () => {
	assert.deepEqual(selectTitleContext([{ role: "assistant", text: "An answer with no input." }]), []);
	assert.deepEqual(selectTitleContext([{ role: "user", text: "   " }]), []);
});
