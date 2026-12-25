import { activityResponse } from "./src/lib/github-activity.js";
import { onRequest } from "./functions/[[path]].js";

export default {
  fetch(request, env) {
    if (new URL(request.url).pathname === "/api/github-activity") {
      return request.method === "GET" ? activityResponse() : new Response(null, { status: 405 });
    }
    return onRequest({ request, env });
  },
};
