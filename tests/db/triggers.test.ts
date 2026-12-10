import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ageProfile,
  createPlace,
  createTestUser,
  deletePlaces,
  deleteTestUsers,
  getProfile,
  getReview,
  makeAdmin,
  reviewInput,
  serviceClient,
  type TestUser,
} from "./helpers";

/** Trigger di conteggio, ricalcolo e limiti (SPEC §3, §4, §6). */
let author: TestUser;
let voter: TestUser;
let admin: TestUser;
const places: string[] = [];

beforeAll(async () => {
  [author, voter, admin] = await Promise.all([
    createTestUser("author"),
    createTestUser("voter"),
    createTestUser("tadmin"),
  ]);
  await makeAdmin(admin.id);
});

afterAll(async () => {
  await deleteTestUsers([author, voter, admin]);
  await deletePlaces(places);
});

describe("punti fiducia e livelli", () => {
  let reviewId: string;
  let placeId: string;

  it("una recensione pubblicata vale +5 e aggiorna il locale", async () => {
    placeId = await createPlace("published");
    places.push(placeId);
    const { data, error } = await author.client
      .from("reviews")
      .insert(reviewInput(placeId, author.id, 8))
      .select("id")
      .single();
    expect(error).toBeNull();
    reviewId = data!.id;

    const p = await getProfile(author.id);
    expect(p.review_count).toBe(1);
    expect(p.trust_points).toBe(5);

    const { data: place } = await serviceClient()
      .from("places")
      .select("review_count, is_ranked, score")
      .eq("id", placeId)
      .single();
    expect(place?.review_count).toBe(1);
    expect(place?.is_ranked).toBe(false);
    expect(place?.score).not.toBeNull();
  });

  it("un voto utile aggiorna contatori e punti; cambiarlo e toglierlo pure", async () => {
    await voter.client.from("review_votes").insert({ review_id: reviewId, user_id: voter.id, value: 1 });
    expect((await getReview(reviewId)).upvotes).toBe(1);
    expect((await getProfile(author.id)).trust_points).toBe(6);

    await voter.client.from("review_votes").update({ value: -1 }).eq("review_id", reviewId).eq("user_id", voter.id);
    const r = await getReview(reviewId);
    expect([r.upvotes, r.downvotes]).toEqual([0, 1]);
    // il netto negativo non toglie punti (clamp 0..10)
    expect((await getProfile(author.id)).trust_points).toBe(5);

    await voter.client.from("review_votes").delete().eq("review_id", reviewId).eq("user_id", voter.id);
    expect((await getReview(reviewId)).downvotes).toBe(0);
  });

  it("i voti utili contano al massimo +10 per recensione", async () => {
    const { error } = await serviceClient().from("reviews").update({ upvotes: 50 }).eq("id", reviewId);
    expect(error).toBeNull();
    expect((await getProfile(author.id)).trust_points).toBe(15);
    await serviceClient().from("reviews").update({ upvotes: 0 }).eq("id", reviewId);
  });

  it("account nuovo = Novizio; diventa Assaggiatore con ≥15 punti, una verificata e ≥7 giorni", async () => {
    const level = async () => (await author.client.rpc("trust_level_of", { p_user: author.id })).data;
    expect(await level()).toBe("novice");

    await serviceClient().from("reviews").update({ verification: "approved" }).eq("id", reviewId);
    expect((await getProfile(author.id)).trust_points).toBe(20);
    expect(await level()).toBe("novice"); // account di oggi

    await ageProfile(author.id);
    expect(await level()).toBe("taster");
  });

  it("l'Ispettore lo assegna solo l'admin, e cambia il peso delle sue recensioni", async () => {
    const before = await serviceClient().from("places").select("score").eq("id", placeId).single();
    const { error } = await admin.client.rpc("admin_set_inspector", { p_user: author.id, p_value: true });
    expect(error).toBeNull();
    expect((await author.client.rpc("trust_level_of", { p_user: author.id })).data).toBe("inspector");
    const after = await serviceClient().from("places").select("score").eq("id", placeId).single();
    // peso maggiore di un voto sopra la media → punteggio più alto
    expect(Number(after.data?.score)).toBeGreaterThan(Number(before.data?.score));
  });
});

describe("limiti giornalieri", () => {
  it("la sesta recensione del giorno viene rifiutata", async () => {
    const user = await createTestUser("limit");
    try {
      const ids = await Promise.all(Array.from({ length: 6 }, () => createPlace("published")));
      places.push(...ids);
      for (const id of ids.slice(0, 5)) {
        const { error } = await user.client.from("reviews").insert(reviewInput(id, user.id));
        expect(error).toBeNull();
      }
      const sixth = await user.client.from("reviews").insert(reviewInput(ids[5]!, user.id));
      expect(sixth.error?.message).toContain("daily_review_limit");
    } finally {
      await deleteTestUsers([user]);
    }
  });

  it("una sola recensione per utente per locale", async () => {
    const id = await createPlace("published");
    places.push(id);
    const first = await voter.client.from("reviews").insert(reviewInput(id, voter.id));
    expect(first.error).toBeNull();
    const second = await voter.client.from("reviews").insert(reviewInput(id, voter.id));
    expect(second.error).not.toBeNull();
  });
});

describe("validazioni nel DB", () => {
  it("rifiuta testo troppo corto, voti fuori scala e data nel futuro", async () => {
    const id = await createPlace("published");
    places.push(id);
    const base = reviewInput(id, author.id);
    const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    for (const patch of [{ body: "buono 10/10" }, { rating_meat: 11 }, { visited_on: tomorrow }]) {
      const { error } = await author.client.from("reviews").insert({ ...base, ...patch });
      expect(error, JSON.stringify(patch)).not.toBeNull();
    }
  });

  it("gli ingredienti 'base' non si inseriscono a mano (si ricavano dal formato)", async () => {
    const id = await createPlace("published");
    places.push(id);
    const { data } = await admin.client.from("reviews").insert(reviewInput(id, admin.id)).select("id").single();
    const { data: ingr } = await serviceClient().from("ingredients").select("id, category").in("slug", ["piadina", "pollo"]);
    const base = ingr!.find((i) => i.category === "base")!;
    const meat = ingr!.find((i) => i.category === "carne")!;

    const bad = await admin.client.from("review_ingredients").insert({ review_id: data!.id, ingredient_id: base.id });
    expect(bad.error).not.toBeNull();
    const good = await admin.client.from("review_ingredients").insert({ review_id: data!.id, ingredient_id: meat.id });
    expect(good.error).toBeNull();
  });
});
