import { localizedEnglish as j } from "./i18n";
import * as config from "./config";
import { DEL_FORMAT } from "./data/delBoss";
import { BOSS_SKILLS, ENDLESS_WINGS_EFFECT } from "./data/bossAbilities";
import { bossSkillCharge } from "./game/bossSkillRules";
import { getLevelConfig } from "./data/levels";
import { bossStatsAtRank, rankedBossFamily, tetrahedronChargeSpeedAtRank, dodecahedronAttacksAtRank } from "./bosses/bossRanks";
import { getEnemyDefinition } from "./registry/enemies";
import { enemyKindAtRank } from "./game/enemyIdentity";
import { detailText as l, detailField as f, detailNumber as n, detailAttackSpeed, skillChargeFields, sortDetailSections, type DetailSection } from "./encyclopediaSections";
import { detailRange } from "./encyclopediaRanges";
import { battlefieldRange, enemyContactRange, enemyMortarRange, enemyForwardRange } from "./enemyEncyclopediaDetails";
import type { RangeDefinition } from "./rangeGeometry";
import type { EncyclopediaEntry } from "./encyclopedia";
import type { BossSkillName } from "./types";

type BossIcon = NonNullable<EncyclopediaEntry["icon"]>;
export function bossPreviewStats(icon: BossIcon, level: number) {
  const base = rankedBossFamily(icon) ? bossStatsAtRank(icon, level) : config.CUBE_BOSS_STATS[icon];
  const phase = icon === "icosahedron" ? getLevelConfig("5-10").bossPhases![level - 1] : undefined;
  return { ...base, hp: phase?.maxHp ?? base.hp, armor: phase?.armor ?? base.armor,
    magicResistance: phase?.magicResistance ?? base.magicResistance, reduction: phase?.finalDamageReduction ?? 0 };
}

export function bossPreviewLimit(icon: BossIcon) {
  return icon === "icosahedron" ? getLevelConfig("5-10").bossPhases!.length : rankedBossFamily(icon) ? 999 : 1;
}

