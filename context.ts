/** A saved message eligible for a generated session title. */
export type TitleMessage = { readonly role: "user" | "assistant"; readonly text: string };

const MAX_MESSAGE = 2_000;
const MIN_LATER_USER_MESSAGE = 160;
const CLIPPED = "\n[Message clipped]\n";

function clipText(text: string, budget: number): string {
	if (text.length <= budget) return text;
	if (budget <= 0) return "";
	if (budget <= CLIPPED.length) return text.slice(0, budget);

	const available = budget - CLIPPED.length;
	let head = Math.ceil(available / 2);
	let tail = available - head;
	if (text.charCodeAt(head - 1) >= 0xd800 && text.charCodeAt(head - 1) <= 0xdbff) head--;
	const tailStart = text.length - tail;
	if (tail > 0 && text.charCodeAt(tailStart) >= 0xdc00 && text.charCodeAt(tailStart) <= 0xdfff) tail--;
	return `${text.slice(0, head)}${CLIPPED}${tail > 0 ? text.slice(-tail) : ""}`;
}

/**
 * Selects a deterministic, bounded slice: preserve the first request, sample later user requests
 * across the thread, then add recent assistant replies. Messages stay in conversation order.
 */
export function selectTitleContext(messages: readonly TitleMessage[], budget = 8_000): readonly TitleMessage[] {
	const nonempty = messages
		.map(({ role, text }) => ({ role, text: text.replace(/\s+/gu, " ").trim() }))
		.filter((message) => message.text.length > 0);
	budget = Math.max(0, Math.floor(budget));
	if (budget === 0 || nonempty.length === 0) return [];

	const firstUserIndex = nonempty.findIndex(({ role }) => role === "user");
	if (firstUserIndex < 0) return [];

	const selected = new Map<number, TitleMessage>();
	let remaining = budget;
	const add = (index: number, limit: number): number => {
		if (remaining <= 0 || limit <= 0) return 0;
		const message = nonempty[index]!;
		const text = clipText(message.text, Math.min(limit, remaining));
		if (text.length === 0) return 0;
		selected.set(index, { role: message.role, text });
		remaining -= text.length;
		return text.length;
	};

	add(firstUserIndex, MAX_MESSAGE);

	const laterUsers = nonempty.flatMap(({ role }, index) =>
		role === "user" && index !== firstUserIndex ? [index] : [],
	);
	const assistants = nonempty.flatMap(({ role }, index) =>
		role === "assistant" && index > firstUserIndex ? [index] : [],
	);
	const assistantReserve = assistants.length > 0 ? Math.min(MAX_MESSAGE, remaining) : 0;
	let laterUserBudget = Math.max(0, remaining - assistantReserve);
	const userShare = Math.max(MIN_LATER_USER_MESSAGE, Math.floor(laterUserBudget / Math.max(1, laterUsers.length)));
	for (const index of laterUsers.toReversed()) {
		if (laterUserBudget <= 0) break;
		laterUserBudget -= add(index, Math.min(MAX_MESSAGE, userShare, laterUserBudget));
	}

	for (const index of assistants.toReversed()) {
		if (remaining <= 0) break;
		add(index, MAX_MESSAGE);
	}

	// Spend unused quota on already-selected messages, keeping the newest requests first.
	for (const role of ["user", "assistant"] as const) {
		const indexes = [...selected.keys()].filter((index) => selected.get(index)?.role === role);
		for (const index of indexes.toReversed()) {
			if (remaining <= 0) break;
			const previous = selected.get(index)!;
			const expanded = clipText(nonempty[index]!.text, previous.text.length + remaining);
			const added = expanded.length - previous.text.length;
			if (added <= 0) continue;
			selected.set(index, { role, text: expanded });
			remaining -= added;
		}
	}

	return [...selected.entries()].sort(([a], [b]) => a - b).map(([, message]) => message);
}

/** The selected slice as a compact, role-labelled prompt section. */
export function formatTitleContext(messages: readonly TitleMessage[], budget = 8_000): string {
	return selectTitleContext(messages, budget)
		.map(({ role, text }) => `${role === "user" ? "USER" : "ASSISTANT"}: ${text}`)
		.join("\n\n");
}
