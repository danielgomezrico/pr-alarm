import type { FixedId } from "./alarm-rules.ts";

const SENSITIVE: [id: FixedId, words: Set<string>][] = [
	[
		"auth",
		new Set(
			"auth authn authz authenticate authentication authorize authorization authenticator oauth oauth2 login logout signin signup password passwords passwd credential credentials permission permissions rbac acl jwt sso saml oidc mfa totp passkey passkeys webauthn csrf cors security keychain keystore".split(
				" ",
			),
		),
	],
	[
		"crypto",
		new Set(
			"crypto cryptography encrypt encryption decrypt decryption cipher signing secret secrets tls ssl x509 hmac certificate certificates".split(
				" ",
			),
		),
	],
	[
		"payments",
		new Set(
			"payment payments billing invoice invoices stripe paypal refund refunds payout payouts wallet pricing".split(" "),
		),
	],
];
const ACCESS_RULES = /(^|\/)(firestore|storage|database)\.rules(\.json)?$/;
const STYLE = /\.(css|scss|sass|less|styl)$/i;

export function sensitiveTopic(path: string): FixedId | null {
	if (ACCESS_RULES.test(path)) return "auth";
	if (STYLE.test(path)) return null;
	const parts = [...path.matchAll(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+\d*/g)].map(([word]) => word);
	for (const [id, set] of SENSITIVE) if (parts.some((p) => set.has(p.toLowerCase()))) return id;
	return null;
}
