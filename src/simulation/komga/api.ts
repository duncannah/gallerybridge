import { Hono } from "hono";

import type { GalleryApplication } from "../../gallery/model";
import { type KomgaAuthEnv, komgaAuth } from "./auth";
import { bookRoutes } from "./routes/books";
import { metadataRoutes } from "./routes/metadata";
import { seriesRoutes, tachiyomiRoutes } from "./routes/series";
import { createKomgaState } from "./state";

export const createKomgaApi = (
	application: GalleryApplication,
	authCredentials?: string,
): Hono<KomgaAuthEnv> => {
	const state = createKomgaState(application);
	const api = new Hono<KomgaAuthEnv>();

	const authenticate = komgaAuth(authCredentials);
	if (authCredentials === undefined) {
		api.use("/v2/users/me", authenticate);
	} else {
		api.use("*", authenticate);
	}
	api.route("/v1/books", bookRoutes(state));
	api.route("/v1/series", seriesRoutes(state));
	api.route("/v2/series", tachiyomiRoutes(state));
	api.route("/", metadataRoutes(state));

	return api;
};
