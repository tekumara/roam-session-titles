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

it("returns no title context without a non-empty user message", () => {
	assert.deepEqual(selectTitleContext([{ role: "assistant", text: "An answer with no input." }]), []);
	assert.deepEqual(selectTitleContext([{ role: "user", text: "   " }]), []);
});
