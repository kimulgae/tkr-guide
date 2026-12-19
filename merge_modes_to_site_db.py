import json
from pathlib import Path

JSON_DIR = Path(r"D:\threec3\tables_json")
# D:\threec3\site_db.json 또는 D:\threec3\src\data\site_db.json 자동 탐색
SCRIPT_DIR = Path(__file__).resolve().parent
CANDIDATE_DB_PATHS = [
    SCRIPT_DIR / "src" / "data" / "site_db.json",
    Path(r"D:\tkr-guide\src\data\site_db.json"),
    Path(r"D:\threec3\site_db.json"),
]


def load_table(filename: str):
    path = JSON_DIR / filename
    if not path.exists():
        print(f"[건너뜀] {filename} 없음")
        return []
    with open(path, "r", encoding="utf-8") as fp:
        data = json.load(fp)
    if isinstance(data, list):
        return data
    if isinstance(data, dict):
        return list(data.values())
    return []


def to_float(v, default=0.0):
    try:
        s = str(v).strip()
        return float(s) if s != "" else default
    except (ValueError, TypeError):
        return default


def to_int(v, default=0):
    try:
        s = str(v).strip()
        return int(float(s)) if s != "" else default
    except (ValueError, TypeError):
        return default


def parse_triplet(val):
    parts = [to_float(x, 0.0) for x in str(val or "").split(",")]
    while len(parts) < 3:
        parts.append(0.0)
    return parts[:3]


