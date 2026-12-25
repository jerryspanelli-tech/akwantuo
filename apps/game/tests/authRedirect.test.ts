import test from "node:test";
import assert from "node:assert/strict";
import {
  AKWANTUO_AUTH_REDIRECT_URL,
  parseEmailConfirmationHash
} from "../src/services/authRedirect.ts";

test("uses the canonical PlayCanvas production callback", () => {
  assert.equal(
    AKWANTUO_AUTH_REDIRECT_URL,
    "https://akwantuo-zeta.vercel.app/playcanvas.html"
  );
});

test("reads signup confirmation tokens from the Supabase URL fragment", () => {
  assert.deepEqual(
    parseEmailConfirmationHash("#access_token=access123&refresh_token=refresh456&expires_in=1800&type=signup"),
    { accessToken: "access123", refreshToken: "refresh456", expiresIn: 1800 }
  );
});

test("does not treat unrelated auth fragments as email confirmation", () => {
  assert.equal(parseEmailConfirmationHash("#type=recovery&access_token=a&refresh_token=b"), null);
});

test("rejects incomplete signup confirmation fragments", () => {
  assert.throws(
    () => parseEmailConfirmationHash("#type=signup&access_token=access123"),
    /missing or expired/
  );
});
