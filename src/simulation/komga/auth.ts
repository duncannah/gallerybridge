import { password } from "bun";
import type { Context, MiddlewareHandler, Next } from "hono";

import { StatusCodes } from "./routes/shared";

const BASIC_AUTH = /^Basic\s+(?<credentials>\S+)$/iu;

export interface KomgaAuthEnv {
	// biome-ignore lint/style/useNamingConvention: hono's fault
	Variables: { username: string };
}

const basicCredentials = (authorization: string): { username: string; secret: string } | null => {
	const credentials = BASIC_AUTH.exec(authorization)?.groups?.credentials;
	if (!credentials) {
		return null;
	}

	try {
		const decoded = Buffer.from(atob(credentials), "latin1").toString("utf8");
		const separator = decoded.indexOf(":");
		if (separator < 1) {
			return null;
		}

		return { username: decoded.slice(0, separator), secret: decoded.slice(separator + 1) };
	} catch {
		return null;
	}
};

const parseAuthCredentials = (
	value: string | undefined,
): { username: string; hash: string } | undefined => {
	if (value === undefined) {
		return undefined;
	}

	const separator = value.indexOf(":");
	if (separator < 1 || separator === value.length - 1) {
		throw new Error(
			"AUTH_CREDENTIALS must contain a username and password hash separated by a colon",
		);
	}

	const hash = value.slice(separator + 1);
	try {
		password.verifySync("configuration check", hash);
	} catch (error) {
		throw new Error("AUTH_CREDENTIALS must contain a valid Bun password hash", { cause: error });
	}

	return { username: value.slice(0, separator), hash };
};

export const komgaAuth = (authCredentials: string | undefined): MiddlewareHandler<KomgaAuthEnv> => {
	const account = parseAuthCredentials(authCredentials);

	return async (c: Context<KomgaAuthEnv>, next: Next) => {
		const credentials = basicCredentials(c.req.header("Authorization") ?? "");
		if (
			!credentials ||
			(account &&
				(credentials.username !== account.username ||
					!(await password.verify(credentials.secret, account.hash))))
		) {
			c.header("WWW-Authenticate", 'Basic realm="GalleryBridge"');
			return c.json({ error: "Unauthorized" }, StatusCodes.unauthorized);
		}

		c.set("username", credentials.username);
		await next();
	};
};
