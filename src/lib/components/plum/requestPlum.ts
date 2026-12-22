import { plumStateSchema, type PlumState } from "$lib/schemas/plumState";

/**
 * Asks one of Plum's addresses that answers with how she is.
 *
 * @throws Error when the server can't be reached, refuses, or answers with something else
 */
export async function requestPlum(path: "/api/plum" | "/api/plum/wake" | "/api/plum/throws", options?: RequestInit): Promise<PlumState> {
  const response = await fetch(path, options);
  if (!response.ok) throw new Error(`The server answered ${response.status}`);

  return plumStateSchema.parse(await response.json());
}
