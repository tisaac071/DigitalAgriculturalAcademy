import { cookies } from "next/headers";
import { changeLanguage } from "@/app/actions/language";

const languages = ["English", "Luganda", "Runyakitara", "Lumasaba", "Lugbara", "Swahili"];

export async function LanguageSwitcher({ preferredLanguage }: { preferredLanguage?: string }) {
  const cookieStore = await cookies();
  const savedLanguage = preferredLanguage ?? cookieStore.get("daa_language")?.value;
  const language = languages.includes(savedLanguage ?? "") ? savedLanguage : "English";
  return (
    <form className="language-switcher" action={changeLanguage}>
      <label className="sr-only" htmlFor="site-language">Preferred language</label>
      <select id="site-language" className="input" name="language" defaultValue={language}>
        {languages.map((option) => <option key={option}>{option}</option>)}
      </select>
      <button className="text-button" type="submit">Set</button>
    </form>
  );
}
