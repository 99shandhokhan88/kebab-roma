import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  anonClient,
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

/**
 * Permessi con due utenti A e B (+ un admin). Ogni operazione usa la sessione dell'utente,
 * mai la service_role.
 */
let a: TestUser;
let b: TestUser;
let admin: TestUser;
const places: string[] = [];
let published: string;
let pending: string;
let reviewOfA: string;
let reviewOfB: string;

beforeAll(async () => {
  [a, b, admin] = await Promise.all([createTestUser("a"), createTestUser("b"), createTestUser("admin")]);
  await makeAdmin(admin.id);
  published = await createPlace("published");
  pending = await createPlace("pending");
  places.push(published, pending);

  const ra = await a.client.from("reviews").insert(reviewInput(published, a.id, 8)).select("id").single();
  const rb = await b.client.from("reviews").insert(reviewInput(published, b.id, 6)).select("id").single();
  if (ra.error || rb.error) throw ra.error ?? rb.error;
  reviewOfA = ra.data.id;
  reviewOfB = rb.data.id;
});

afterAll(async () => {
  await deleteTestUsers([a, b, admin]);
  await deletePlaces(places);
});

describe("recensioni", () => {
  it("A non può modificare la recensione di B", async () => {
    const { data } = await a.client
      .from("reviews")
      .update({ body: "Modificata da A, che non dovrebbe poterlo fare affatto." })
      .eq("id", reviewOfB)
      .select();
    expect(data ?? []).toHaveLength(0);
    expect((await getReview(reviewOfB)).body).not.toContain("Modificata da A");
  });

  it("A non può cancellare la recensione di B", async () => {
    await a.client.from("reviews").delete().eq("id", reviewOfB);
    expect((await getReview(reviewOfB)).id).toBe(reviewOfB);
  });

  it("A non può scrivere una recensione a nome di B", async () => {
    const other = await createPlace("published");
    places.push(other);
    const { error } = await a.client.from("reviews").insert(reviewInput(other, b.id));
    expect(error).not.toBeNull();
  });

  it("A non può segnare la propria recensione come verificata o cambiarne i voti utili", async () => {
    const verification = await a.client.from("reviews").update({ verification: "approved" } as never).eq("id", reviewOfA);
    expect(verification.error?.code).toBe("42501");
    const votes = await a.client.from("reviews").update({ upvotes: 999 } as never).eq("id", reviewOfA);
    expect(votes.error?.code).toBe("42501");
    const hidden = await a.client.from("reviews").update({ is_hidden: true } as never).eq("id", reviewOfA);
    expect(hidden.error?.code).toBe("42501");
    const r = await getReview(reviewOfA);
    expect(r.verification).toBe("none");
    expect(r.upvotes).toBe(0);
  });

  it("non si recensisce un locale non pubblicato", async () => {
    const { error } = await a.client.from("reviews").insert(reviewInput(pending, a.id));
    expect(error).not.toBeNull();
  });

  it("A può modificare la propria recensione", async () => {
    const { data, error } = await a.client
      .from("reviews")
      .update({ rating_meat: 9 })
      .eq("id", reviewOfA)
      .select("rating_meat")
      .single();
    expect(error).toBeNull();
    expect(data?.rating_meat).toBe(9);
  });
});

describe("voti", () => {
  it("A non può votare la propria recensione", async () => {
    const { error } = await a.client.from("review_votes").insert({ review_id: reviewOfA, user_id: a.id, value: 1 });
    expect(error).not.toBeNull();
  });

  it("A non può votare a nome di B", async () => {
    const { error } = await a.client.from("review_votes").insert({ review_id: reviewOfB, user_id: b.id, value: 1 });
    expect(error).not.toBeNull();
  });

  it("A può votare la recensione di B, e il contatore lo calcola il DB", async () => {
    const { error } = await a.client.from("review_votes").insert({ review_id: reviewOfB, user_id: a.id, value: 1 });
    expect(error).toBeNull();
    expect((await getReview(reviewOfB)).upvotes).toBe(1);
  });

  it("B non può cambiare o togliere il voto di A", async () => {
    await b.client.from("review_votes").update({ value: -1 }).eq("review_id", reviewOfB).eq("user_id", a.id);
    await b.client.from("review_votes").delete().eq("review_id", reviewOfB).eq("user_id", a.id);
    const r = await getReview(reviewOfB);
    expect(r.upvotes).toBe(1);
    expect(r.downvotes).toBe(0);
  });
});

