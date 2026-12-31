// Text shown by the page.

import { sessionTitlesPlugin } from "./plugin.ts";

export const messages = sessionTitlesPlugin.messages({
	en: {
		settingsTitle: "Session titles",
		sharedSettings: "These settings apply to everyone using this Pi.",
		instructions: "Title instructions",
		instructionsHint: "Appended to the prompt for regenerated titles.",
		model: "Title model",
		regenerate: "Regenerate title",
		save: "Save",
	},
	de: {
		settingsTitle: "Sitzungstitel",
		sharedSettings: "Diese Einstellungen gelten für alle Personen, die dieses Pi verwenden.",
		instructions: "Titelanweisungen",
		instructionsHint: "Wird dem Prompt für neu generierte Titel angehängt.",
		model: "Titelmodell",
		regenerate: "Titel neu generieren",
		save: "Speichern",
	},
});
