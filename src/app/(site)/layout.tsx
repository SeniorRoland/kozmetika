import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import CookieConsent from "@/components/consent/CookieConsent";
import { getOpeningHours } from "@/lib/data";

// A tartalmi oldalak (főoldal, kezelések, árlista, kapcsolat) gyorsítótárból jönnek. Az admin
// mentéskor azonnal frissíti őket (revalidatePath), ez az óránkénti frissítés csak biztonsági háló.
// A foglalási oldalak a kérés paraméterei miatt továbbra is minden kérésre renderelnek.
export const revalidate = 3600;

export default async function SiteLayout({ children }: LayoutProps<"/">) {
  const hours = await getOpeningHours();
  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter hours={hours} />
      <CookieConsent />
    </>
  );
}