def main():
    site_db_path = next((p for p in CANDIDATE_DB_PATHS if p.exists()), None)
    if site_db_path is None:
        raise FileNotFoundError(
            f"site_db.json을 찾을 수 없습니다. 확인한 경로: {[str(p) for p in CANDIDATE_DB_PATHS]}"
        )

    with open(site_db_path, "r", encoding="utf-8") as fp:
        site_db = json.load(fp)

    # 1. 콘텐츠별 단계 스케일 공식 (content_battle_scaleTable.json)
    mode_name_map = {
        "메인스테이지": "stage",
        "격전": "skirmish",
        "시련": "trial",
        "패왕 결전": "overlord",
        "패왕결전": "overlord",
    }
    battle_scales = {}
    for r in load_table("content_battle_scaleTable.json"):
        cname = str(r.get("던전종류", "")).strip()
        key = mode_name_map.get(cname)
        if not key:
            continue
        hp_a, atk_a, def_a = parse_triplet(r.get("적 스텟들a"))
        hp_b, atk_b, def_b = parse_triplet(r.get("적 스텟들b"))
        hp_c, atk_c, def_c = parse_triplet(r.get("적 스텟들c"))
        battle_scales[key] = {
            "id": str(r.get("id", "")),
            "name": cname,
            "hp": {"a": hp_a, "b": hp_b, "c": hp_c},
            "atk": {"a": atk_a, "b": atk_b, "c": atk_c},
            "def": {"a": def_a, "b": def_b, "c": def_c},
            "enemyKa": to_float(r.get("적군Ka"), 50.0),
            "kb": to_float(r.get("Kb"), 0.0),
            "kc": to_float(r.get("Kc"), 1.0),
            "allyKa": to_float(r.get("아군Ka"), 0.0),
        }
    if battle_scales:
        site_db["battleScales"] = battle_scales

    # 2. 대장군 레벨 (0~5)
    gg_levels = sorted(
        [
            {
                "level": to_int(r.get("level"), 0),
                "atkB": to_float(r.get("atk_b"), 0.0),
                "hpMaxB": to_float(r.get("hp_max_b"), 0.0),
                "defB": to_float(r.get("def_b"), 0.0),
                "energyCostReduce": to_int(r.get("energy_cost_reduce"), 0),
                "bannerSlotCount": to_int(r.get("banner_slot_count"), 0),
                "bannerMaxGrade": str(r.get("banner_max_grade", "")).strip(),
            }
            for r in load_table("grand_general_levelTable.json")
        ],
        key=lambda x: x["level"],
    )
    if gg_levels:
        site_db["grandGeneralLevels"] = gg_levels

    # 3. 성급 스탯 배율 (1~20성)
    star_stats = sorted(
        [
            {
                "star": to_int(r.get("id"), 1),
                "Normal": to_float(r.get("stat_normal"), 100.0),
                "Advanced": to_float(r.get("stat_advanced"), 100.0),
                "Rare": to_float(r.get("stat_rare"), 100.0),
                "Hero": to_float(r.get("stat_hero"), 100.0),
                "Legendary": to_float(r.get("stat_legendary"), 100.0),
                "Mythic": to_float(r.get("stat_mythic"), 100.0),
            }
            for r in load_table("unit_star_statTable.json")
        ],
        key=lambda x: x["star"],
    )
    if star_stats:
        site_db["unitStarStats"] = star_stats

    # 4. 메인 스테이지 성장 곡선 (일반 적 성장 + 보스 성장 + 톱니형 벽 보스)
    enemy_growth = sorted(
        [
            {
                "stageFrom": to_int(r.get("stage_from"), 1),
                "c": to_float(r.get("c"), 1.0088),
                "defC": to_float(r.get("def_c"), 1.002059),
            }
            for r in load_table("main_stage_enemy_growthTable.json")
        ],
        key=lambda x: x["stageFrom"],
    )
    boss_growth = sorted(
        [
            {
                "stageFrom": to_int(r.get("stage_from"), 1),
                "hpC": to_float(r.get("hp_c"), 1.0),
            }
            for r in load_table("main_stage_boss_growthTable.json")
        ],
        key=lambda x: x["stageFrom"],
    )
    boss_balance_raw = load_table("main_stage_boss_balanceTable.json")
    max_stage = 5000
    overrides = {}
    gate_bosses = []
    for r in boss_balance_raw:
        st = to_int(r.get("stage") or r.get("id"), 0)
        if st <= 0:
            continue
        if st > max_stage:
            max_stage = st
        hp_m = to_float(r.get("hp_multiplier"), 1.0)
        atk_m = to_float(r.get("atk_multiplier"), 1.0)
        def_m = to_float(r.get("def_multiplier"), 1.0)
        memo = str(r.get("memo", "")).strip()
        is_gate = (str(r.get("hp_multiplier", "")).strip() != "" and hp_m > 1.01) or any(
            k in memo for k in ("벽", "턱", "챕터 보스", "체크포인트")
        )
        if is_gate or hp_m != 1.0 or def_m != 1.0:
            overrides[str(st)] = {
                "hpMul": round(hp_m, 4),
                "atkMul": round(atk_m, 4),
                "defMul": round(def_m, 4),
                "isGate": is_gate,
                "memo": memo,
            }
        if is_gate:
            gate_bosses.append(
                {
                    "stage": st,
                    "hpMul": round(hp_m, 4),
                    "atkMul": round(atk_m, 4),
                    "memo": memo or "게이트 보스",
                }
            )
    gate_bosses.sort(key=lambda x: x["stage"])
    if enemy_growth or boss_growth or gate_bosses:
        site_db["stageData"] = {
            "maxStage": max_stage,
            "enemyGrowth": enemy_growth,
            "bossGrowth": boss_growth,
            "overrides": overrides,
            "gateBosses": gate_bosses,
        }

    # 5. 격전 (clash_waveTable)
    clash_waves = []
    for r in load_table("clash_waveTable.json"):
        def cnt(spec):
            t = 0
            for part in str(spec or "").split("|"):
                if "," in part:
                    t += to_int(part.split(",")[1], 0)
            return t

        top_c, mid_c, bot_c = cnt(r.get("top_monster")), cnt(r.get("middle_monster")), cnt(r.get("bottom_monster"))
        clash_waves.append(
            {
                "wave": to_int(r.get("id"), 1),
                "statMul": to_float(r.get("stat_mul"), 1.0),
                "topCount": top_c,
                "midCount": mid_c,
                "botCount": bot_c,
                "totalMonsters": top_c + mid_c + bot_c,
            }
        )
    if clash_waves:
        clash_waves.sort(key=lambda x: x["wave"])
        site_db["clashWaves"] = clash_waves

    # 6. 시련 (dungeon_trialTable)
    trial_stages = sorted(
        [
            {
                "floor": to_int(r.get("id"), 1),
                "monsterUnitId": str(r.get("monster_unit_id", "")),
            }
            for r in load_table("dungeon_trialTable.json")
        ],
        key=lambda x: x["floor"],
    )
    if trial_stages:
        site_db["trialStages"] = trial_stages

    # 7. 패왕결전 (hegemon_battle_phase_rewardTable)
    hegemon_phases = sorted(
        [
            {
                "phase": to_int(r.get("id"), 1),
                "hpPercent": to_float(r.get("hp_percent"), 10.0),
                "amount": to_int(r.get("amount"), 0),
            }
            for r in load_table("hegemon_battle_phase_rewardTable.json")
        ],
        key=lambda x: x["hpPercent"],
    )
    if hegemon_phases:
        site_db["hegemonPhases"] = hegemon_phases

    with open(site_db_path, "w", encoding="utf-8") as fp:
        json.dump(site_db, fp, ensure_ascii=False, separators=(",", ":"))

    print(f"[병합 완료] {site_db_path}")
    print(
        f"  - 콘텐츠 스케일(content_battle_scaleTable): {list(battle_scales.keys())}\n"
        f"  - 대장군 {len(gg_levels)}레벨, 성급 {len(star_stats)}단계, 벽 보스 {len(gate_bosses)}개\n"
        f"  - 격전 {len(clash_waves)}웨이브, 시련 {len(trial_stages)}단계, 패왕결전 {len(hegemon_phases)}페이즈"
    )


if __name__ == "__main__":
    main()
