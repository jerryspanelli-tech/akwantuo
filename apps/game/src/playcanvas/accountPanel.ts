import {
  getAkwantuoSession,
  loadEconomyState,
  loadPlayerProfile,
  resendAkwantuoConfirmation,
  sendAkwantuoPasswordReset,
  signInAkwantuo,
  signOutAkwantuo,
  signUpAkwantuo,
  completeAkwantuoPasswordRecovery,
  completeAkwantuoEmailConfirmation,
  type AkwantuoSession
} from "../services/supabase";
import { validateAccountCredentials, validateAccountRegistration } from "./accountValidation";

const escapeHtml = (value: string): string => value.replace(/[&<>"']/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[character] as string));

export function attachAccountPanel(): void {
  const trigger = document.querySelector<HTMLButtonElement>("#account-toggle");
  const panel = document.querySelector<HTMLElement>("#account-panel");
  const close = document.querySelector<HTMLButtonElement>("#account-close");
  const form = document.querySelector<HTMLFormElement>("#account-form");
  const emailInput = document.querySelector<HTMLInputElement>("#account-email");
  const passwordInput = document.querySelector<HTMLInputElement>("#account-password");
  const nameInput = document.querySelector<HTMLInputElement>("#account-display-name");
  const signupButton = document.querySelector<HTMLButtonElement>("#account-signup");
  const resetButton = document.querySelector<HTMLButtonElement>("#account-reset");
  const resendButton = document.querySelector<HTMLButtonElement>("#account-resend");
  const signoutButton = document.querySelector<HTMLButtonElement>("#account-signout");
  const recoveryForm = document.querySelector<HTMLFormElement>("#account-recovery-form");
  const recoveryPassword = document.querySelector<HTMLInputElement>("#account-new-password");
  const status = document.querySelector<HTMLElement>("#account-status");
  const summary = document.querySelector<HTMLElement>("#account-summary");
  if (!trigger || !panel || !close || !form || !emailInput || !passwordInput ||
      !nameInput || !signupButton || !resetButton || !resendButton || !signoutButton ||
      !recoveryForm || !recoveryPassword || !status || !summary) return;

  let session: AkwantuoSession | null = null;
  let busy = false;

  const showPanel = (visible: boolean): void => {
    panel.hidden = !visible;
    trigger.setAttribute("aria-expanded", String(visible));
    if (visible) void refreshAccount();
  };
  const setBusy = (value: boolean): void => {
    busy = value;
    for (const control of [form.querySelector<HTMLButtonElement>("[type=submit]"), signupButton,
      resetButton, resendButton, signoutButton, recoveryForm.querySelector<HTMLButtonElement>("[type=submit]")]) {
      if (control) control.disabled = value;
    }
  };
  const setStatus = (message: string, isError = false): void => {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "info";
  };
  const showSignedIn = async (active: AkwantuoSession): Promise<void> => {
    session = active;
    trigger.innerHTML = "ACCOUNT <small>CONNECTED</small>";
    signoutButton.hidden = false;
    resendButton.hidden = true;
    const [profile, economy] = await Promise.all([
      loadPlayerProfile(active).catch(() => null),
      loadEconomyState(active).catch(() => null)
    ]);
    const displayName = profile?.display_name || active.user.user_metadata?.display_name ||
      active.user.email?.split("@")[0] || "AKWANTUO player";
    const wallet = economy?.wallet?.balance_pesewas;
    const inventoryCount = economy?.inventory?.reduce((total, item) => total + item.quantity, 0) ?? 0;
    const assetCount = economy?.owned_assets?.length ?? 0;
    summary.innerHTML = `<strong>${escapeHtml(String(displayName))}</strong><span>${escapeHtml(active.user.email || "")}</span>
      <div class="account-stats">
        <div><small>WALLET</small><b>${wallet === undefined ? "—" : `GH₵${(wallet / 100).toFixed(2)}`}</b></div>
        <div><small>ITEMS</small><b>${inventoryCount}</b></div>
        <div><small>OWNED ASSETS</small><b>${assetCount}</b></div>
      </div>`;
    setStatus("Your existing AKWANTUO account is connected. Cloud data is read from your account.");
  };
  const refreshAccount = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const active = await getAkwantuoSession();
      if (!active) {
        session = null;
        trigger.innerHTML = "ACCOUNT <small>ONLINE SAVE</small>";
        signoutButton.hidden = true;
        summary.textContent = "Sign in to sync your character, wallet, inventory and owned properties.";
        setStatus("Sign in or create an account to connect your AKWANTUO progress.");
      } else {
        await showSignedIn(active);
      }
    } catch {
      setStatus("Could not load account details. Check your connection and try again.", true);
    } finally {
      setBusy(false);
    }
  };

  trigger.addEventListener("click", () => showPanel(panel.hidden === true));
  close.addEventListener("click", () => showPanel(false));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const validationError = validateAccountCredentials(email, password);
    if (validationError) {
      setStatus(validationError, true);
      return;
    }
    setBusy(true);
    setStatus("Signing in to AKWANTUO…");
    try {
      const active = await signInAkwantuo(email, password);
      await showSignedIn(active);
      passwordInput.value = "";
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Sign-in failed. Please try again.", true);
    } finally {
      setBusy(false);
    }
  });

  signupButton.addEventListener("click", async () => {
    if (busy) return;
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const displayName = nameInput.value.trim();
    const validationError = validateAccountRegistration(email, password, displayName);
    if (validationError) {
      setStatus(validationError, true);
      return;
    }
    setBusy(true);
    setStatus("Creating your AKWANTUO account…");
    try {
      const result = await signUpAkwantuo(email, password, displayName);
      if (!result.session) {
        setStatus("Account created. Check your email to confirm it, then return to sign in.");
        resendButton.hidden = false;
      } else {
        await showSignedIn(result.session);
        passwordInput.value = "";
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Account creation failed. Please try again.", true);
    } finally {
      setBusy(false);
    }
  });

  resetButton.addEventListener("click", async () => {
    if (busy) return;
    const email = emailInput.value.trim();
    if (!email) {
      setStatus("Enter your email address first so we know where to send the reset link.", true);
      emailInput.focus();
      return;
    }
    setBusy(true);
    setStatus("Sending your password reset email…");
    try {
      await sendAkwantuoPasswordReset(email);
      setStatus("Password reset email sent. Open the link in that email to choose a new password.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not send the reset email.", true);
    } finally {
      setBusy(false);
    }
  });

  resendButton.addEventListener("click", async () => {
    if (busy) return;
    const email = emailInput.value.trim();
    if (!email) {
      setStatus("Enter the email address used to create your account.", true);
      return;
    }
    setBusy(true);
    try {
      await resendAkwantuoConfirmation(email);
      setStatus("If that account needs confirmation, a new confirmation email has been sent.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not resend the confirmation email.", true);
    } finally {
      setBusy(false);
    }
  });

  recoveryForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;
    const password = recoveryPassword.value;
    if (password.length < 8) {
      setStatus("Your new password must be at least 8 characters.", true);
      return;
    }
    setBusy(true);
    try {
      const active = await completeAkwantuoPasswordRecovery(password);
      recoveryForm.hidden = true;
      form.hidden = false;
      await showSignedIn(active);
      recoveryPassword.value = "";
      setStatus("Password updated. Your AKWANTUO account is ready.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Password update failed. Request a new reset link.", true);
    } finally {
      setBusy(false);
    }
  });

  signoutButton.addEventListener("click", async () => {
    if (busy) return;
    setBusy(true);
    setStatus("Signing out on this device…");
    try {
      await signOutAkwantuo();
      session = null;
      summary.textContent = "You are signed out on this device. Your cloud account and saved progress remain intact.";
      trigger.innerHTML = "ACCOUNT <small>ONLINE SAVE</small>";
      signoutButton.hidden = true;
      setStatus("Signed out on this device. Your AKWANTUO account and saved data have not been deleted.");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Could not complete sign out.", true);
    } finally {
      setBusy(false);
    }
  });

  const callbackParams = new URLSearchParams(window.location.hash.slice(1));
  const callbackType = callbackParams.get("type");
  if (callbackType === "signup" || callbackType === "invite") {
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    setBusy(true);
    setStatus("Confirming your email and connecting your AKWANTUO account…");
    void (async () => {
      try {
        const active = await completeAkwantuoEmailConfirmation();
        if (!active) throw new Error("This confirmation link is missing or has expired. Request a new one.");
        await showSignedIn(active);
        setStatus("Email confirmed. Your AKWANTUO account is connected and ready.");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Email confirmation failed. Request a new confirmation email.", true);
      } finally {
        setBusy(false);
      }
    })();
  } else if (callbackType === "recovery") {
    form.hidden = true;
    recoveryForm.hidden = false;
    showPanel(true);
    setStatus("Choose a new password for your AKWANTUO account.");
  } else {
    void refreshAccount();
  }
}
