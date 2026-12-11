import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  anonClient,
  createPlace,
  createTestUser,
  deletePlaces,
  deleteTestUsers,
  getProfile,
  serviceClient,
  type TestUser,
} from "./helpers";

/** save_review (fase 3): crea/modifica la propria recensione + ingredienti in una transazione. */
let author: TestUser;
let other: TestUser;
const places: string[] = [];
const ingredientIds: Record<string, number> = {};

const yesterday = () => new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);

function args(placeId: string, ingredients: number[], rating = 7) {
  return {
    p_place: placeId,
    p_rating_meat: rating,
    p_rating_bread: rating,
    p_rating_sauce: rating,
    p_rating_value: rating,
    p_body: "Recensione dal form abbastanza lunga da superare i trenta caratteri.",
    p_format: "panino" as const,
    p_visited_on: yesterday(),
    p_ingredients: ingredients,
  };
}

async function ingredientsOf(reviewId: string): Promise<number[]> {
  const { data } = await serviceClient()
    .from("review_ingredients")
    .select("ingredient_id")
    .eq("review_id", reviewId)
    .order("ingredient_id");
  return (data ?? []).map((r) => r.ingredient_id);
}

beforeAll(async () => {
  [author, other] = await Promise.all([createTestUser("saver"), createTestUser("other")]);
  const { data } = await serviceClient()
    .from("ingredients")
    .select("id, slug")
    .in("slug", ["pollo", "cipolla", "yogurt", "panino"]);
  for (const i of data ?? []) ingredientIds[i.slug] = i.id;
});

afterAll(async () => {
  await deleteTestUsers([author, other]);
  await deletePlaces(places);
});

describe("save_review", () => {
  let placeId: string;
  let reviewId: string;

  it("crea la recensione con gli ingredienti e dà +5 punti", async () => {
    placeId = await createPlace("published");
    places.push(placeId);
    const { data, error } = await author.client.rpc(
      "save_review",
      { ...args(placeId, [ingredientIds.pollo!, ingredientIds.cipolla!]), p_price_paid: 6.5, p_portion: "giusto" },
    );
    expect(error).toBeNull();
    reviewId = data!;
    expect(await ingredientsOf(reviewId)).toEqual([ingredientIds.pollo, ingredientIds.cipolla].sort((a, b) => a! - b!));
    expect((await getProfile(author.id)).trust_points).toBe(5);
  });

  it("la seconda chiamata modifica la stessa recensione e sostituisce gli ingredienti", async () => {
    const { data, error } = await author.client.rpc("save_review", args(placeId, [ingredientIds.yogurt!], 9));
    expect(error).toBeNull();
    expect(data).toBe(reviewId);
    expect(await ingredientsOf(reviewId)).toEqual([ingredientIds.yogurt]);

    const { data: review } = await serviceClient()
      .from("reviews")
      .select("rating_meat, price_paid, portion")
      .eq("id", reviewId)
      .single();
    // i campi facoltativi non passati tornano null
    expect(review).toEqual({ rating_meat: 9, price_paid: null, portion: null });
    const { count } = await serviceClient()
      .from("reviews")
      .select("id", { count: "exact", head: true })
      .eq("place_id", placeId)
      .eq("user_id", author.id);
    expect(count).toBe(1);
  });

  it("è atomica: un ingrediente 'base' annulla anche la modifica dei voti", async () => {
    const { error } = await author.client.rpc("save_review", args(placeId, [ingredientIds.panino!], 2));
    expect(error?.message).toContain("invalid_ingredient");
    const { data: review } = await serviceClient().from("reviews").select("rating_meat").eq("id", reviewId).single();
    expect(review?.rating_meat).toBe(9);
    expect(await ingredientsOf(reviewId)).toEqual([ingredientIds.yogurt]);
  });

  it("non si recensisce un locale in attesa di approvazione", async () => {
    const pending = await createPlace("pending");
    places.push(pending);
    const { error } = await author.client.rpc("save_review", args(pending, []));
    expect(error).not.toBeNull();
  });

  it("un altro utente crea la sua recensione, non tocca quella dell'autore", async () => {
    const { data, error } = await other.client.rpc("save_review", args(placeId, [], 3));
    expect(error).toBeNull();
    expect(data).not.toBe(reviewId);
    const { data: review } = await serviceClient().from("reviews").select("rating_meat").eq("id", reviewId).single();
    expect(review?.rating_meat).toBe(9);
  });

  it("anon non può chiamarla", async () => {
    const { error } = await anonClient().rpc("save_review", args(placeId, []));
    expect(error).not.toBeNull();
  });
});
