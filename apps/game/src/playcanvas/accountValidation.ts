export function validateAccountCredentials(email: string, password: string): string | null {
  const normalizedEmail = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return "Enter a valid email address.";
  if (password.length < 8) return "Your password must be at least 8 characters.";
  return null;
}

export function validateAccountRegistration(email: string, password: string, displayName: string): string | null {
  const credentialsError = validateAccountCredentials(email, password);
  if (credentialsError) return credentialsError;
  if (!displayName.trim()) return "Enter a player name to create your account.";
  if (displayName.trim().length > 40) return "Your player name must be 40 characters or fewer.";
  return null;
}
