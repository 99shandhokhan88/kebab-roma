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

/** Flusso di verifica (SPEC §3, §4) e privacy delle foto nel bucket privato. */
let a: TestUser;
let b: TestUser;
let admin: TestUser;
const places: string[] = [];
let reviewOfB: string;
let photoPath: string;

const fakeWebp = () => new Blob([new Uint8Array([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80])], { type: "image/webp" });

beforeAll(async () => {
  [a, b, admin] = await Promise.all([createTestUser("va"), createTestUser("vb"), createTestUser("vadmin")]);
  await makeAdmin(admin.id);
  await ageProfile(b.id);
  const place = await createPlace("published");
  places.push(place);
  const r = await b.client.from("reviews").insert(reviewInput(place, b.id, 8)).select("id").single();
  if (r.error) throw r.error;
  reviewOfB = r.data.id;
  photoPath = `${b.id}/${reviewOfB}/scontrino.webp`;
});

afterAll(async () => {
  await serviceClient().storage.from("verifications").remove([photoPath, `${b.id}/${reviewOfB}/secondo.webp`]);
  await deleteTestUsers([a, b, admin]);
  await deletePlaces(places);
});

describe("storage: bucket privato verifications", () => {
  it("B carica la foto solo nella propria cartella", async () => {
    const own = await b.client.storage.from("verifications").upload(photoPath, fakeWebp(), { contentType: "image/webp" });
    expect(own.error).toBeNull();

    const intoOther = await a.client.storage
      .from("verifications")
      .upload(`${b.id}/${reviewOfB}/intruso.webp`, fakeWebp(), { contentType: "image/webp" });
    expect(intoOther.error).not.toBeNull();
  });

  it("A non può leggere la foto di verifica di B (né scaricarla né firmarla)", async () => {
    const download = await a.client.storage.from("verifications").download(photoPath);
    expect(download.error).not.toBeNull();
    const signed = await a.client.storage.from("verifications").createSignedUrl(photoPath, 60);
    expect(signed.error).not.toBeNull();
    const list = await a.client.storage.from("verifications").list(b.id);
    expect(list.data ?? []).toHaveLength(0);
  });

  it("nemmeno l'autore rilegge la propria foto; l'admin sì, con URL firmato", async () => {
    const own = await b.client.storage.from("verifications").download(photoPath);
    expect(own.error).not.toBeNull();
    const signed = await admin.client.storage.from("verifications").createSignedUrl(photoPath, 60);
    expect(signed.error).toBeNull();
    expect(signed.data?.signedUrl).toContain("token=");
  });

  it("il bucket rifiuta file che non sono immagini", async () => {
    const res = await b.client.storage
      .from("verifications")
      .upload(`${b.id}/${reviewOfB}/doc.pdf`, new Blob(["%PDF"], { type: "application/pdf" }), {
        contentType: "application/pdf",
      });
    expect(res.error).not.toBeNull();
  });
});

describe("richiesta e decisione", () => {
  it("A non può chiedere la verifica della recensione di B", async () => {
    const { error } = await a.client.rpc("request_verification", { p_review: reviewOfB, p_photo_path: photoPath });
    expect(error).not.toBeNull();
  });

  it("il percorso della foto deve essere quello dell'autore e della recensione", async () => {
    const { error } = await b.client.rpc("request_verification", {
      p_review: reviewOfB,
      p_photo_path: `${b.id}/altra-recensione/scontrino.webp`,
    });
    expect(error).not.toBeNull();
  });

  let verificationId: string;

  it("B chiede la verifica: la recensione passa a 'pending'", async () => {
    const { data, error } = await b.client.rpc("request_verification", { p_review: reviewOfB, p_photo_path: photoPath });
    expect(error).toBeNull();
    verificationId = data as string;
    expect((await getReview(reviewOfB)).verification).toBe("pending");

    const again = await b.client.rpc("request_verification", { p_review: reviewOfB, p_photo_path: photoPath });
    expect(again.error).not.toBeNull();
  });

  it("B non può approvarsi la verifica (né via funzione né via tabella)", async () => {
    const rpc = await b.client.rpc("admin_decide_verification", { p_verification: verificationId, p_decision: "approved" });
    expect(rpc.error).not.toBeNull();
    const direct = await b.client.from("verifications").update({ decision: "approved" } as never).eq("id", verificationId);
    expect(direct.error).not.toBeNull();
    expect((await getReview(reviewOfB)).verification).toBe("pending");
  });

  it("l'admin rifiuta: −10 permanenti, motivo obbligatorio, scritto nel log", async () => {
    const noReason = await admin.client.rpc("admin_decide_verification", {
      p_verification: verificationId,
      p_decision: "rejected",
    });
    expect(noReason.error).not.toBeNull();

    const before = (await getProfile(b.id)).trust_points;
    const { error } = await admin.client.rpc("admin_decide_verification", {
      p_verification: verificationId,
      p_decision: "rejected",
      p_reason: "Data dello scontrino non leggibile",
    });
    expect(error).toBeNull();
    const after = await getProfile(b.id);
    expect(after.rejected_verifications).toBe(1);
    expect(after.trust_points).toBe(before - 10);

    const log = await admin.client.from("admin_log").select("action").eq("target_id", verificationId);
    expect(log.data?.map((r) => r.action)).toEqual(["verification_rejected"]);
  });

  it("modificare i voti dopo un rifiuto non toglie la penalità", async () => {
    await b.client.from("reviews").update({ rating_meat: 5 }).eq("id", reviewOfB);
    expect((await getProfile(b.id)).rejected_verifications).toBe(1);
  });

  it("nuova richiesta approvata: +15, peso 2.5 nel punteggio, poi annullata se cambiano i voti", async () => {
    const second = `${b.id}/${reviewOfB}/secondo.webp`;
    await b.client.storage.from("verifications").upload(second, fakeWebp(), { contentType: "image/webp" });
    const req = await b.client.rpc("request_verification", { p_review: reviewOfB, p_photo_path: second });
    expect(req.error).toBeNull();

    const before = await getProfile(b.id);
    const ok = await admin.client.rpc("admin_decide_verification", {
      p_verification: req.data as string,
      p_decision: "approved",
    });
    expect(ok.error).toBeNull();

    const review = await getReview(reviewOfB);
    expect(review.verification).toBe("approved");
    const after = await getProfile(b.id);
    expect(after.verified_review_count).toBe(1);
    expect(after.trust_points).toBe(before.trust_points + 15);

    const { data: place } = await serviceClient()
      .from("places")
      .select("verified_count")
      .eq("id", review.place_id)
      .single();
    expect(place?.verified_count).toBe(1);

    // cambiare i voti annulla la verifica: si perdono i +15, la richiesta resta nello storico come 'none'
    await b.client.from("reviews").update({ rating_sauce: 4 }).eq("id", reviewOfB);
    expect((await getReview(reviewOfB)).verification).toBe("none");
    expect((await getProfile(b.id)).trust_points).toBe(before.trust_points);
    const history = await admin.client
      .from("verifications")
      .select("decision")
      .eq("review_id", reviewOfB)
      .order("submitted_at");
    expect(history.data?.map((v) => v.decision)).toEqual(["rejected", "none"]);
  });
});
