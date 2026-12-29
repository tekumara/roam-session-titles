/** A saved message eligible for a generated session title. */
export type TitleMessage = { readonly role: "user" | "assistant"; readonly text: string };

/**
 * Selects a deterministic, bounded slice: the first user message is retained, then the newest messages that fit.
 * Messages remain in conversation order; long messages are clipped rather than allowed to consume the whole budget.
 */
export function selectTitleContext(messages: readonly TitleMessage[], budget = 8_000): readonly TitleMessage[] {
	const nonempty = messages
		.map(({ role, text }) => ({ role, text: text.replace(/\s+/gu, " ").trim() }))
		.filter((message) => message.text.length > 0);
	if (budget <= 0 || nonempty.length === 0) return [];

	const firstUserIndex = nonempty.findIndex(({ role }) => role === "user");
	if (firstUserIndex < 0) return [];
	const firstUser = nonempty[firstUserIndex]!;
	const reserved = Math.min(firstUser.text.length, Math.max(1, Math.floor(budget / 3)));
	const selected = new Map<number, TitleMessage>([
		[firstUserIndex, { ...firstUser, text: firstUser.text.slice(0, reserved) }],
	]);
	let remaining = budget - reserved;

	for (let index = nonempty.length - 1; index >= 0 && remaining > 0; index--) {
		if (index === firstUserIndex) continue;
		const message = nonempty[index]!;
		const text = message.text.slice(-remaining);
		if (text.length === 0) continue;
		selected.set(index, { ...message, text });
		remaining -= text.length;
	}

	return [...selected.entries()].sort(([a], [b]) => a - b).map(([, message]) => message);
}

/** The selected slice as a compact, role-labelled prompt section. */
export function formatTitleContext(messages: readonly TitleMessage[], budget = 8_000): string {
	return selectTitleContext(messages, budget)
		.map(({ role, text }) => `${role === "user" ? "USER" : "ASSISTANT"}: ${text}`)
		.join("\n\n");
}