export function bossDetailSections(icon: BossIcon, level: number): DetailSection[] {
  const ico = icon === "icosahedron", rank = ico ? 3 : level;
  const hitboxCells = config.CUBE_BOSS_STATS[icon].hitboxCells;
  const contact: RangeDefinition = { shape: { kind: "rectangle", halfWidth: (hitboxCells ?? config.BOSS_HITBOX_WIDTH / config.CELL_WIDTH) / 2,
    halfHeight: (hitboxCells ?? config.BOSS_HITBOX_HEIGHT / config.CELL_HEIGHT) / 2 },
    label: { zh: "接触 Boss 碰撞体", en: "Contact with the Boss hitbox" } };
  const column: RangeDefinition = { shape: { kind: "column", halfWidth: .5 } };
  const sections: DetailSection[] = [{ title: l("常规攻击", j("Regular attack")), tag: l("接触伤害", j("Contact damage")), tone: "attack",
    fields: [f("攻击速度", j("Attack speed"), detailAttackSpeed(60 / config.CUBE_BOSS_CONTACT_INTERVAL, config.CUBE_BOSS_CONTACT_INTERVAL * 1000)),
      f("单次伤害", j("Per hit"), `${config.CUBE_BOSS_CONTACT_DAMAGE} ` + l("物理", j("physical"))),
      f("目标规则", j("Targeting"), l("接触碰撞体的塔；本体不可阻挡", j("Towers touching the hitbox; the Boss cannot be blocked")))], ranges: [detailRange(contact)] }];
  const passive = (zh: string, en: string, description: string, ranges: RangeDefinition[] = []) => sections.push({ title: l(zh, en), tag: l("被动／事件", j("Passive / event")), tone: "passive", fields: [], description, ranges: ranges.map(range => detailRange(range)) });
  const skill = (name: BossSkillName, description: string, range: RangeDefinition, condition?: string) => {
    const data = BOSS_SKILLS[name];
    sections.push({ title: l(data.name.zh, data.name.en), tag: l("技力技能（自动）", j("SP skill (Automatic)")), tone: "skill",
      fields: [...skillChargeFields(bossSkillCharge(name, icon, ico ? level - 1 : 0)),
        f("触发／回复条件", j("Trigger / recovery"), condition ?? l("满技力自动触发", j("Automatically at full SP")))], description, ranges: [detailRange(range)] });
  };
  if (ico) {
    passive("阶段规则", j("Phase rules"), l(`P${level}（常态全伤害减免 ${n(bossPreviewStats(icon, level).reduction * 100)}%）。转阶段清空敌怪并回到初始位置，波数与权重增长保留。P4 为最终金色血条。`,
      j("P{0} (Baseline damage reduction {1}%). Transitions clear enemies and return the Boss to its entry position without resetting waves or weight growth. P4 is the final gold bar.", [level, n(bossPreviewStats(icon, level).reduction * 100)])));
  }
  if (icon === "cube") {
    skill("promotion",
      l(`将 3 个不高于 ${rank} 级的可晋升小怪提升一级，优先高等级，再取最近。圆最高晋升到 IV。`, j("Promotes 3 eligible minions of rank {0} or lower; highest rank first, then nearest. Circles cap at IV.", [rank])), battlefieldRange,
      l("满技力且至少有 3 个合法目标", j("Full SP and at least 3 eligible targets")));
    skill("advance",
      l(`在自身前方一列的每行召唤一个 ${rank} 级正方形。`, j("Summons a rank {0} Square in each lane of the column ahead.", [rank])), column);
  }
  if (icon === "del") {
    skill("deleteFormat",
      l(`预警 3 秒，本体在 DEL 和灰色 NUL 字样之间故障闪烁。随后场上所有格子塔变为 NUL，持续 ${DEL_FORMAT.durationMs / 1000} 秒，每格只显示一个。期间攻击、技能、光环、阻挡和其他功能全部暂停，不会被敌方选中或命中，也不能擦除、升级或移动；NUL 格不能部署新塔，其他空格不受影响。结束后恢复原塔及其状态。边上的 = 不受影响。`,
        j("Warns for 3s, glitching between DEL and gray NUL. Then nullifies all grid towers for {0}s, displaying one NUL per occupied cell. All functions, blocking and targeting are suspended; towers cannot be attacked, erased, upgraded or moved, and their cells cannot receive new towers. Other empty cells remain usable. Original towers and state return afterward. Edge connectors (=) are unaffected.", [DEL_FORMAT.durationMs / 1000])),
      battlefieldRange,
      l("仅在生命严格低于 50% 时每秒恢复 1 技力，满技力自动释放。", j("Recovers 1 SP/s only below 50% HP; casts automatically at full SP.")));
    passive("25% 生命机制", j("25% HP event"), l("首次降至 25% 生命：沿用半血扫荡机制，改为第 1、7 行预警和清场。预警 3 秒后，无敌的 1×1 DEL 字样以速度 600 向左扫过，阻挡弹幕并封禁经过格子 40 秒，本体不动并保持无敌。字样离场后解除本次无敌，本体绿色闪烁，在这两行各召唤一个心形 I。",
      j("First reaching 25% HP: repeats the half-health sweep in lanes 1 and 7. After a 3s warning, invincible 1x1 DEL glyphs move left at speed 600, block projectiles and seal touched cells for 40s. The main Boss stays still and invincible until both leave, then flashes green and summons one Heart I in each lane.")), [battlefieldRange]);
    passive("50% 生命机制", j("50% HP event"), l("首次降至 50% 生命：本体留在原位并无敌，第 2、6 行红色预警 3 秒。随后各出现一个无敌的 DEL 字样，以速度 600 向左移动，碰撞箱为 1×1，可阻挡弹幕，经过的格子封禁 40 秒。两者完全离场后解除本次无敌，本体绿色闪烁，在第 2、6 行各召唤 3 个三角攻城锤 V，每批间隔 1 秒。",
      j("First reaching 50% HP: remains stationary and invincible; warns lanes 2 and 6 in red for 3s. An invincible DEL glyph sweeps each lane leftward at speed 600 with a 1x1 Boss hitbox that blocks projectiles and seals touched cells for 40s. Once both leave, this invulnerability ends; DEL flashes green and summons 3 Triangle Rams V per lane, one pair every second.")), [battlefieldRange]);
    passive("75% 生命机制", j("75% HP event"), l("首次降至 75% 生命：中间三行红色预警 3 秒，本体金色故障闪动并无敌。随后以速度 600 向左完全离场，再从右侧向左回到原位停止，全程不触发底线且保持无敌。移动时碰撞箱经过的格子擦除并封禁 40 秒。限时封格的 × 按剩余时间从原尺寸缩至 50%，永久封格不缩小。",
      j("First reaching 75% HP: warns the middle three lanes in red for 3s; DEL glitches gold and becomes invincible. Moves left at speed 600 until fully off-board, then returns from the right to its original position. Remains invincible and cannot breach the base throughout. Cells touched by its moving hitbox are erased and sealed for 40s. Timed seal marks shrink from full size to 50%; permanent marks do not shrink.")), [battlefieldRange]);
    skill("deleteStack",
      l("本体红色故障闪动 2 秒后，锁定此时最后放置的塔所在格；若此时无塔则结束，不返还技力。格子预警 5 秒后擦除格内的塔，并封禁 90 秒。锁格后目标移动或消失不改变预警位置。",
        j("DEL glitches red for 2s, then locks the cell of the most recently placed tower at that moment. If no tower remains, the skill ends without an SP refund. After a 5s cell warning, erases towers there and seals the cell for 90s; the warning no longer follows the target.")),
      battlefieldRange, l("满技力且场上有塔时自动释放；无塔时保留技力", j("Automatically at full SP when a tower exists; holds SP otherwise")));
  }
  if (ico && level === 1) {
    skill("ultimateAdvance",
      l("在前方一列及该列右侧一列，每格召唤正方形 III。", j("Summons Square III in every cell of the front column and the column to its right.")), { shape: { kind: "column", halfWidth: 1 } });
    for (const alpha of [true, false]) skill(alpha ? "heartbeatAlpha" : "heartbeatBeta",
      l(`在最右列的第 ${alpha ? "2、4、6" : "1、3、5、7"} 行各召唤心形 III。`, j("Summons Heart III in lanes {0} of the rightmost column.", [alpha ? "2, 4, 6" : "1, 3, 5, 7"])), column);
  }
  if (icon === "tetrahedron" || ico && level === 2) {
    const condition = l("满技力触发；触发濒危效果后自然回技永久翻倍", j("At full SP; natural recovery permanently doubles after the critical-HP event"));
    skill("charge",
      l(`场上敌怪获得 ${ico ? 2.5 : tetrahedronChargeSpeedAtRank(rank)} 倍移速；压制技力 +${config.TETRAHEDRON_BOSS_CHARGE_SUPPRESSION_SP_GAIN}。`,
        j("Enemies gain {0}x speed; Suppression gains {1} SP.", [ico ? 2.5 : tetrahedronChargeSpeedAtRank(rank), config.TETRAHEDRON_BOSS_CHARGE_SUPPRESSION_SP_GAIN])), battlefieldRange, condition);
    skill("impact",
      l(`前方两列每行召唤 ${rank} 级倒三角；冲锋技力 +${config.TETRAHEDRON_BOSS_IMPACT_CHARGE_SP_GAIN}。`, j("Summons rank {0} Inverted Triangles across two columns; Charge gains {1} SP.", [rank, config.TETRAHEDRON_BOSS_IMPACT_CHARGE_SP_GAIN])), { shape: { kind: "column", halfWidth: 1 } }, condition);
    skill("suppression",
      l(`出怪线每行召唤 ${rank} 级射击三角；冲击技力 +${config.TETRAHEDRON_BOSS_SUPPRESSION_IMPACT_SP_GAIN}。`, j("Summons rank {0} Shooting Triangles in each lane at the spawn line; Impact gains {1} SP.", [rank, config.TETRAHEDRON_BOSS_SUPPRESSION_IMPACT_SP_GAIN])), column, condition);
    skill("desperation",
      l(`接触 Boss 的敌怪获得永久力量；冲锋技力 +${config.TETRAHEDRON_BOSS_DESPERATION_CHARGE_SP_GAIN}。`, j("Enemies touching the Boss gain permanent Power; Charge gains {0} SP.", [config.TETRAHEDRON_BOSS_DESPERATION_CHARGE_SP_GAIN])), contact,
      l("生命不高于 50% 才回复技力；濒危后回复翻倍", j("Recovers only at 50% HP or lower; recovery doubles after the critical event")));
    passive("半血与濒危", j("Half HP & critical HP"), l(`首次降至 50%：最右 ${ico ? 5 : 2} 列召唤 ${rank} 级倒三角，填满冲锋技力。首次降至 10%：无敌 15s、移速 3 倍持续 60s，并在${ico ? "每个格子" : "最右五列"}召唤 ${rank} 级倒三角。若提前受到致命伤害则锁 1 血触发濒危效果。`,
      j("First reaching 50% HP: summon rank {0} Inverted Triangles in the rightmost {1} columns and fill Charge SP. First reaching 10%: 15s Invincible, 3x speed for 60s, and rank {2} Inverted Triangles in {3}. An earlier lethal hit locks HP at 1 and triggers this event.", [rank, ico ? 5 : 2, rank, ico ? j("every cell") : j("the rightmost five columns")])));
    if (ico) skill("leap",
      l("在最远离底线的一列，每行召唤斜坡三角形 III。", j("Summons Ramp Triangle III in each lane of the column farthest from the base.")), column);
  }
  if (icon === "dodecahedron" || ico && level === 3) {
    const companionRank = ico ? 1 : rank, attacks = dodecahedronAttacksAtRank(companionRank);
    const companion = getEnemyDefinition(enemyKindAtRank("dodecahedronCompanion", companionRank));
    passive("眷属与庇护", j("Companions & protection"), l(`${ico ? 7 : 3} 个 ${companionRank} 级眷属，单体 ${n(companion.hp)} 生命、${companion.armor} 护甲、${companion.magicResistance} 法抗。有眷属存活时，本体额外获得 95% 全伤害减免。每个眷属死亡使其他眷属无敌 10s。`,
      j("{0} rank {1} companions, each with {2} HP, {3} armor and {4} MR. Living companions grant the Boss an extra 95% damage reduction. Each death makes survivors invincible for 10s.", [ico ? 7 : 3, companionRank, n(companion.hp), companion.armor, companion.magicResistance])));
    passive("眷属行动", j("Companion actions"), l(`20s 后发射激光（${attacks.companionLaserHits} 次判定），再等 30s 发射迫击弹（${attacks.companionMortarHits} 次判定），再等 30s 释放 3×3 羽翼，循环执行。连发最多 5 发，超出部分分配为独立判定。运动为环绕 47s、转换 1s、列队 47s、转换 1s；列队时${ico ? "每行一个" : "位于本行及上下两行"}。`,
      j("After 20s: lasers ({0} hits); 30s later: mortars ({1} hits); 30s later: 3x3 Wings, then repeat. Volleys cap at 5 shots with excess hits resolved independently. Motion alternates 47s orbit and 47s formation with 1s transitions; {2}.", [attacks.companionLaserHits, attacks.companionMortarHits, ico ? j("one per lane") : j("own lane and two lanes above/below")])), [enemyForwardRange, enemyMortarRange]);
    passive("眷属阵亡反击", j("Companion death retaliation"), ico
      ? l("第 1、3、5、7 个眷属死亡：自身所在五行发射激光，10 秒内 15 次。第 2、4、6 个死亡：向最后放置的最多 6 座塔各发射一颗法术迫击弹。", j("Deaths 1/3/5/7: lasers across five lanes, 15 times over 10s. Deaths 2/4/6: one magic mortar at each of up to 6 most recently placed towers."))
      : l(`第一个死亡：自身所在三行发射激光，共 ${dodecahedronAttacksAtRank(rank).deathLaserHits} 次独立判定。第二个死亡：向最后放置的最多 4 座塔各发射一颗法术迫击弹。`, j("First death: lasers across three lanes, {0} independent hits. Second death: one magic mortar at each of up to 4 most recently placed towers.", [dodecahedronAttacksAtRank(rank).deathLaserHits])),
      [{ shape: { kind: "lane", start: 0, direction: -1, halfHeight: ico ? 2.5 : 1.5 } }, enemyMortarRange]);
    skill("endlessWings",
      l(`接触 Boss 且尚未飞行的敌怪获得 ${ENDLESS_WINGS_EFFECT.duration / 1000}s 飞行和 ${ENDLESS_WINGS_EFFECT.speedMultiplier} 倍移速。`, j("Non-flying enemies touching the Boss gain {0}s Flying and {1}x speed.", [ENDLESS_WINGS_EFFECT.duration / 1000, ENDLESS_WINGS_EFFECT.speedMultiplier])), contact,
      l("全部眷属死亡后开始回技，满技力自动发动", j("Starts recovering after all companions die; activates at full SP")));
  }
  if (icon === "octahedron" || ico && level === 4) {
    passive("共享血条分身", j("Shared-HP bodies"), l("75%／50%／25% 生命各触发一次分身，目标位置预警 4s 后出现，状态效果独立。依次在底线侧中路反向移动、第八列顶部向下、第五列底部向上。2／3／4 个本体提供额外 20%／40%／60% 全伤害减免。", j("At 75% / 50% / 25% HP, telegraphs each destination for 4s before spawning a body with independent effects: base-side middle moving backward, column 8 top moving down, column 5 bottom moving up. With 2 / 3 / 4 bodies, gain an extra 20% / 40% / 60% damage reduction.")));
    passive("领袖增援", j("Leader reinforcements"), l(`仅 25% 分身事件：全行术战壁垒，0.5s 后第 2/4/6 行潜地箭头，再 0.5s 第 2/4/6 行心形，再 0.5s 全行斜坡三角形，再 0.5s 全行大天使。均为 ${rank} 级。`,
      j("Only at the 25% split: Bulwarks in every lane; after 0.5s Burrow Arrows in lanes 2/4/6; after 0.5s Hearts in 2/4/6; after 0.5s Ramps in all lanes; after 0.5s Archangels in all lanes. All rank {0}.", [rank])), [column]);
    passive(ico ? "最终锁血" : "阳炎护盾", ico ? j("Final survival") : j("Solar shield"), ico
      ? l("阈值分身不无敌，也不召唤阳炎爆弹。首次受到致命伤害锁 1 血，所有本体立即无敌 15s；预警 4s 后在第二列第三行生成向下移动的最终分身，共用剩余无敌时间。", j("Threshold splits grant neither invincibility nor Sun Bombs. The first lethal hit locks HP at 1 and immediately grants all bodies 15s Invincible. After a 4s warning, the final body spawns in column 2, row 3 moving down, sharing the remaining invincibility time."))
      : l("开局及每次触发分身预警时，场上所有本体立即无敌。开局及分身实际出现时，在第 2/6 行最右列生成阳炎爆弹，新分身无敌。金色爆弹撞击无敌本体后破盾并消失，半径 2.6 格内造成 2900 真实伤害，不分敌我。", j("Entry and each split warning immediately shield all existing bodies. Sun Bombs spawn in the rightmost cells of lanes 2/6 on entry and when each invincible copy appears. A gold bomb breaks the struck body's shield, disappears, and deals 2900 true damage to both sides within 2.6 cells.")));
  }
  return sortDetailSections(sections);
}
