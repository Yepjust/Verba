// UI localisation. One language switch drives the whole app: interface text and
// AI explanations. The switch is the existing language selector (status bar or
// Settings → Defaults); French is the only translation for now.

export type UiLanguage = "english" | "french";

let current: UiLanguage = "english";

const refreshers = new Set<() => void>();

const STORAGE_KEY = "verba.lang";

/** French translations, keyed by the English source text. */
const FR: Record<string, string> = {
  // Tabs / toolbar
  "Corrector": "Correcteur",
  "Dictation": "Dictée",
  "Check": "Vérifier",
  "Mode:": "Mode :",
  "Undo": "Annuler",
  "Redo": "Rétablir",
  "Settings": "Paramètres",
  "Issues panel (Ctrl+I)": "Panneau des problèmes (Ctrl+I)",
  "Full screen (F11)": "Plein écran (F11)",
  "Your instruction…": "Votre consigne…",

  // Corrector side panel
  "Issues": "Problèmes",
  "Text to check": "Texte à vérifier",
  "Type or paste your text…": "Tapez ou collez votre texte…",

  // Status line
  "Ready": "Prêt",
  "Checking…": "Vérification…",
  "Checking with AI…": "Vérification avec l'IA…",
  "Edited — press Check": "Modifié — appuyez sur Vérifier",
  "No issues": "Aucun problème",
  "No issues found": "Aucun problème trouvé",
  "Copied": "Copié",
  "Copy failed": "Échec de la copie",
  "Nothing to copy": "Rien à copier",
  "A paragraph could not be checked.": "Un paragraphe n'a pas pu être vérifié.",
  "Add an API key in Settings to check.":
    "Ajoutez une clé API dans Réglages pour vérifier.",
  "Suggestions ready": "Suggestions prêtes",
  "A paragraph could not be checked reliably.":
    "Un paragraphe n'a pas pu être vérifié de façon fiable.",
  "Rules only — the AI pass failed": "Règles uniquement — le passage IA a échoué",
  "This browser lacks the CSS Custom Highlight API":
    "Ce navigateur ne prend pas en charge l'API CSS Custom Highlight",
  "words": "mots",
  "suggestions": "suggestions",
  "suggestion": "suggestion",
  "AI": "IA",
  "AI suggestion": "Suggestion IA",
  "Rule": "Règle",
  "AI ·": "IA ·",
  "Suggested change": "Changement proposé",
  "Explaining…": "Explication en cours…",
  "Accept": "Accepter",
  "Dismiss": "Rejeter",
  "Explain more": "Expliquer davantage",
  "Hide explanation": "Masquer l'explication",
  "Rule or convention": "Règle ou convention",
  "Why this applies here": "Pourquoi cela s'applique ici",
  "Explaining more…": "Explication détaillée en cours…",
  "Couldn't load the detailed explanation.":
    "Impossible de charger l'explication détaillée.",
  "Try again": "Réessayer",

  // Menus
  "File": "Fichier",
  "Edit": "Édition",
  "View": "Affichage",
  "Tools": "Outils",
  "Help": "Aide",
  "New text": "Nouveau texte",
  "Check text": "Vérifier le texte",
  "Copy corrected text": "Copier le texte corrigé",
  "Clear text": "Effacer le texte",
  "Issues panel": "Panneau des problèmes",
  "Exercise panel": "Panneau d'exercice",
  "Full screen": "Plein écran",
  "Language": "Langue",
  "Settings…": "Paramètres…",
  "Keyboard shortcuts": "Raccourcis clavier",
  "About Verba": "À propos de Verba",
  "About": "À propos",
  "Author": "Auteur",
  "Interface language": "Langue de l'interface",
  "Dictation player": "Lecteur de dictée",
  "Verba helps English and French learners improve their writing and listening.":
    "Verba est un outil qui aide les apprenants de l'anglais et du français à mieux écrire et écouter.",
  "The Corrector helps learners improve their writing. Just type or paste your text and choose how much help you want: fix my grammar, make it read better, or make it sound native. Verba highlights each correction with a short, simple explanation, so you can accept only the changes that feel right and understand why they were suggested.":
    "Le Correcteur aide l'apprenant à améliorer sa rédaction : il suffit de saisir ou coller son texte, choisir le niveau d'aide souhaité (corriger ma grammaire, mieux écrire ou écrire comme un natif) et Verba surligne chaque correction accompagnée d'une explication simple, pour que l'apprenant n'accepte que ce qui lui semble approprié et comprenne pourquoi la correction lui a été proposée.",
  "Dictation helps learners practice listening and writing. Listen to a passage in English or French, type what you hear, and submit it to get a score with corrections.":
    "La Dictée lui permet de travailler l'écoute et la rédaction : il écoute un passage en anglais ou en français, saisit ce qu'il entend, le soumet et obtient un score assorti de corrections.",

  // Modes
  "Correct my grammar": "Corriger ma grammaire",
  "Better writing": "Bien écrire",
  "Polished writing": "Prose soignée",
  "Correct": "Corriger",
  "Better": "Mieux",
  "Polished": "Soignée",
  "Modes": "Modes",
  "Minimal": "Minimal",
  "Thorough": "Approfondi",
  "Light": "Légère",
  "Medium": "Moyenne",
  "Strong": "Forte",
  "Shorten text": "Réduire le texte",
  "Off": "Désactivé",
  "Register": "Registre",
  "Match the text": "Comme le texte",
  "Neutral": "Neutre",
  "Formal": "Formel",
  "Casual": "Décontracté",
  "Confident": "Assuré",
  "Grammar": "Grammaire",
  "Proofread": "Relecture",
  "Natural": "Naturel",
  "Streamline": "Épuration",
  "Awkward": "Maladroit",
  "Rewrite": "Réécriture",
  "Concise": "Concision",
  "Polish": "Polissage",
  "Improve": "Amélioration",
  "Translate": "Traduire",
  "Custom": "Personnalisé",

  // Issue kinds
  "Spelling": "Orthographe",
  "Punctuation": "Ponctuation",
  "Capitalisation": "Majuscules",
  "Preposition": "Préposition",
  "Word choice": "Choix des mots",
  "Missing word": "Mot manquant",
  "Extra word": "Mot superflu",
  "Style": "Style",
  "Tone": "Ton",
  "Clarity": "Clarté",
  "Concision": "Concision",
  "Translation": "Traduction",
  "Accent": "Accent",
  "Wrong word": "Mot erroné",

  // Dictation
  "Exercise": "Exercice",
  "Submit": "Soumettre",
  "Submit dictation": "Soumettre la dictée",
  "Edit & resubmit": "Modifier et resoumettre",
  "New exercise": "Nouvel exercice",
  "Target text": "Texte cible",
  "Media source": "Source média",
  "Timing & range": "Durée et plage",
  "Source": "Source",
  "YouTube link": "Lien YouTube",
  "Audio / video file": "Fichier audio / vidéo",
  "Direct URL": "URL directe",
  "Paste a YouTube link": "Collez un lien YouTube",
  "Paste a direct media URL (.mp3, .mp4…)":
    "Collez une URL média directe (.mp3, .mp4…)",
  "Choose file…": "Choisir un fichier…",
  "Upload": "Envoyer",
  "English": "Anglais",
  "French": "Français",
  "deflang.english": "Anglais",
  "Start": "Début",
  "End": "Fin",
  "Strictness": "Exigence",
  "Lenient": "Souple",
  "Strict": "Strict",
  "Type what you hear…": "Tapez ce que vous entendez…",
  "Back 5 seconds (F7 / Num 4)": "Recul de 5 s (F7 / pavé 4)",
  "Restart segment": "Recommencer le segment",
  "Play / pause (F8 / Num 5)": "Lecture / pause (F8 / pavé 5)",
  "Forward 5 seconds (F9 / Num 6)": "Avance de 5 s (F9 / pavé 6)",
  "Loop": "Boucle",
  "Auto-pause": "Pause auto",
  "Listen for (seconds)": "Écoute (secondes)",
  "Type for (seconds)": "Saisie (secondes)",
  "Listen for": "Écoute",
  "Type for": "Saisie",
  "Decrease": "Diminuer",
  "Increase": "Augmenter",
  "Default listen time (seconds)": "Durée d'écoute par défaut (secondes)",
  "Default typing time (seconds)": "Durée de saisie par défaut (secondes)",
  "Listen": "Écoute",
  "Type": "Saisie",
  "Pause to type": "Pause pour saisir",
  "Resuming": "Reprise",
  "Segment finished": "Segment terminé",
  "Playback speed": "Vitesse de lecture",
  "Picture in picture": "Image dans l'image",
  "Captions": "Sous-titres",
  "Selected": "Sélectionné ",
  "No segment selected": "Aucun segment sélectionné",
  "Results": "Résultats",
  "Your dictation": "Votre dictée",
  "Confirmed": "Confirmé",
  "Not confirmed": "Non confirmé",
  "Confirm the target text first": "Confirmez d'abord le texte cible",
  "Double-click or F2 to rename · drag to reorder":
    "Double-clic ou F2 pour renommer · glisser pour réordonner",
  "Close exercise": "Fermer l'exercice",
  "Hide Exercise panel": "Masquer le panneau Exercice",
  "Show Exercise panel": "Afficher le panneau Exercice",
  "YouTube captions (manual retrieval) – copy the transcript and paste it here":
    "Sous-titres YouTube (récupération manuelle) – copiez la transcription et collez-la ici",
  "Confirm": "Confirmer",
  "of": "sur",
  "words wrong": "mots faux",
  "Attempt": "Essai",
  "(latest is official)": "(le dernier est officiel)",
  "First": "Premier essai",
  "Latest (official)": "Dernier essai (officiel)",
  "Fetch transcript": "Récupérer la transcription",

  // Settings dialog
  "Highlights": "Surlignage",
  "AI connection": "Connexion IA",
  "Defaults": "Réglages par défaut",
  "Issue type": "Type de problème",
  "Colour": "Couleur",
  "Underline": "Soulignement",
  "On": "Actif",
  "Colour for": "Couleur pour",
  "Underline for": "Soulignement pour",
  "Show": "Afficher",
  "Provider": "Fournisseur",
  "Base URL": "URL de base",
  "API key": "Clé API",
  "Paste your API key": "Collez votre clé API",
  "•••••••• saved — type to replace": "•••••••• enregistrée — tapez pour remplacer",
  "Model": "Modèle",
  "Save & test connection": "Enregistrer et tester",
  "saving…": "enregistrement…",
  "connected": "connecté",
  "models": "modèles",
  "no models available": "aucun modèle disponible",
  "could not load models": "impossible de charger les modèles",
  "no model": "aucun modèle",
  "no model configured": "aucun modèle configuré",
  "provider error: ": "erreur du fournisseur : ",
  "failed: ": "échec : ",
  "UI language": "Langue de l'interface",
  "Writing language": "Langue du texte",
  "Interface Language": "Langue de l'interface",
  "Text Language": "Langue du texte",
  "Text:": "Texte :",
  "Default mode": "Mode par défaut",
  "Reset to defaults": "Réinitialiser",
  "Cancel": "Annuler",
  "No models — add a key in Settings":
    "Aucun modèle — ajoutez une clé dans Paramètres",
  "Manage in Settings…": "Gérer dans Paramètres…",
  "Check failed: ": "Échec de la vérification : ",
};

