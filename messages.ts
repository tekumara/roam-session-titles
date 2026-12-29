// Text shown by the page.

import { sessionTitlesPlugin } from "./plugin.ts";

export const messages = sessionTitlesPlugin.messages({
	en: {
		group: "Session titles",
		instructions: "Title instructions",
		model: "Title model",
		regenerate: "Regenerate title",
		save: "Save",
	},
	de: {
		group: "Sitzungstitel",
		instructions: "Titelanweisungen",
		model: "Titelmodell",
		regenerate: "Titel neu generieren",
		save: "Speichern",
	},
});
