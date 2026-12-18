import { cookies } from "next/headers";

export const supportedLanguages = ["English", "Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"] as const;

export async function getPreferredLanguage() {
  const language = (await cookies()).get("daa_language")?.value;
  return supportedLanguages.find((supported) => supported === language) ?? "English";
}
