import assert from "node:assert/strict";
import { CONSULTANT_LANDING_CARD_KEYS } from "./consultantLandingCards.js";

{
  assert.deepEqual(CONSULTANT_LANDING_CARD_KEYS, [
    "summary",
    "drafts",
    "renewals",
    "vouchers",
    "mapToCoa",
  ]);
  console.log("PASS keeps the consultant landing cards in the intended order");
}

{
  assert.equal(
    CONSULTANT_LANDING_CARD_KEYS[CONSULTANT_LANDING_CARD_KEYS.length - 1],
    "mapToCoa",
  );
  console.log("PASS keeps map to chart of accounts as the last consultant landing card");
}