describe("profili", () => {
  it("A non può cambiarsi ruolo, trust_points, is_inspector o penalità", async () => {
    for (const patch of [
      { role: "admin" },
      { trust_points: 9999 },
      { is_inspector: true },
      { hidden_reviews: 0 },
    ]) {
      const { error } = await a.client.from("profiles").update(patch as never).eq("id", a.id);
      expect(error?.code, JSON.stringify(patch)).toBe("42501");
    }
    const p = await getProfile(a.id);
    expect(p.role).toBe("user");
    expect(p.is_inspector).toBe(false);
    expect(p.trust_points).toBeLessThan(9999);
  });

  it("A può cambiare il proprio username ma non quello di B", async () => {
    const mine = await a.client.from("profiles").update({ username: `a_${Date.now() % 1e8}` }).eq("id", a.id).select();
    expect(mine.error).toBeNull();
    expect(mine.data).toHaveLength(1);

    const before = (await getProfile(b.id)).username;
    const theirs = await a.client.from("profiles").update({ username: "rubato_da_a" }).eq("id", b.id).select();
    expect(theirs.data ?? []).toHaveLength(0);
    expect((await getProfile(b.id)).username).toBe(before);
  });

  it("A non può chiamare le funzioni admin", async () => {
    const role = await a.client.rpc("admin_set_role", { p_user: a.id, p_role: "admin" });
    expect(role.error).not.toBeNull();
    const hide = await a.client.rpc("admin_set_review_hidden", { p_review: reviewOfB, p_hidden: true });
    expect(hide.error).not.toBeNull();
    expect((await getProfile(a.id)).role).toBe("user");
    expect((await getReview(reviewOfB)).is_hidden).toBe(false);
  });

  it("le funzioni interne di ricalcolo non sono esposte", async () => {
    const { error } = await a.client.rpc("recompute_trust" as never, { p_user: a.id } as never);
    expect(error).not.toBeNull();
  });
});

describe("locali", () => {
  it("un visitatore non vede i locali in attesa", async () => {
    const { data } = await anonClient().from("places").select("id").eq("id", pending);
    expect(data ?? []).toHaveLength(0);
  });

  it("A può proporre un locale solo come 'pending' e lo vede solo lui (e gli admin)", async () => {
    const insertPublished = await a.client.from("places").insert({
      name: "Proposto Pubblicato",
      address: "Via della Prova 2",
      neighborhood: "Altro",
      lat: 41.9,
      lng: 12.5,
      created_by: a.id,
      status: "published",
    } as never);
    expect(insertPublished.error).not.toBeNull();

    const ok = await a.client
      .from("places")
      .insert({ name: "Proposto da A", address: "Via della Prova 3", neighborhood: "Altro", lat: 41.91, lng: 12.51, created_by: a.id })
      .select("id, status, slug")
      .single();
    expect(ok.error).toBeNull();
    expect(ok.data?.status).toBe("pending");
    expect(ok.data?.slug).toMatch(/^proposto-da-a-[a-z0-9]{5}$/);
    places.push(ok.data!.id);

    const byB = await b.client.from("places").select("id").eq("id", ok.data!.id);
    expect(byB.data ?? []).toHaveLength(0);
    const byAdmin = await admin.client.from("places").select("id").eq("id", ok.data!.id);
    expect(byAdmin.data).toHaveLength(1);
  });

  it("A non può pubblicare un locale", async () => {
    await a.client.from("places").update({ status: "published" } as never).eq("id", pending);
    const { data } = await serviceClient().from("places").select("status").eq("id", pending).single();
    expect(data?.status).toBe("pending");
  });
});

describe("recensioni nascoste, segnalazioni e log admin", () => {
  it("una recensione nascosta la vedono solo l'autore e gli admin; l'autore perde 30 punti", async () => {
    const before = (await getProfile(b.id)).trust_points;
    const { error } = await admin.client.rpc("admin_set_review_hidden", { p_review: reviewOfB, p_hidden: true, p_note: "test" });
    expect(error).toBeNull();

    const anonView = await anonClient().from("reviews").select("id").eq("id", reviewOfB);
    expect(anonView.data ?? []).toHaveLength(0);
    const aView = await a.client.from("reviews").select("id").eq("id", reviewOfB);
    expect(aView.data ?? []).toHaveLength(0);
    const bView = await b.client.from("reviews").select("id").eq("id", reviewOfB);
    expect(bView.data).toHaveLength(1);

    const after = await getProfile(b.id);
    expect(after.hidden_reviews).toBe(1);
    // perde i +5 della recensione visibile, gli eventuali voti utili e prende −30
    expect(after.trust_points).toBeLessThanOrEqual(before - 35);
  });

  it("cancellare la recensione nascosta non toglie la penalità", async () => {
    const del = await b.client.from("reviews").delete().eq("id", reviewOfB);
    expect(del.error).toBeNull();
    const p = await getProfile(b.id);
    expect(p.hidden_reviews).toBe(1);
    expect(p.trust_points).toBe(-30);
  });

  it("le segnalazioni di A non le vede B; gli admin sì", async () => {
    const { data, error } = await a.client
      .from("reports")
      .insert({ reporter_id: a.id, place_id: published, reason: "Orari sbagliati sulla scheda" })
      .select("id")
      .single();
    expect(error).toBeNull();

    const dup = await a.client.from("reports").insert({ reporter_id: a.id, place_id: published, reason: "Di nuovo" });
    expect(dup.error).not.toBeNull();

    expect((await b.client.from("reports").select("id").eq("id", data!.id)).data ?? []).toHaveLength(0);
    expect((await admin.client.from("reports").select("id").eq("id", data!.id)).data).toHaveLength(1);
  });

  it("admin_log è leggibile solo dagli admin e nessuno ci scrive direttamente", async () => {
    expect((await a.client.from("admin_log").select("id")).data ?? []).toHaveLength(0);
    const adminView = await admin.client.from("admin_log").select("action, admin_id").eq("admin_id", admin.id);
    expect(adminView.data?.map((r) => r.action)).toContain("review_hide");

    const forged = await admin.client
      .from("admin_log")
      .insert({ admin_id: admin.id, action: "fake", target_type: "x", target_id: "y" } as never);
    expect(forged.error).not.toBeNull();
  });
});
