import siteDbRaw from "@/data/site_db.json";
import DamageCalculator from "@/components/DamageCalculator";
import { SiteDB } from "@/types/db";

const siteDb = siteDbRaw as unknown as SiteDB;

export default function CalcPage() {
  return <DamageCalculator units={siteDb.units} />;
}