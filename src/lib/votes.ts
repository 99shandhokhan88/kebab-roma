/** Voti utile/non utile (SPEC §6): ripremere lo stesso voto lo toglie. Funzioni pure. */

export type VoteValue = 1 | -1;
export type MyVote = VoteValue | 0;

export type VoteState = { up: number; down: number; mine: MyVote };

/** Cosa fare sul DB quando l'utente preme `pressed` avendo già votato `current`. */
export function voteOperation(current: MyVote, pressed: VoteValue): "insert" | "update" | "delete" {
  if (current === 0) return "insert";
  return current === pressed ? "delete" : "update";
}

/** Stato dopo la pressione (usato per l'aggiornamento ottimistico). */
export function applyVote(state: VoteState, pressed: VoteValue): VoteState {
  let { up, down } = state;
  if (state.mine === 1) up -= 1;
  if (state.mine === -1) down -= 1;
  const mine: MyVote = state.mine === pressed ? 0 : pressed;
  if (mine === 1) up += 1;
  if (mine === -1) down += 1;
  return { up: Math.max(0, up), down: Math.max(0, down), mine };
}
