import siteDbRaw from "@/data/site_db.json";
import DeckSimulator from "@/components/DeckSimulator";
import { SiteDB } from "@/types/db";

const siteDb = siteDbRaw as unknown as SiteDB;

export default function DeckPage() {
  return (
    <DeckSimulator
      units={siteDb.units}
      banners={siteDb.banners}
      aptitudeSets={siteDb.aptitudeSets}
      battleScales={siteDb.battleScales}
      grandGeneralLevels={siteDb.grandGeneralLevels}
      unitStarStats={siteDb.unitStarStats}
      stageData={siteDb.stageData}
      clashWaves={siteDb.clashWaves}
      trialStages={siteDb.trialStages}
      hegemonPhases={siteDb.hegemonPhases}
    />
  );
}
