export async function hashSelfOrderPassword(phone: string, password: string) {
  const normalizedPhone = phone.trim();
  const normalizedPassword = password.trim();

  const encoder = new TextEncoder();
  const data = encoder.encode(`${normalizedPhone}:${normalizedPassword}`);

  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));

  return hashArray.map((byte) => byte.toString(16).padStart(2, "0")).join("");
}