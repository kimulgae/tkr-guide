import siteDbRaw from "@/data/site_db.json";
import UnitEncyclopedia from "@/components/UnitEncyclopedia";
import { SiteDB } from "@/types/db";

const siteDb = siteDbRaw as unknown as SiteDB;

export default function HomePage() {
  return <UnitEncyclopedia units={siteDb.units} />;
}