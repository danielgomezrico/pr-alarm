import { createSign } from "node:crypto";

const STORE = "https://chromewebstore.googleapis.com/v2";
const SIGN_IN = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/chromewebstore";
const PARTS = /^\d+(\.\d+){0,3}$/;

export function versionAfter(version) {
	const parts = version.split(".").map(Number);
	const [major = 0, minor = 0, patch = 0] = parts;
	return parts.length > 3 ? [major, minor, patch, parts[3] + 1].join(".") : [major, minor, patch + 1].join(".");
}

const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

function signedClaim(email, key, now) {
	const claim = { iss: email, scope: SCOPE, aud: SIGN_IN, iat: now, exp: now + 300 };
	const text = `${part({ alg: "RS256", typ: "JWT" })}.${part(claim)}`;
	return `${text}.${createSign("RSA-SHA256").update(text).sign(key, "base64url")}`;
}

async function answerOf(response, what) {
	if (response.ok) return response.json();
	throw new Error(`${what} answered ${response.status}: ${(await response.text()).slice(0, 400)}`);
}

async function rollBack({ email, item, key, publisher, target, reason, validateOnly }) {
	const assertion = signedClaim(email, key, Math.floor(Date.now() / 1000));
	const body = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion });
	const { access_token: token } = await answerOf(await fetch(SIGN_IN, { method: "POST", body }), "The sign-in");
	const headers = { authorization: `Bearer ${token}`, "content-type": "application/json" };
	const address = `${STORE}/publishers/${publisher}/items/${item}`;
	const status = await answerOf(await fetch(`${address}:fetchStatus`, { headers }), "The store");
	const live = status.publishedItemRevisionStatus?.distributionChannels?.[0]?.crxVersion;
	if (!live) throw new Error("The store has no published version, so there is nothing to roll back.");
	const newVersion = versionAfter(live);
	const order = { targetCrxVersion: target, newVersion, rollbackReason: reason, validateOnly };
	await answerOf(
		await fetch(`${address}:rollback`, { method: "POST", headers, body: JSON.stringify(order) }),
		"The rollback",
	);
	return { live, newVersion };
}

if (process.argv[1]?.endsWith("scripts/store/rollback.js")) {
	const { VERSION: target = "", REASON: reason = "", DRY_RUN } = process.env;
	try {
		if (!PARTS.test(target) || !reason)
			throw new Error('Say where to and why: make deploy_rollback VERSION=0.1.0 REASON="…"');
		const validateOnly = DRY_RUN === "1";
		const { live, newVersion } = await rollBack({
			email: process.env.CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL,
			item: process.env.CHROME_EXTENSION_ID,
			key: process.env.CHROME_SERVICE_ACCOUNT_PRIVATE_KEY,
			publisher: process.env.CHROME_PUBLISHER_ID,
			target,
			reason,
			validateOnly,
		});
		console.log(
			validateOnly
				? `Dry run ok: ${target} would replace ${live} as ${newVersion}. Nothing changed.`
				: `${target} replaced ${live} and is live as ${newVersion}. The next deploy needs a version above it in package.json.`,
		);
	} catch (error) {
		console.error(`Not rolled back: ${error.message}`);
		process.exitCode = 1;
	}
}
