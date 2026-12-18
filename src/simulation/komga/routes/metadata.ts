import { Hono } from "hono";

import type { KomgaAuthEnv } from "../auth";
import { LIBRARY_ID } from "../identity";
import type { KomgaState } from "../state";

export const metadataRoutes = (state: KomgaState): Hono<KomgaAuthEnv> => {
	const app = new Hono<KomgaAuthEnv>();

	app.get("/v2/users/me", (c) => {
		const username = c.get("username");
		return c.json({
			id: username,
			email: username,
			roles: ["USER", "PAGE_STREAMING"],
			sharedAllLibraries: true,
			sharedLibrariesIds: [],
			labelsAllow: [],
			labelsExclude: [],
			ageRestriction: null,
		});
	});

	app.get("/v1/libraries", async (c) => {
		const catalog = await state.catalog();

		return c.json([
			{ id: LIBRARY_ID, name: "GalleryBridge", root: catalog.root, unavailable: false },
		]);
	});

	app.get("/v1/publishers", (c) => c.json([]));

	for (const route of ["genres", "tags", "languages", "age-ratings", "sharing-labels"]) {
		app.get(`/v1/${route}`, (c) => c.json([]));
	}

	app.get("/v2/authors", (c) => c.json([]));

	return app;
};
