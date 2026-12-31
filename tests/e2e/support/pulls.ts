export const PULLS = {
	small: { repo: "refined-github/refined-github", number: 10514 },
	risky: { repo: "microsoft/vscode", number: 354717 },
	scored: { repo: "vitejs/vite", number: 24468 },
	documented: { repo: "vitejs/vite", number: 24492 },
	huge: { repo: "vitejs/vite", number: 24595 },
} as const;

export type PullName = keyof typeof PULLS;

export const pullAddress = (name: PullName) => `https://github.com/${PULLS[name].repo}/pull/${PULLS[name].number}`;