/** Translate a source string: returns French when the app language is French. */
export function t(text: string): string {
  if (current !== "french") return text;
  return FR[text] ?? text;
}

export function uiLanguage(): UiLanguage {
  return current;
}

function loadPersistence(): UiLanguage {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "french" ? "french" : "english";
  } catch {
    return "english";
  }
}

/** Apply all data-i18n attributes inside a subtree. */
export function applyTranslations(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n ?? "");
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-ph]").forEach((node) => {
    const input = node as HTMLInputElement | HTMLTextAreaElement;
    input.placeholder = t(node.dataset.i18nPh ?? "");
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-ti]").forEach((node) => {
    node.title = t(node.dataset.i18nTi ?? "");
  });
  root.querySelectorAll<HTMLElement>("[data-i18n-ar]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAr ?? ""));
  });
}

/** Register work to re-run when the UI language changes. */
export function onUiLanguage(fn: () => void): void {
  refreshers.add(fn);
}

export function setUiLanguage(next: UiLanguage): void {
  current = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Ignore storage failures.
  }
  document.documentElement.lang = next === "french" ? "fr" : "en";
  applyTranslations();
  refreshers.forEach((fn) => fn());
}

/** Boot: restore the persisted language and translate static markup. */
export function initUiLanguage(): void {
  current = loadPersistence();
  document.documentElement.lang = current === "french" ? "fr" : "en";
  applyTranslations();
}
