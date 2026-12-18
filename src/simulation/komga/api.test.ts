import { expect, it } from "bun:test";
import { password } from "bun";

import type { GalleryApplication } from "../../gallery/model";
import { createKomgaApi } from "./api";

const OK = 200;
const UNAUTHORIZED = 401;

const application: GalleryApplication = {
	catalog: () => Promise.resolve({ root: "/library", artists: [] }),
	progress: new Map(),
};

const basicHeaders = (credentials: string): HeadersInit => ({
	authorization: `Basic ${Buffer.from(credentials).toString("base64")}`,
});

it("requires the configured username and password for login and library access", async () => {
	const secret = "sample:password";
	const api = createKomgaApi(application, `reader:${await password.hash(secret)}`);
	const login = "/v2/users/me";
	const libraries = "/v1/libraries";

	const unauthenticated = await api.request(libraries);
	expect(unauthenticated.status).toBe(UNAUTHORIZED);
	expect(unauthenticated.headers.get("WWW-Authenticate")).toBe('Basic realm="GalleryBridge"');

	const headers = basicHeaders("reader:wrong");
	expect((await api.request(login, { headers })).status).toBe(UNAUTHORIZED);
	expect((await api.request(libraries, { headers })).status).toBe(UNAUTHORIZED);

	const wrongUserHeaders = basicHeaders(`other:${secret}`);
	expect((await api.request(login, { headers: wrongUserHeaders })).status).toBe(UNAUTHORIZED);
	expect((await api.request(libraries, { headers: wrongUserHeaders })).status).toBe(UNAUTHORIZED);

	const validHeaders = basicHeaders(`reader:${secret}`);
	const user = await api.request(login, { headers: validHeaders });
	expect(user.status).toBe(OK);
	expect(await user.json()).toMatchObject({ email: "reader" });
	expect((await api.request(libraries, { headers: validHeaders })).status).toBe(OK);
});

it("keeps the existing login and library access when the hash is unset", async () => {
	const api = createKomgaApi(application);
	expect((await api.request("/v1/libraries")).status).toBe(OK);
	expect((await api.request("/v2/users/me")).status).toBe(UNAUTHORIZED);
	const user = await api.request("/v2/users/me", { headers: basicHeaders("reader:anything") });
	expect(user.status).toBe(OK);
});

it("rejects empty or invalid credentials at startup", () => {
	for (const credentials of ["", "reader:", ":hash", "reader:not-a-hash"]) {
		expect(() => createKomgaApi(application, credentials)).toThrow("AUTH_CREDENTIALS");
	}
});
