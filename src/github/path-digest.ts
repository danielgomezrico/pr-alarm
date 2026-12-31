const toHex = (bytes: ArrayBuffer) =>
	Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

export class PathDigests {
	private readonly known = new Map<string, Promise<string>>();

	of(path: string): Promise<string> {
		const known = this.known.get(path);
		if (known !== undefined) return known;
		const digest = crypto.subtle.digest("SHA-256", new TextEncoder().encode(path)).then(toHex);
		this.known.set(path, digest);
		return digest;
	}
}
