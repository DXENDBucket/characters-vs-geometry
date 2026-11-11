import { localizedEnglish as j } from "./i18n";
import {
  CUBE_BOSS_CONTACT_DAMAGE,
  CUBE_BOSS_CONTACT_INTERVAL,
  CUBE_BOSS_STATS,
  ENEMY_SPEED
} from "./config";
import { attackIntervalMs } from "./game/attackSpeed";
import { isTowerOverlayType } from "./game/towerOccupancy";
import { DAMAGE_SYMBOLS, EFFECT_SYMBOLS, getLanguage, localizeChinese, t } from "./i18n";
import { allCardDefinitions, getCardDefinition } from "./registry/cardDefinitions";
import { cardSummary } from "./cardSummary";
import { enemyFamily, getEnemyDefinition } from "./registry/enemies";
import { statusEffectDefinitions } from "./data/statusEffects";
import { sortEnemyEncyclopediaEntries } from "./enemyEncyclopediaCatalog";
import type { CardDefinition, CardId, DamageType, EnemyKind, UnitCategory } from "./types";

export type EncyclopediaTab = "enemies" | "towers" | "mechanics" | "words";
export type EncyclopediaMechanicId =
  | "haste"
  | "power"
  | "armorBoost"
  | "magicResistanceBoost"
  | "slowField"
  | "healthLink"
  | "transport"
  | "pipeline"
  | "topology"
  | "continuousFire"
  | "flying"
  | "highFlying"
  | "stasis"
  | "freeze"
  | "reversal"
  | "sunder"
  | "burning"
  | "zeal"
  | "unyielding"
  | "trueDamage"
  | "mirror"
  | "sp"
  | "invincible";

export interface EncyclopediaEntry {
  word?: string;
  id?: string;
  title: string;
  lines: string[];
  description: string;
  enemyKind?: EnemyKind;
  chapterGroupId?: string;
  card?: CardDefinition;
  mechanicId?: EncyclopediaMechanicId;
  mechanicIcon?: string;
  icon?: "cube" | "tetrahedron" | "dodecahedron" | "smallStellatedDodecahedron" | "octahedron" | "icosahedron" | "del";
}

export function enemyEncyclopediaEntries(): EncyclopediaEntry[] {
  return buildEnemyEncyclopediaEntries().map(localizeEncyclopediaEntry);
}

export function localizeEncyclopediaEntry(entry: EncyclopediaEntry): EncyclopediaEntry {
  if (getLanguage() !== "zh-TW") return entry;
  return { ...entry, title: localizeChinese(entry.title), lines: entry.lines.map(localizeChinese),
    description: localizeChinese(entry.description) };
}

function buildEnemyEncyclopediaEntries(): EncyclopediaEntry[] {
  const zh = isZh();
  const circle = getEnemyDefinition("circle");
  const triangle = getEnemyDefinition("triangle");
  const triangleRam = getEnemyDefinition("triangleRam");
  const triangleRam2 = getEnemyDefinition("triangleRam2");
  const triangleRam3 = getEnemyDefinition("triangleRam3");
  const angelPentagonRam = getEnemyDefinition("angelPentagonRam");
  const angelPentagonRam2 = getEnemyDefinition("angelPentagonRam2");
  const angelPentagonRam3 = getEnemyDefinition("angelPentagonRam3");
  const mortarTriangle = getEnemyDefinition("mortarTriangle");
  const mortarTriangle2 = getEnemyDefinition("mortarTriangle2");
  const mortarTriangle3 = getEnemyDefinition("mortarTriangle3");
  const pentagon = getEnemyDefinition("pentagon");
  const pentagon2 = getEnemyDefinition("pentagon2");
  const pentagon3 = getEnemyDefinition("pentagon3");
  const angelPentagon = getEnemyDefinition("angelPentagon");
  const angelPentagon2 = getEnemyDefinition("angelPentagon2");
  const angelPentagon3 = getEnemyDefinition("angelPentagon3");
  const archangelHeptagon = getEnemyDefinition("archangelHeptagon");
  const archangelHeptagon2 = getEnemyDefinition("archangelHeptagon2");
  const archangelHeptagon3 = getEnemyDefinition("archangelHeptagon3");
  const shootingPentagon = getEnemyDefinition("shootingPentagon");
  const shootingPentagon2 = getEnemyDefinition("shootingPentagon2");
  const shootingPentagon3 = getEnemyDefinition("shootingPentagon3");
  const diamond = getEnemyDefinition("diamond");
  const diamond2 = getEnemyDefinition("diamond2");
  const diamond3 = getEnemyDefinition("diamond3");
  const hexagon = getEnemyDefinition("hexagon");
  const hexagon2 = getEnemyDefinition("hexagon2");
  const hexagon3 = getEnemyDefinition("hexagon3");
  const chargingHexagon = getEnemyDefinition("chargingHexagon");
  const chargingHexagon2 = getEnemyDefinition("chargingHexagon2");
  const chargingHexagon3 = getEnemyDefinition("chargingHexagon3");
  const hexMace = getEnemyDefinition("hexMace");
  const hexMace2 = getEnemyDefinition("hexMace2");
  const hexMace3 = getEnemyDefinition("hexMace3");
  const hexSpellBulwark = getEnemyDefinition("hexSpellBulwark");
  const hexSpellBulwark2 = getEnemyDefinition("hexSpellBulwark2");
  const hexSpellBulwark3 = getEnemyDefinition("hexSpellBulwark3");
  const heart = getEnemyDefinition("heart");
  const heart2 = getEnemyDefinition("heart2");
  const heart3 = getEnemyDefinition("heart3");
  const burrowArrow = getEnemyDefinition("burrowArrow");
  const burrowArrow2 = getEnemyDefinition("burrowArrow2");
  const burrowArrow3 = getEnemyDefinition("burrowArrow3");
  const slopeTriangle = getEnemyDefinition("slopeTriangle");
  const slopeTriangle2 = getEnemyDefinition("slopeTriangle2");
  const slopeTriangle3 = getEnemyDefinition("slopeTriangle3");
  const invertedTriangle = getEnemyDefinition("invertedTriangle");
  const invertedTriangle2 = getEnemyDefinition("invertedTriangle2");
  const invertedTriangle3 = getEnemyDefinition("invertedTriangle3");
  const shootingTriangle = getEnemyDefinition("shootingTriangle");
  const shootingTriangle2 = getEnemyDefinition("shootingTriangle2");
  const shootingTriangle3 = getEnemyDefinition("shootingTriangle3");
  const dodecahedronCompanion = getEnemyDefinition("dodecahedronCompanion");
  const dodecahedronCompanion2 = getEnemyDefinition("dodecahedronCompanion2");
  const trapezoid = getEnemyDefinition("trapezoid");
  const trapezoid2 = getEnemyDefinition("trapezoid2");
  const trapezoid3 = getEnemyDefinition("trapezoid3");
  const square = getEnemyDefinition("square");
  const equals = getEnemyDefinition("equals");
  const parentheses = getEnemyDefinition("parentheses");
  const dollar = getEnemyDefinition("dollar");
  const plus = getEnemyDefinition("plus");
  const minus = getEnemyDefinition("minus");
  const chevron = getEnemyDefinition("chevronLeader");

  return sortEnemyEncyclopediaEntries([
    {
      title: "DEL", icon: "del", chapterGroupId: "ascii",
      lines: [statLine([[t("label.hp"), CUBE_BOSS_STATS.del.hp], [t("label.armor"), CUBE_BOSS_STATS.del.armor],
        [t("label.mr"), CUBE_BOSS_STATS.del.magicResistance], [t("label.speed"), CUBE_BOSS_STATS.del.speed]])],
      description: zh ? "ASCII 扩展 AE-10 的 Boss。碰撞体为 3×3 格，静止。双重二进制环围绕 DEL 快速旋转，字形偶尔出现错位干扰。通过「删除：栈」锁定最后部署的塔所在格，预警后擦除并暂时封禁。"
        : j("Boss of ASCII Expansion AE-10. Stationary with a 3x3-cell hitbox and two rotating binary rings. Delete: Stack telegraphs, erases and temporarily seals the most recently deployed tower's cell.")
    },
    {
      title: zh ? "大于号系列" : j("Greater-Than Sign Series"),
      enemyKind: "chevronLeader",
      chapterGroupId: "ascii",
      lines: [statLine([[t("label.hp"), chevron.hp], [t("label.armor"), chevron.armor],
        [t("label.mr"), chevron.magicResistance], [t("label.atk"), damageText(chevron.attackPower, chevron.damageType)]])],
      description: zh ? "领袖。> 形态每 12 秒蓄满一发浅绿色离子炮，朝面向方向平射，造成攻击力 1000% 的法术伤害，半径 2.4 格，随距离线性衰减；不进行近战。半血时永久变为 <，取消蓄能，护甲变为 260、基础移速变为 30，改为六边形重锤式加速与反弹冲撞，碰撞同样造成法术伤害。变形不反转朝向。每额外等级增加 16000 基础生命。"
        : j("Leader. The > form charges a light-green ion shot every 12s, firing along its facing for 1000% ATK magic damage within 2.4 cells with linear falloff; no melee. At half HP it permanently becomes <, cancels charging, gains 260 armor and 30 base speed, and uses Hex Mace acceleration and rebounding magic collisions without reversing facing. Each extra rank adds 16000 base HP.")
    },
    {
      title: zh ? "货币符号系列" : j("Dollar Series"),
      enemyKind: "dollar",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), dollar.hp], [t("label.armor"), dollar.armor],
        [t("label.mr"), dollar.magicResistance], [t("label.atk"), damageText(dollar.attackPower, dollar.damageType)]]),
        zh ? "权重 I/II/III：240 / 440 / 640；移速 10；攻速 60。" : j("Weight I/II/III: 240 / 440 / 640; speed 10; attack speed 60.")],
      description: zh ? "指令：煽动。初始 20 技力，上限 25，每秒恢复 1；满技力消耗 20，为最近的 4 × 等级个其他小怪赋予 +30% 力量和 +100% 加速，均持续 15 秒。施放后继续回技，目标不足时作用于全部可选目标。不选择自己、领袖、Boss、Boss 眷属或阳炎爆弹。"
        : j("Command: Incitement. Starts at 20/25 SP, regenerates 1 SP/s. At full SP, spends 20 to grant +30% Power and +100% Haste to the nearest 4 x rank other minions for 15s. Recovery continues after casting. Excludes self, leaders, Bosses, Boss companions and Solar Bombs.")
    },
    {
      title: zh ? "加号系列" : j("Plus Series"),
      enemyKind: "plus",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), plus.hp], [t("label.armor"), plus.armor],
        [t("label.mr"), plus.magicResistance], [t("label.atk"), damageText(plus.attackPower, plus.damageType)]]),
        zh ? "权重 I/II/III：240 / 440 / 640；移速 10；攻速 60。" : j("Weight I/II/III: 240 / 440 / 640; speed 10; attack speed 60.")],
      description: zh ? "指令：支援。初始 0 技力，上限 15，每秒恢复 1，满技力消耗 15。为最近的（等级 + 1）个常规敌怪各恢复自身当前生命值 35% 的生命；不选择自己、其他加号、领袖、Boss、眷属或阳炎爆弹。"
        : j("Command: Support. Starts at 0/15 SP, regenerates 1 SP/s and spends 15 at full SP. Heals each of the nearest (rank + 1) ordinary enemies for 35% of the caster's current HP. Excludes self, other Plus enemies, leaders, Bosses, companions and Solar Bombs.")
    },
    {
      title: zh ? "减号系列" : j("Minus Series"),
      enemyKind: "minus",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), minus.hp], [t("label.armor"), minus.armor],
        [t("label.mr"), minus.magicResistance], [t("label.atk"), damageText(minus.attackPower, minus.damageType)]]),
        zh ? "权重 I/II/III：480 / 880 / 1280；移速 10；攻速 60；一旗前不出现。" : j("Weight I/II/III: 480 / 880 / 1280; speed 10; attack speed 60; unavailable before the first flag.")],
      description: zh ? "没有技力技能或近战攻击。从减号两端同时发射两颗加速追踪弹，每颗造成攻击力 25% 的法术伤害。发射时优先锁定离自身最近的飞行塔，否则选最近的塔；目标消失后改锁离弹幕最近的塔，不再优先飞行。等级增加连发次数，超过五连发的部分按常规规则分配为独立多判。"
        : j("No SP skill or melee attack. Fires two accelerating homing shots from opposite ends, each dealing 25% ATK magic damage. At launch prefers the nearest flying tower, otherwise the nearest tower. On target loss, retargets the nearest tower to the projectile without flight priority. Rank adds volleys, with hits beyond five volleys distributed as independent judgments.")
    },
    {
      title: zh ? "括号系列" : j("Parentheses Series"),
      enemyKind: "parentheses",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), parentheses.hp], [t("label.armor"), parentheses.armor],
        [t("label.mr"), parentheses.magicResistance], [t("label.atk"), damageText(parentheses.attackPower, parentheses.damageType)]]),
        zh ? "权重 I/II/III：80 / 200 / 320；移速 15；每秒攻击一次；可装载 2 / 3 / 4 个敌怪。"
          : j("Weight I/II/III: 80 / 200 / 320; speed 15; attacks once per second; carries 2 / 3 / 4 enemies.")],
      description: zh ? "接触合格敌怪时装入括号，先装入者靠后。获得乘客总生命上限及单次攻击伤害的 35%，生命上限变化时保留血量比例；移速取自身与乘客的最高值。乘客不可被攻击，但仍可使用技能和远程攻击，飞行效果作用于整体；被阻挡时仅括号近战。摧毁后在各乘客显示位置释放。不装载领袖、Boss、等号、括号、已连接或已装载的敌怪。括号自身不能被任何装载或收纳机制带走。"
        : j("Collects eligible enemies on contact, oldest at the rear. Gains 35% of passengers' total maximum HP and attack, preserving HP ratio on capacity changes. Uses the fastest member's speed. Passengers are protected but retain skills and ranged attacks; flight affects the whole group. Only the carrier deals blocked melee damage. Destruction releases passengers at their seats. Excludes leaders, bosses, Equals, Parentheses, linked and carried units. Parentheses cannot be loaded or stored.")
    },
    {
      title: zh ? "等号系列" : j("Equals Series"),
      enemyKind: "equals",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), equals.hp], [t("label.armor"), equals.armor],
        [t("label.mr"), equals.magicResistance], [t("label.atk"), damageText(equals.attackPower, equals.damageType)]]),
        zh ? "权重 I/II/III：80 / 200 / 320；移速 15；每秒攻击一次，各等级攻击数值不变。"
          : j("Weight I/II/III: 80 / 200 / 320; speed 15; attacks once per second with the same damage at every rank.")],
      description: zh ? "首个旗帜波起出现。出场时仅连接一次，选取最近的最多 1/2/3 个合格敌怪，共享生命池及血量比例；不连接领袖、Boss、其他等号、括号、已装载或已经连接的敌怪。不换目标、不补连接；成员离场时断开。伤害按被命中者抗性计算后扣除共享生命，生命耗尽时全组死亡。"
        : j("Appears from the first flag wave. On spawn, links once to up to 1/2/3 nearest eligible enemies, sharing a health pool and HP ratio. Excludes leaders, bosses, Equals, Parentheses, carried and linked enemies. Never retargets or refills; leaving the field disconnects a member. Damage uses the struck member's defenses; an empty pool defeats the whole group.")
    },
    {
      title: zh ? "波浪号系列" : j("Tilde Series"),
      enemyKind: "tilde",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), triangle.hp], [t("label.armor"), triangle.armor],
        [t("label.mr"), triangle.magicResistance], [t("label.atk"), damageText(triangle.attackPower, triangle.damageType)]]),
        zh ? "权重 I/II/III：30 / 90 / 150；移速：15 / 20 / 25；攻击间隔：1s / 0.5s / 0.33s。"
          : j("Weight I/II/III: 30 / 90 / 150; speed: 15 / 20 / 25; attack interval: 1s / 0.5s / 0.33s.")],
      description: zh ? "从随机两行之间入场，以行间隙为中心正弦振荡前进，周期 4 秒，最大偏移 0.6 格。阻挡和冻结会暂停移动，按实际位置判定命中。"
        : j("Enters between two random adjacent lanes and advances in a sine wave with a 4s period and 0.6-cell amplitude. Blocking and freezing pause movement; collisions use its actual position.")
    },
    {
      title: zh ? "圆系列" : j("Circle Series"),
      enemyKind: "circle",
      lines: [
        statLine([
          [t("label.hp"), circle.hp],
          [t("label.armor"), circle.armor],
          [t("label.mr"), circle.magicResistance],
          [t("label.atk"), damageText(circle.attackPower, circle.damageType)],
          [t("label.speed"), speedText("circle")]
        ]),
        zh
          ? "权重 I/II/III：10 / 50 / 90"
          : j("Weight I/II/III: 10 / 50 / 90")
      ],
      description: zh
        ? "近战单位。II/III 死亡时会在本行、上行、下行各尝试分裂出一个低一级圆。"
        : j("Melee unit. II/III try to split into one lower-rank circle on this lane, the lane above, and the lane below.")
    },
    {
      title: zh ? "三角系列" : j("Triangle Series"),
      enemyKind: "triangle",
      lines: [
        statLine([
          [t("label.hp"), triangle.hp],
          [t("label.armor"), triangle.armor],
          [t("label.mr"), triangle.magicResistance],
          [t("label.atk"), damageText(triangle.attackPower, triangle.damageType)]
        ]),
        zh
          ? "权重 I/II/III：30 / 90 / 150，速度：15 / 20 / 25，攻击间隔：1s / 0.5s / 0.33s"
          : j("Weight I/II/III: 30 / 90 / 150, speed: 15 / 20 / 25, attack interval: 1s / 0.5s / 0.33s")
      ],
      description: zh
        ? "近战单位。数字越高，生命与单次攻击不变，但移动更快，攻击间隔按数字缩短。"
        : j("Melee unit. Higher ranks keep the same HP and hit damage, but move faster and attack more often.")
    },
    {
      title: zh ? "三角攻城锤系列" : j("Triangle Ram Series"),
      enemyKind: "triangleRam",
      lines: [
        statLine([
          [t("label.hp"), triangleRam.hp],
          [t("label.armor"), triangleRam.armor],
          [t("label.mr"), triangleRam.magicResistance],
          [t("label.atk"), damageText(triangleRam.attackPower, triangleRam.damageType)],
          [t("label.speed"), `I ${speedText("triangleRam")} -> ${ENEMY_SPEED * 1.5 * 4} / II ${speedText("triangleRam2")} -> ${ENEMY_SPEED * 2 * 4} / III ${speedText("triangleRam3")} -> ${ENEMY_SPEED * 2.5 * 4}`],
          [t("label.weight"), `I ${triangleRam.weight} / II ${triangleRam2.weight} / III ${triangleRam3.weight}`]
        ]),
        zh ? "移动中匀加速，经过 7 格达到 4 倍基础速度" : j("Accelerates while moving, reaching 4x base speed after 7 cells")
      ],
      description: zh
        ? "冲锋单位。第一次被阻挡时立刻撞击阻挡者并造成物理伤害；无论因撞击还是被击杀而死亡，都会在原地略微前后分裂成两个同数字三角。"
        : j("Charging unit. The first time it is blocked, it immediately rams the blocker for physical damage. Whether it dies by ramming or being killed, it splits into two same-rank triangles slightly ahead and behind.")
    },
    {
      title: zh ? "天使五边形攻城锤系列" : j("Angel Pentagon Ram Series"),
      enemyKind: "angelPentagonRam",
      lines: [
        statLine([
          [t("label.hp"), angelPentagonRam.hp],
          [t("label.armor"), angelPentagonRam.armor],
          [t("label.mr"), angelPentagonRam.magicResistance],
          [t("label.atk"), damageText(angelPentagonRam.attackPower, angelPentagonRam.damageType)],
          [
            t("label.speed"),
            `I ${speedText("angelPentagonRam")} -> ${ENEMY_SPEED * 1.5 * 4} / II ${speedText("angelPentagonRam2")} -> ${ENEMY_SPEED * 2 * 4} / III ${speedText("angelPentagonRam3")} -> ${ENEMY_SPEED * 2.5 * 4}`
          ],
          [t("label.weight"), `I ${angelPentagonRam.weight} / II ${angelPentagonRam2.weight} / III ${angelPentagonRam3.weight}`]
        ]),
        zh ? "第 1 旗前不会自然出现；移动加速逻辑和同级三角攻城锤一致" : j("Does not naturally appear before Flag 1; movement acceleration matches the same-rank Triangle Ram")
      ],
      description: zh
        ? "冲锋变体，外观为两个面贴在一起的五边形。第一次被阻挡时不造成伤害，而是获得带光环的 2 秒飞行。此效果触发后，再次被阻挡时会造成法术冲撞伤害并消失。无论是否触发过飞行，死亡时都会靠前生成同等级天使五边形，靠后生成同等级五边形。"
        : j("Charging variant drawn as two face-linked pentagons. The first time it is blocked, it deals no damage and gains 2s Flying with a halo. After that effect has triggered, the next block deals magic ram damage and makes it disappear. Whether or not Flying has triggered, death spawns a same-rank Angel Pentagon ahead and a same-rank Pentagon behind.")
    },
    {
      title: zh ? "倒三角系列" : j("Inverted Triangle Series"),
      enemyKind: "invertedTriangle",
      lines: [
        statLine([
          [t("label.hp"), invertedTriangle.hp],
          [t("label.armor"), invertedTriangle.armor],
          [t("label.mr"), invertedTriangle.magicResistance],
          [
            t("label.atk"),
            `I ${damageText(invertedTriangle.attackPower, invertedTriangle.damageType)} / II ${damageText(invertedTriangle2.attackPower, invertedTriangle2.damageType)} / III ${damageText(invertedTriangle3.attackPower, invertedTriangle3.damageType)}`
          ],
          [t("label.speed"), `I ${speedText("invertedTriangle")} / II ${speedText("invertedTriangle2")} / III ${speedText("invertedTriangle3")}`]
        ]),
        zh
          ? `权重 I/II/III：${invertedTriangle.weight} / ${invertedTriangle2.weight} / ${invertedTriangle3.weight}`
          : j("Weight I/II/III: {0} / {1} / {2}", [invertedTriangle.weight, invertedTriangle2.weight, invertedTriangle3.weight]),
        zh ? "被同一座塔连续阻挡 2s 后触发" : j("Triggers after being blocked by the same tower for 2s")
      ],
      description: zh
        ? "高速法抗自爆单位。若 2 秒内一直被同一座塔阻挡，会消失并爆炸，对阻挡者造成法术伤害。"
        : j("Fast magic-resistant detonator. If the same tower blocks it for 2 seconds, it disappears and deals magic damage to that blocker.")
    },
    {
      title: zh ? "梯形系列" : j("Trapezoid Series"),
      enemyKind: "trapezoid",
      lines: [
        statLine([
          [t("label.hp"), trapezoid.hp],
          [t("label.armor"), trapezoid.armor],
          [t("label.mr"), `I ${trapezoid.magicResistance} / II ${trapezoid2.magicResistance} / III ${trapezoid3.magicResistance}`],
          [t("label.atk"), damageText(trapezoid.attackPower, trapezoid.damageType)],
          [t("label.speed"), speedText("trapezoid")],
          [t("label.weight"), `I ${trapezoid.weight} / II ${trapezoid2.weight} / III ${trapezoid3.weight}`]
        ]),
        zh ? "每秒攻击 1 次" : j("Attacks once per second")
      ],
      description: zh
        ? "高法抗重装近战单位。攻击造成攻击力 100% 的物理伤害。"
        : j("Heavily magic-resistant melee unit. Attacks deal 100% ATK as physical damage.")
    },
    {
      title: zh ? "正方形系列" : j("Square Series"),
      enemyKind: "square",
      lines: [
        statLine([
          [t("label.hp"), square.hp],
          [t("label.mr"), square.magicResistance],
          [t("label.atk"), damageText(square.attackPower, square.damageType)],
          [t("label.speed"), speedText("square")]
        ]),
        zh
          ? "护甲 I/II/III：300 / 600 / 900，权重：50 / 150 / 250"
          : j("Armor I/II/III: 300 / 600 / 900, weight: 50 / 150 / 250")
      ],
      description: zh
        ? "慢速高护甲近战单位。数字越高护甲和权重越高。"
        : j("Slow, armored melee unit. Higher ranks gain more armor and cost more wave weight.")
    },
    {
      title: zh ? "三角迫击炮系列" : j("Triangle Mortar Series"),
      enemyKind: "mortarTriangle",
      lines: [
        statLine([
          [t("label.hp"), mortarTriangle.hp],
          [t("label.armor"), mortarTriangle.armor],
          [t("label.mr"), mortarTriangle.magicResistance],
          [t("label.atk"), damageText(mortarTriangle.attackPower, mortarTriangle.damageType)],
          [t("label.speed"), speedText("mortarTriangle")],
          [t("label.weight"), `I ${mortarTriangle.weight} / II ${mortarTriangle2.weight} / III ${mortarTriangle3.weight}`]
        ]),
        zh ? "每 15 秒发射 3x3 物理迫击弹；II/III 分别连射 2/3 发，连射窗口固定为攻击间隔五分之一" : j("Fires 3x3 physical mortars every 15s; II/III fire 2/3 shots with the volley window fixed at one fifth of its attack interval")
      ],
      description: zh
        ? "若自身正被阻挡，会优先锁定阻挡自己的塔；否则锁定场上阻挡敌怪数最多的塔，若相同则瞄准更晚放置的塔。锁定 N 时落点会被 N 改写。命中 R 时，R 会照常受伤并把迫击弹反射回发射者。"
        : j("If blocked, it targets its own blocker first. Otherwise it targets the tower blocking the most enemies, breaking ties by later placement. If it locks onto N, N rewrites the landing point. If it hits R, R still takes damage and reflects a matching mortar back at the shooter.")
    },
    {
      title: zh ? "五边形系列" : j("Pentagon Series"),
      enemyKind: "pentagon",
      lines: [
        statLine([
          [t("label.hp"), pentagon.hp],
          [t("label.armor"), pentagon.armor],
          [t("label.mr"), pentagon.magicResistance],
          [t("label.atk"), damageText(pentagon.attackPower, pentagon.damageType)],
          [t("label.speed"), speedText("pentagon")],
          [t("label.weight"), `I ${pentagon.weight} / II ${pentagon2.weight} / III ${pentagon3.weight}`]
        ]),
        zh ? "每 15 秒发射红色 # 法术迫击弹，3x3 范围伤害；I/II/III 连发 1/2/3；第 1 旗前不会自然出现" : j("Fires red # magic mortars every 15s with 3x3 AOE; volley I/II/III: 1 / 2 / 3; does not naturally appear before Flag 1")
      ],
      description: zh
        ? "锁定型远程敌怪，行为类似三角迫击炮。若自身正被阻挡，会优先锁定阻挡自己的塔；否则锁定场上最后放置的塔，忽略等级。外观为面朝下的五边形。"
        : j("Locked ranged enemy, similar to Triangle Mortar. If blocked, it targets its own blocker first; otherwise it targets the most recently placed tower on the field, ignoring level. Its pentagon body has a downward-facing side.")
    },
    {
      title: zh ? "天使五边形系列" : j("Angel Pentagon Series"),
      enemyKind: "angelPentagon",
      lines: [
        statLine([
          [t("label.hp"), angelPentagon.hp],
          [t("label.armor"), angelPentagon.armor],
          [t("label.mr"), angelPentagon.magicResistance],
          [t("label.atk"), damageText(angelPentagon.attackPower, angelPentagon.damageType)],
          [t("label.speed"), speedText("angelPentagon")],
          [t("label.weight"), `I ${angelPentagon.weight} / II ${angelPentagon2.weight} / III ${angelPentagon3.weight}`]
        ]),
        zh ? "第 1 旗前不会自然出现；羽翼：15 技力满后，让自身和 3x3 范围内敌怪飞行并获得 100% 移速加成，持续 3s；II/III 初始 2/4 技力且每秒回复 1.2/1.4 技力" : j("Does not naturally appear before Flag 1. Wings: at 15 SP, gives itself and enemies in a 3x3 area Flying and +100% movement speed for 3s; II/III start at 2/4 SP and regenerate 1.2/1.4 SP/s")
      ],
      description: zh
        ? "支援型近战敌怪，外观为端点朝下且带小光环的五边形。飞行单位不会被阻挡，显示位置会更靠上。羽翼持续期间不会回复技力，结束后才重新蓄力。"
        : j("Support melee enemy. Its pentagon point faces downward and it has a small halo. Flying units cannot be blocked and render slightly higher. It does not regenerate SP while Wings is active, then starts charging again after the effect ends.")
    },
    {
      title: zh ? "大天使七边形领袖系列" : j("Archangel Heptagon Leader Series"),
      enemyKind: "archangelHeptagon",
      lines: [
        statLine([
          [t("label.hp"), `I ${archangelHeptagon.hp} / II ${archangelHeptagon2.hp} / III ${archangelHeptagon3.hp}`],
          [t("label.armor"), archangelHeptagon.armor],
          [t("label.mr"), archangelHeptagon.magicResistance],
          [t("label.atk"), `${damageText(archangelHeptagon.attackPower, archangelHeptagon.damageType)} / 2s`],
          [t("label.speed"), `I ${speedText("archangelHeptagon")} / II ${speedText("archangelHeptagon2")} / III ${speedText("archangelHeptagon3")}`],
          [t("label.weight"), zh ? "固定领袖" : j("fixed leader spawn")]
        ]),
        zh
          ? `领袖敌人；常态飞行，外观为两层光环七边形。出生后 3 秒内获得 +150% 移速和高空飞行。升华：初始 10 技力，15 技力满后，让自身和半径 2.5 格内敌怪飞行并获得 +100% 移速，持续 6s；I/II/III 每秒回复 1 技力，生命值线性提升`
          : j("Leader enemy with permanent Flying and a two-layer halo. For 3s after spawning, gains +150% movement speed and High Flight. Ascension: starts at 10 SP; at 15 SP, gives itself and enemies within a 2.5-cell radius Flying and +100% movement speed for 6s; I/II/III regenerate 1 SP/s, with linearly increasing HP")
      ],
      description: zh
        ? "大天使七边形会每 2 秒对阻挡者造成一次 175% 攻击力的法术伤害。若出现在关卡出怪池中，会在旗帜波固定刷新 1 个且不计入常规波次权重。它不会因其他技能或小怪获得额外飞行光环；收到飞行效果时改为高空飞行，高空飞行期间自身两层光环变为金色，且不会被阻挡、锁定、直接命中或受到塔 AOE。"
        : j("Archangel Heptagon attacks its blocker every 2s for 175% ATK as magic damage. If present in a level pool, one fixed spawn appears on flag waves and it does not consume regular wave weight. It does not gain extra Flying halos from other skills or minions; incoming Flying effects become High Flight instead, turning its own two halos gold while it cannot be blocked, targeted, directly hit, or damaged by tower AOE.")
    },
    {
      title: zh ? "射击三角系列" : j("Shooting Triangle Series"),
      enemyKind: "shootingTriangle",
      lines: [
        statLine([
          [t("label.hp"), shootingTriangle.hp],
          [t("label.armor"), shootingTriangle.armor],
          [t("label.mr"), shootingTriangle.magicResistance],
          [t("label.atk"), damageText(shootingTriangle.attackPower, shootingTriangle.damageType)],
          [t("label.speed"), speedText("shootingTriangle")],
          [t("label.weight"), `I ${shootingTriangle.weight} / II ${shootingTriangle2.weight} / III ${shootingTriangle3.weight}`]
        ]),
        zh
          ? "连发 I/II/III：1 / 2 / 3"
          : j("Volley I/II/III: 1 / 2 / 3"),
        zh ? "攻击间隔：2s，弹幕命中塔时造成伤害" : j("Attack interval: 2s, projectile damages towers on hit")
      ],
      description: zh
        ? "远程敌怪。三角尖端朝向底线，会发射带红色的物理弹幕。"
        : j("Ranged enemy. Its point faces the base and it fires red-tinted physical projectiles.")
    },
    {
      title: zh ? "射击五边形系列" : j("Shooting Pentagon Series"),
      enemyKind: "shootingPentagon",
      lines: [
        statLine([
          [t("label.hp"), shootingPentagon.hp],
          [t("label.armor"), shootingPentagon.armor],
          [t("label.mr"), shootingPentagon.magicResistance],
          [t("label.atk"), damageText(shootingPentagon.attackPower, shootingPentagon.damageType)],
          [t("label.speed"), speedText("shootingPentagon")],
          [t("label.weight"), `I ${shootingPentagon.weight} / II ${shootingPentagon2.weight} / III ${shootingPentagon3.weight}`]
        ]),
        zh ? "攻击间隔 4s；I/II/III 连发 1/2/3；红色激光瞬间结算，会穿透塔，直到命中第一座法抗大于 0 的塔后停止" : j("Attack interval: 4s; volley I/II/III: 1 / 2 / 3; instant red laser pierces towers until it hits the first tower with MR greater than 0")
      ],
      description: zh
        ? "远程法术敌怪，性质类似菱形。外观为一个顶点朝向底线的五边形。激光不是弹射物，会同时对同一行路径上的塔造成法术伤害，不会被 R 反弹，并在第一座有法抗的塔处停止。"
        : j("Ranged magic enemy, similar to Diamond. Its pentagon body has one point facing the base. The laser is not a projectile: it damages towers in its lane instantly, cannot be reflected by R, and stops at the first tower with magic resistance.")
    },
    {
      title: zh ? "菱形系列" : j("Diamond Series"),
      enemyKind: "diamond",
      lines: [
        statLine([
          [t("label.hp"), diamond.hp],
          [t("label.armor"), diamond.armor],
          [t("label.mr"), diamond.magicResistance],
          [t("label.atk"), damageText(diamond.attackPower, diamond.damageType)],
          [t("label.speed"), speedText("diamond")],
          [t("label.weight"), `I ${diamond.weight} / II ${diamond2.weight} / III ${diamond3.weight}`]
        ]),
        zh ? `权重 I/II/III：${diamond.weight} / ${diamond2.weight} / ${diamond3.weight}，连发 I/II/III：1 / 2 / 3` : j("Weight I/II/III: {0} / {1} / {2}, volley I/II/III: 1 / 2 / 3", [diamond.weight, diamond2.weight, diamond3.weight]),
        zh ? "第 1 旗前不会自然出现；攻击间隔 2s" : j("Does not naturally appear before Flag 1; attack interval: 2s")
      ],
      description: zh
        ? "远程法术敌怪。发射红色 * 弹幕，命中塔时造成法术伤害。"
        : j("Ranged magic enemy. Fires red * projectiles that deal magic damage to towers.")
    },
    {
      title: zh ? "六边形系列" : j("Hexagon Series"),
      enemyKind: "hexagon",
      lines: [
        statLine([
          [t("label.hp"), hexagon.hp],
          [t("label.armor"), hexagon.armor],
          [t("label.mr"), hexagon.magicResistance],
          [t("label.atk"), damageText(hexagon.attackPower, hexagon.damageType)],
          [t("label.speed"), speedText("hexagon")],
          [t("label.weight"), `I ${hexagon.weight} / II ${hexagon2.weight} / III ${hexagon3.weight}`]
        ]),
        zh ? "半径 1.4 格装甲光环；I/II/III +50/+80/+110 护甲；每秒 +1 技力，20 技力满后可治愈" : j("1.4-cell Armor aura; I/II/III grant +50/+80/+110 armor; gains +1 SP/s, heals at 20 SP")
      ],
      description: zh
        ? "支援型近战敌怪。自身和半径 1.4 格内敌怪获得装甲，Boss 碰撞体接触光环时也会获得装甲；六边形 1 提供 +50 护甲，六边形 2 提供 +80 护甲，可加算叠加，普通敌怪显示 ⬡。治愈每秒回复 1 技力，上限 20，满技力且范围内有可治疗目标时消耗 20 技力，治疗范围内生命百分比最低的缺血敌怪，治疗量为自身最大生命的 30%。外观是一条边朝向底线的六边形。"
        : j("Support melee enemy. It and enemies within 1.4 cells gain Armor, and Bosses also gain Armor while their hitbox touches the aura. Hexagon I/II/III grant +50/+80/+110 armor, stacking additively and shown as ⬡ on ordinary enemies. Heal gains 1 SP/s up to 20; at full SP, if a healing target exists, it consumes 20 SP and restores the lowest-HP-percent damaged enemy in range for 30% of its own max HP. Its flat side faces the base.")
    },
    {
      title: zh ? "冲锋六边形系列" : j("Charging Hexagon Series"),
      enemyKind: "chargingHexagon",
      lines: [
        statLine([
          [t("label.hp"), chargingHexagon.hp],
          [t("label.armor"), chargingHexagon.armor],
          [t("label.mr"), chargingHexagon.magicResistance],
          [t("label.atk"), `I ${damageText(chargingHexagon.attackPower, chargingHexagon.damageType)} / 2s; II ${damageText(chargingHexagon2.attackPower, chargingHexagon2.damageType)} / 1s; III ${damageText(chargingHexagon3.attackPower, chargingHexagon3.damageType)} / 0.67s`],
          [t("label.speed"), speedText("chargingHexagon")],
          [t("label.weight"), `I ${chargingHexagon.weight} / II ${chargingHexagon2.weight} / III ${chargingHexagon3.weight}`]
        ]),
        zh ? "同行且更靠后的敌怪获得不可叠加的 50% 移速加成" : j("Enemies in the same lane behind it gain a non-stacking 50% movement speed bonus")
      ],
      description: zh
        ? "高速近战支援敌怪。外观为尖端朝向底线的六边形，近战攻击造成法术伤害。它会推进同一行、距离底线更远的敌怪。"
        : j("Fast melee support enemy. Its hexagon point faces the base, and its melee attack deals magic damage. It pushes enemies in the same lane that are farther from the base.")
    },
    {
      title: zh ? "六边形重锤系列" : j("Hex Mace Series"),
      enemyKind: "hexMace",
      lines: [
        statLine([
          [t("label.hp"), hexMace.hp],
          [t("label.armor"), hexMace.armor],
          [t("label.mr"), hexMace.magicResistance],
          [t("label.atk"), `I ${damageText(hexMace.attackPower, hexMace.damageType)} / II ${damageText(hexMace2.attackPower, hexMace2.damageType)} / III ${damageText(hexMace3.attackPower, hexMace3.damageType)}`],
          [t("label.speed"), speedText("hexMace")],
          [t("label.weight"), `I ${hexMace.weight} / II ${hexMace2.weight} / III ${hexMace3.weight}`]
        ]),
        zh
          ? "第 1 旗前不会自然出现；初始速度为 0，移动中持续朝面朝方向加速，7 格达到 4 倍基础速度"
          : j("Does not naturally appear before Flag 1; starts at 0 velocity and continuously accelerates toward its facing direction, reaching 4x base speed after 7 cells")
      ],
      description: zh
        ? "冲撞型小怪，外观为两个共边六边形。被塔阻挡时不会自毁，而是按当前实际移速造成伤害：每 10 速度造成一次当前等级的基础伤害，详见伤害倍率；随后反弹当前速度，但面朝方向不变，并继续朝面朝方向加速。死亡时会在面朝方向前方生成同等级冲锋六边形，后方生成同等级普通六边形。"
        : j("Ramming minion drawn as two edge-linked hexagons. When blocked, it does not self-destruct; it deals damage based on current actual speed: each 10 speed contributes one rank-scaled base hit; see the damage multiplier. It then reflects its current velocity while keeping its facing direction, and keeps accelerating toward that facing direction. On death, it spawns same-rank Charging Hexagon ahead of its facing direction and same-rank Hexagon behind.")
    },
    {
      title: zh ? "六边形术战壁垒领袖系列" : j("Hex Spell Bulwark Leader Series"),
      enemyKind: "hexSpellBulwark",
      lines: [
        statLine([
          [t("label.hp"), `I ${hexSpellBulwark.hp} / II ${hexSpellBulwark2.hp} / III ${hexSpellBulwark3.hp}`],
          [t("label.armor"), hexSpellBulwark.armor],
          [t("label.mr"), hexSpellBulwark.magicResistance],
          [t("label.atk"), damageText(hexSpellBulwark.attackPower, hexSpellBulwark.damageType)],
          [t("label.speed"), speedText("hexSpellBulwark")],
          [t("label.weight"), zh ? "固定领袖" : j("fixed leader spawn")]
        ]),
        zh
          ? "领袖敌人；不计入常规出怪权重。为本行敌怪提供可加算法抗，包括自身；I/II/III 为 +40/+50/+60。"
          : j("Leader enemy; does not count toward regular wave weight. Grants enemies in its lane additive MR, including itself: rank I/II/III +40/+50/+60")
      ],
      description: zh
        ? "外观为竖起来的六边形重锤。每秒攻击一次，造成攻击力 150% 的法术伤害；同一行的敌怪获得法抗加成，多个六边形术战壁垒可以叠加。获得加成的敌怪会显示浅蓝色六边形标识。"
        : j("Drawn as a vertical Hex Mace. Attacks once per second, dealing 150% ATK as magic damage. Enemies in the same lane gain additive magic resistance, and multiple Hex Spell Bulwarks stack. Affected enemies show a light-blue hexagon icon.")
    },
    {
      title: zh ? "潜地箭头领袖系列" : j("Burrow Arrow Leader Series"),
      enemyKind: "burrowArrow",
      lines: [
        statLine([
          [t("label.hp"), burrowArrow.hp],
          [t("label.armor"), burrowArrow.armor],
          [t("label.mr"), burrowArrow.magicResistance],
          [t("label.atk"), `I ${damageText(burrowArrow.attackPower, burrowArrow.damageType)} / II ${damageText(burrowArrow2.attackPower, burrowArrow2.damageType)} / III ${damageText(burrowArrow3.attackPower, burrowArrow3.damageType)}`],
          [t("label.speed"), speedText("burrowArrow")],
          [t("label.weight"), zh ? "固定领袖" : j("fixed leader spawn")]
        ]),
        zh
          ? "领袖敌人：不计入常规出怪权重；等级 I/II/III 最多装载总等级 5/10/15 的非领袖小怪"
          : j("Leader enemy: does not count toward regular wave weight; rank I/II/III can load non-leader minions with total rank up to 5/10/15")
      ],
      description: zh
        ? "碰到它的非领袖小怪会被装载。装满或出场 6 秒后潜地，只露出上侧小角；潜地期间不会被常规弹幕锁定或直接命中，但仍会被 AOE 波及，并获得 +300% 移速。在底线前一格中心出土后，它和装载的小怪都会转向另一侧，卸载只会发生一次。若它在装载期间死亡，装载的小怪会立刻在原地出现且不会反转朝向。"
        : j("Non-leader minions that touch it are loaded. Once full or after 6s on the field, it burrows and only its upper tip remains visible; while burrowed it cannot be targeted or directly hit by normal projectiles, but AOE still affects it, and it gains +300% movement speed. It resurfaces at the center of the cell before the base, turns itself and loaded minions around, and unloads only once. If it dies while carrying cargo, loaded minions immediately appear without reversing direction.")
    },
    {
      title: zh ? "斜坡三角形领袖系列" : j("Slope Triangle Leader Series"),
      enemyKind: "slopeTriangle",
      lines: [
        statLine([
          [t("label.hp"), `I ${slopeTriangle.hp} / II ${slopeTriangle2.hp} / III ${slopeTriangle3.hp}`],
          [t("label.armor"), slopeTriangle.armor],
          [t("label.mr"), slopeTriangle.magicResistance],
          [t("label.atk"), damageText(slopeTriangle.attackPower, slopeTriangle.damageType)],
          [t("label.speed"), `I ${speedText("slopeTriangle")} / II ${speedText("slopeTriangle2")} / III ${speedText("slopeTriangle3")}`],
          [t("label.weight"), zh ? "固定领袖" : j("fixed leader spawn")]
        ]),
        zh
          ? "被阻挡期间停在原地且不攻击；只有此时才会让接触它、速度方向与斜坡朝向一致的非领袖小怪进入高空飞行"
          : j("While blocked, it stays in place and does not attack; only then can it launch touching non-leader minions whose velocity direction matches its facing direction into High Flight")
      ],
      description: zh
        ? "斜坡三角形 I/II/III 不进行攻击。它只有在当前被塔阻挡时才作为斜坡生效，本体被阻挡在原地；若阻挡解除，它会继续按自身速度移动。生效期间，接触到它、且当前速度方向与斜坡三角形面朝方向一致的普通小怪会沿速度方向抛物线飞出；这里比较的是小怪的速度方向，不是小怪面朝方向。高空飞行落地前不会被阻挡、锁定、直接命中或受到塔 AOE。飞行距离按当前实际速度计算：每 10 速度飞 1.5 格。领袖、Boss 和 Boss 眷属不会被发射。"
        : j("Slope Triangle I/II/III does not attack. It acts as a ramp only while currently blocked by a tower, staying in place while blocked; once unblocked, it keeps moving at its own speed. During that block, ordinary minions touching it are launched forward only if their current velocity direction matches the Slope Triangle's facing direction. This checks the minion's velocity direction, not the minion's facing direction. Before landing, High Flight enemies cannot be blocked, targeted, directly hit, or damaged by tower AOE. Flight distance uses current actual speed: every 10 speed sends it 1.5 cells. Leaders, Bosses, and Boss companions are not launched.")
    },
    {
      title: zh ? "心形领袖系列" : j("Heart Leader Series"),
      enemyKind: "heart",
      lines: [
        statLine([
          [t("label.hp"), heart.hp],
          [t("label.armor"), heart.armor],
          [t("label.mr"), heart.magicResistance],
          [t("label.atk"), `I ${damageText(heart.attackPower, heart.damageType)} / II ${damageText(heart2.attackPower, heart2.damageType)} / III ${damageText(heart3.attackPower, heart3.damageType)} / 5s`],
          [t("label.speed"), speedText("heart")],
          [t("label.weight"), zh ? "固定领袖" : j("fixed leader spawn")]
        ]),
        zh
          ? "领袖敌人：不计入常规出怪权重；若在关卡出怪池中，只会在旗帜波固定刷出 1 个，且没有随机移速浮动"
          : j("Leader enemy: does not count toward regular wave weight; if present in a level pool, one fixed spawn appears on flag waves and it has no random speed variance")
      ],
      description: zh
        ? "心形 I/II/III 会让同一行且位于自己身后的敌怪获得 50% 移速加成。每 5 秒以自身为中心释放半径 1.75 格、向外衰减的粉色爱心 AOE，造成真实伤害。引领技能每秒回复 1 技力，5 技力满时把本列和身后四列、上下各一行内的普通小怪牵引到本行；领袖、Boss 和 Boss 眷属不会被牵引。"
        : j("Heart I/II/III gives same-lane enemies behind it +50% movement speed. Every 5s it releases a pink heart AOE centered on itself with 1.75-cell radius and outward falloff, dealing true damage. Lead gains 1 SP/s; at 5 SP, it pulls ordinary minions in its column plus four columns behind, within one lane up/down, into its lane. Leaders, Bosses, and Boss companions are not pulled.")
    },
    {
      title: zh ? "正方体 Boss 系列" : j("Cube Boss Series"),
      icon: "cube",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.cube.hp} / II ${CUBE_BOSS_STATS.cube2.hp}`],
          [t("label.armor"), "I 300 / II 600"],
          [t("label.mr"), 20],
          [t("label.speed"), CUBE_BOSS_STATS.cube.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh
          ? "晋升：90技力满后消耗30，将 3 个不高于自身等级的小怪各提升一级；优先高等级，同级选最近，不足 3 个目标时不发动。推进：120技力满后在每一行召唤一个与自身同等级的正方形。"
          : j("Promotion: at 90 SP, spend 30 to raise 3 minions up to its own rank by one, prioritizing higher ranks then distance; requires 3 targets. Advance: at 120 SP, summon one square of its own rank in each lane."),
        zh
          ? "正方体 II 只有一个晋升技能，优先选择 II，再用 I 补足。无尽中每级增加 50000 生命、300 护甲，法抗和移速不变。圆最高晋升到 IV。"
          : j("Cube II has one Promotion skill: prioritize rank II, then fill with rank I. Endless ranks add 50000 HP and 300 armor each; resistance and speed stay unchanged. Circles cap at IV.")
      ],
      description: zh
        ? "Boss 不会被阻挡，也不会随血量缩小；到达底线会失败。主线击败后胜利；Boss 无尽则生成更高一级正方体。"
        : j("Bosses cannot be blocked and do not shrink with HP. Reaching the base is defeat. Defeating it clears story stages; Boss Endless spawns the next cube rank.")
    },
    {
      title: zh ? "正四面体 Boss 系列" : j("Tetrahedron Boss Series"),
      icon: "tetrahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.tetrahedron.hp} / II ${CUBE_BOSS_STATS.tetrahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.tetrahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.tetrahedron.magicResistance],
          [t("label.speed"), `I ${CUBE_BOSS_STATS.tetrahedron.speed} / II ${CUBE_BOSS_STATS.tetrahedron2.speed}`],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh
          ? "各等级正四面体使用同一套技能，所有技能和血量阈值召唤的倒三角、射击三角均与自身同等级。无尽高等级保持相同基础面板。"
          : j("All ranks share one skill kit. Skill and HP-threshold summons match the Boss rank. Higher endless ranks retain the same base panel."),
        zh
          ? "冲锋：60技力满后消耗30，使所有普通敌怪在 7 秒内获得加速，I 为 200%、II 为 250%，每级增加 50 个百分点。并使压制技力 +15。"
          : j("Charge: at 60 SP, spend 30 to give ordinary enemies 7s Haste: 200% at I, 250% at II, plus 50 percentage points per rank. It also gives Suppression +15 SP."),
        zh
          ? "冲击：120技力满后消耗60，在 Boss 前方两列每行召唤倒三角 I，并使冲锋技力 +10。压制：160技力满后消耗40，在出怪线每行召唤射击三角 I，并使冲击技力 +20。"
          : j("Impact: at 120 SP, spend 60 to summon Inverted Triangle I in every lane across two columns in front of the Boss, and gives Charge +10 SP. Suppression: at 160 SP, spend 40 to summon Shooting Triangle I in every lane at the spawn line, and gives Impact +20 SP."),
        zh
          ? "首次降至50%生命时，在最远离底线的两列每格召唤倒三角 I，并立刻填满冲锋技力。"
          : j("The first time HP reaches 50% or lower, summons Inverted Triangle I in every cell of the two columns farthest from the base and immediately fills Charge SP."),
        zh
          ? "首次降至10%生命时获得15秒无敌和60秒300%速度加速，并在最远离底线的五列每格召唤倒三角 I；之后所有技能自然回技速度永久翻倍。若此前被直接击杀，则锁1血并触发同一套效果。孤注一掷：50%生命以下每秒回1技力，10满后给接触 Boss 的敌怪永久力量，并使冲锋 +5。"
          : j("The first time HP reaches 10% or lower, gains 15s Invincible and 60s Boss Haste at 300% speed, summons Inverted Triangle I in every cell of the five columns farthest from the base, and permanently doubles all skill natural SP gain. If it would die before this triggers, it locks at 1 HP and triggers the same package. Last Stand: below 50% HP, gains 1 SP/s; at 10 SP, grants permanent Power to enemies touching the Boss and gives Charge +5 SP.")
      ],
      description: zh
        ? "Boss 不会被阻挡，也不会随血量缩小；到达底线会失败。主线击败后胜利；Boss 无尽则在固定位置立即生成更高一级正四面体。"
        : j("Boss cannot be blocked and does not shrink with HP. Reaching the base is defeat. Story defeats clear the stage; Boss Endless immediately spawns the next rank at the fixed entry position.")
    },
    {
      title: zh ? "正十二面体 Boss 系列" : j("Dodecahedron Boss Series"),
      icon: "dodecahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.dodecahedron.hp} / II ${CUBE_BOSS_STATS.dodecahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.dodecahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.dodecahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.dodecahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh
          ? `开局拥有 3 个环绕眷属：I ${dodecahedronCompanion.hp} 生命 / II ${dodecahedronCompanion2.hp} 生命；护甲 ${dodecahedronCompanion.armor} / 法抗 ${dodecahedronCompanion.magicResistance}`
          : j("Starts with 3 orbiting companions: I {0} HP / II {1} HP; {2} armor / {3} MR", [dodecahedronCompanion.hp, dodecahedronCompanion2.hp, dodecahedronCompanion.armor, dodecahedronCompanion.magicResistance]),
        zh ? "眷属中心带有 I/II；有眷属存活时，正十二面体获得 95% 全伤害减免，全部眷属死亡后移除。" : j("Companions show I/II at the center; while any companion is alive, Dodecahedron gains 95% all-damage reduction, removed after all companions die."),
        zh
          ? "眷属攻击循环：20s 后连射射击五边形激光（I 4 次判定 / II 8 次判定，最多 5 连射）；再 30s 后连射五边形迫击（I 2 发 / II 4 发）；再 30s 后释放 3x3 羽翼。"
          : j("Companion attack loop: after 20s, fires Shooting-Pentagon lasers (I 4 / II 8 judgments, at most 5 shots); after 30s, fires Pentagon mortars (I 2 / II 4); after 30s, casts 3x3 Wings."),
        zh
          ? "眷属运动循环：旋转 47s，1s 平移到 Boss 前方一列并分布在本行/上二行/下二行，停留 47s，再 1s 回到旋转。"
          : j("Companion motion loop: orbits for 47s, spends 1s shifting to the front column on the boss lane / two lanes up / two lanes down, holds 47s, then spends 1s returning to orbit."),
        zh
          ? "第 1 个眷属死亡时，Boss 在自身三行发射射击五边形激光（I 7 次判定 / II 14 次判定，分为 5 连射，各次独立计算抗性）；第 2 个眷属死亡时，瞄准最后放置的最多 4 座不同的塔，各发射一颗法术迫击弹，目标数不随 Boss 等级增长。"
          : j("When the 1st companion dies, the Boss fires lasers across its 3 lanes (I 7 / II 14 independent hit judgments over 5 shots). When the 2nd dies, it fires one magic mortar at each of up to 4 most recently placed towers, regardless of Boss rank."),
        zh
          ? "每次眷属死亡时，存活眷属获得 10s 无敌。全部眷属死亡后，正十二面体失去眷属减伤，且无尽羽翼开始回技：4 技力满后消耗 4，使接触 Boss 碰撞体且未飞行的敌怪获得 7s 羽翼飞行。"
          : j("Each companion death gives surviving companions 10s Invincible. After all companions die, Dodecahedron loses companion damage reduction and Endless Wings starts charging: at 4 SP, spend 4 to give 7s Wings Flying to non-flying enemies touching the Boss hitbox.")
      ],
      description: zh
        ? "Boss 本体不会被阻挡，也不会随血量缩小；眷属不会被阻挡，但会像普通敌怪一样随血量变小。到达底线会失败，死亡会直接胜利。"
        : j("The Boss body cannot be blocked and does not shrink with HP. Companions cannot be blocked, but shrink with HP like ordinary enemies. Reaching the base is defeat; killing it clears the stage.")
    },
    {
      title: zh ? "正八面体 Boss 系列" : j("Octahedron Boss Series"),
      icon: "octahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.octahedron.hp} / II ${CUBE_BOSS_STATS.octahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.octahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.octahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.octahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh
          ? "75% / 50% / 25% 生命时各生成一个共享血条的正八面体；每个实体的状态效果独立。"
          : j("At 75% / 50% / 25% HP, spawns another Octahedron that shares the HP bar; each body keeps independent effects."),
        zh
          ? "75% 分身出现在网格内底线侧中路并反向移动；50% 分身出现在网格内左起第 8 列顶部并下行；25% 分身出现在网格内左起第 5 列底部并上行。"
          : j("The 75% copy appears inside the grid at the base-side middle and moves backward; the 50% copy appears inside the grid at the top of column 8 and moves down; the 25% copy appears inside the grid at the bottom of column 5 and moves up."),
        zh
          ? "2 / 3 / 4 个正八面体本体在场时，所有正八面体获得额外 20% / 40% / 60% 全伤害减免；II 的 25% 召唤序列会召唤 2 级领袖。"
          : j("With 2 / 3 / 4 Octahedron bodies on the field, all Octahedrons gain an additional 20% / 40% / 60% all-damage reduction; II's 25% reinforcement sequence summons rank-2 leaders.")
      ],
      description: zh
        ? "所有正八面体都可以被攻击，伤害扣同一条 Boss 血量。只有向底线移动的实体会触发失败。"
        : j("All Octahedron bodies can be attacked and damage the shared Boss HP. Only bodies moving toward the base can trigger defeat.")
    },
    {
      title: zh ? "正二十面体 Boss 系列" : j("Icosahedron Boss Series"),
      icon: "icosahedron",
      lines: [
        statLine([
          [t("label.hp"), "P1 300000 / P2 200000 / P3 300000 / P4 300000"],
          [t("label.armor"), "P1 300 / P2 150 / P3 200 / P4 200"],
          [t("label.mr"), "P1 20 / P2 20 / P3 90 / P4 60"],
          [t("label.speed"), CUBE_BOSS_STATS.icosahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh
          ? "第五章主线终章 Boss。P1 使用终极推进、心跳α、心跳β；P2 拥有 50% 全伤害减免，使用正四面体II式技能组和飞跃，召唤物为3级，冲击/压制初始技力为75，飞跃初始技力为35；P3 拥有 70% 常态全伤害减免，使用5-5敌池家族的可用1/2/3级，且本战领袖均为3级；P4 为金色最终血条，使用正八面体式共享血条分身，但阈值分身不会无敌也不会召唤阳炎爆弹。"
          : j("Chapter 5 finale Boss. Phase 1 uses Ultimate Advance, Heartbeat Alpha, and Heartbeat Beta; Phase 2 has 50% all-damage reduction, uses a Tetrahedron II-style skill kit plus Leap, summons rank III minions, starts Impact/Suppression at 75 SP, and starts Leap at 35 SP; Phase 3 has 70% baseline all-damage reduction, uses the 5-5 enemy family expanded to available rank I/II/III variants, and leaders in this fight are rank III; Phase 4 is the gold final bar and uses Octahedron-style shared-HP bodies, but threshold bodies do not become invincible and do not summon Mirage Sun Bombs.")
      ],
      description: zh
        ? "Boss 不会被阻挡，也不会随血量缩小；到达底线会失败，死亡会直接胜利。正二十面体 I 的碰撞体为 4.95x4.95 格。"
        : j("Boss cannot be blocked and does not shrink with HP. Reaching the base is defeat; killing it clears the stage. Icosahedron I uses a 4.95x4.95-cell hitbox.")
    },
    {
      title: zh ? "小星形十二面体 Boss 系列" : j("Small Stellated Dodecahedron Boss Series"),
      icon: "smallStellatedDodecahedron",
      lines: [
        statLine([
          [t("label.hp"), CUBE_BOSS_STATS.smallStellatedDodecahedron.hp],
          [t("label.armor"), CUBE_BOSS_STATS.smallStellatedDodecahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.smallStellatedDodecahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.smallStellatedDodecahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        zh ? "暂无技力技能；主要威胁来自 Boss 本体推进和接触伤害。" : j("No SP skills for now; its main threat is boss-body pressure and contact damage.")
      ],
      description: zh
        ? "Boss 不会被阻挡，也不会随血量缩小；到达底线会失败，死亡会直接胜利。"
        : j("Boss cannot be blocked and does not shrink with HP. Reaching the base is defeat; killing it clears the stage.")
    }
  ]);
}

export function towerEncyclopediaEntries(): EncyclopediaEntry[] {
  return allCardDefinitions.map((card) => towerEncyclopediaEntry(card.id));
}

export function towerEncyclopediaEntry(id: CardId): EncyclopediaEntry {
  return localizeEncyclopediaEntry(buildTowerEncyclopediaEntry(id));
}

function buildTowerEncyclopediaEntry(id: CardId): EncyclopediaEntry {
  const card = getCardDefinition(id);
  return {
    title: `${card.id}  ${categoryName(card.category)}${isTowerOverlayType(card.id) ? (isZh() ? "/特殊" : j("/Special")) : ""}`,
    card,
    lines: towerLines(card),
    description: towerDescription(card.id)
  };
}

function towerLines(card: CardDefinition) {
  const firstLine = statLine([
    [t("label.cost"), card.id === "?" ? (isZh() ? "同目标" : j("As target")) : card.cost],
    [t("label.cd"), card.id === "?" ? (isZh() ? "目标 ×2" : j("Target x2")) : seconds(card.cooldown)],
    [t("label.hp"), card.category === "special" ? "/" : card.maxHp],
    [t("label.armor"), card.category === "special" ? "/" : card.armor ?? 0],
    [t("label.mr"), card.category === "special" ? "/" : card.magicResistance ?? 0]
  ]);
  const effectParts = [cardSummary(card)];
  if (card.attackSpeed !== undefined) {
    effectParts.push(`${isZh() ? "攻速" : j("AS")} ${card.attackSpeed} (${seconds(attackIntervalMs(card.attackSpeed))})`);
  }
  if (card.rangeCells) {
    effectParts.push(`${isZh() ? "范围" : j("range")} ${card.rangeCells}`);
  }
  if (card.hitProduceAmount) {
    effectParts.push(`${isZh() ? "受击" : j("on hit")} ${EFFECT_SYMBOLS.chars}${card.hitProduceAmount}`);
  }
  if (card.attackProduceAmount) {
    effectParts.push(`${isZh() ? "命中" : j("attack hit")} ${EFFECT_SYMBOLS.chars}${card.attackProduceAmount}`);
  }
  const secondLine = `${t("label.effect")}: ${effectParts.join("  ")}`;
  return [firstLine, secondLine, `${t("label.upgrade")}: ${towerUpgradeText(card.id)}`];
}

function towerDescription(id: CardId) {
  const zh = isZh();
  const shellDescription = zh ? "同格防护层，可与一座塔共用一格，部署顺序不限。每格最多一层防护，圆括号与方括号不能叠套或互相升级。内部塔受到的所有伤害优先由防护层承受，按其自身护甲与法抗结算；击破防护层的那次伤害不向内部溢出。范围攻击每格只判定一次，多判的后续判定可在防护层破坏后命中内部塔。防护层与内部塔独立治疗、升级、擦除和移位。点击两侧可单独标记自动升级或擦除，点击中心操作内部塔。不能被 @ 复制。"
    : j("Protective layer sharing a cell with one tower, in either deployment order. Each cell allows only one shell: parentheses and square brackets cannot stack or upgrade each other. Receives the occupant's damage using its own armor and MR, without spillover on the breaking hit. Area attacks resolve once per cell; later judgments can hit the exposed occupant. Shell and occupant have independent healing, upgrades, erasure and shifting. Side clicks select the shell for auto-upgrades or erasure; the center selects the occupant. Cannot be copied by @.");
  const descriptions: Record<CardId, string> = {
    "^": zh ? "与普通塔和括号共用一格，不阻挡敌怪且不受伤害。使同格基础费用不超过999的塔等级乘以自身有效等级+1，之后照常计算等级收益递减。自身也遵循通用等级软上限。可以先独立部署；同格有过其他塔后，其他塔全部消失时自身死亡，NUL不视为消失。" : j("Shares a cell with a regular tower and a shell. Does not block enemies or take damage. Multiplies the level of same-cell towers costing <=999 by its own softcapped level +1, before their normal level scaling. Can be deployed alone; after sharing its cell, dies when all other occupants disappear. NUL does not count as removal."),
    "y": zh ? "火环：每5技力储存一次，最多7次。点击释放全部已存次数，火球等角度环绕自身旋转，3秒扩张、3秒保持、3秒收回。命中施加攻击力25%强度的独立燃烧，持续5秒；每颗火球对同一目标的命中间隔为0.75秒。升级提升80%基础倍率。"
      : j("Fire Ring: stores one charge per 5 SP, up to seven. Click to release all stored charges as equally spaced orbiting fireballs: 3s expansion, 3s hold, 3s retraction. Hits apply independent 5s burns at 25% ATK, with a 0.75s per-ball, per-target interval. Upgrades add 80% of the base multiplier."),
    "/": zh ? "物理护盾出口，只进不出。保护自身为中心、缺四角的 5×5 范围内的友方塔，包括自己，受 & 拓扑影响。在目标护甲结算后，每抵消 1 点物理伤害消耗 3 点库存伤害；储备不足时抵消部分伤害。多个出口按部署顺序补足减免，不重复消耗。仅成功抵消时，在受保护塔上显示短暂白色光环护盾。法术伤害和真实伤害不受影响。多判按剩余总伤害计入储备，不执行库存原本的攻击或附带效果，不接收无伤害行动。缓存为 128 × 有效等级，升级只增加容量，保留库存。"
      : j("Input-only physical shield outlet. Protects friendly towers, including itself, in a centered 5x5 area without corners, respecting & topology. After the target's armor, spends 3 stored damage per 1 physical damage absorbed. Insufficient reserves give partial protection. Multiple outlets contribute in placement order without redundant spending. Successful absorption briefly displays a white halo shield on the protected tower. Magic and true damage are unaffected. Counts remaining total multi-hit damage without executing stored attacks or effects; rejects non-damaging actions. Capacity is 128 per effective level; upgrades only expand capacity and retain stock."),
    "*": zh ? "法术护盾出口，只进不出。保护自身为中心、缺四角的 5×5 范围内的友方塔，包括自己，受 & 拓扑影响。在目标法抗结算后，每抵消 1 点法术伤害消耗 3 点库存伤害；储备不足时抵消部分伤害。多个出口按部署顺序补足减免，不重复消耗。仅成功抵消时，在受保护塔上显示短暂蓝色光环护盾。物理伤害和真实伤害不受影响。多判按剩余总伤害计入储备，不执行库存原本的攻击或附带效果，不接收无伤害行动。缓存为 128 × 有效等级，升级只增加容量，保留库存。"
      : j("Input-only magic shield outlet. Protects friendly towers, including itself, in a centered 5x5 area without corners, respecting & topology. After the target's MR, spends 3 stored damage per 1 magic damage absorbed. Insufficient reserves give partial protection. Multiple outlets contribute in placement order without redundant spending. Successful absorption briefly displays a blue halo shield on the protected tower. Physical and true damage are unaffected. Counts remaining total multi-hit damage without executing stored attacks or effects; rejects non-damaging actions. Capacity is 128 per effective level; upgrades only expand capacity and retain stock."),
    "?": zh ? "模仿者。在选卡时指定一座已解锁的常规塔，可与原卡同时携带，独立计算冷却。费用与目标相同，卡牌冷却为目标的两倍。部署后立即使用目标的外观、属性、行为和升级规则，也可参与自动升级。常规塔：基础费用 999 及以下；超级塔：1000–9999；究极塔：10000 及以上。"
      : j("Imitator. Choose an unlocked regular tower in the loadout. Can accompany the original card with an independent cooldown. Costs the same as the target, with twice its card cooldown. Immediately deploys as the target, inheriting its appearance, stats, behavior and upgrade rules, including normal auto-upgrades. Regular: base cost <=999; Super: 1000-9999; Ultimate: 10000+."),
    "()": shellDescription,
    "[]": shellDescription,
    "!": zh ? "持续攻击附着卡。放在已有塔上，永久允许该塔按原攻速和连射规则执行无需锁定目标的常规攻击，即使本行或射程内没有敌怪。适用于平射弹幕、激光、范围波；无需点选目标的技能满技力自动释放；需要选位置或方向的技能仍手动释放。不绕过小 x、追踪迫击炮、斩击等必须有目标的条件。附着后显示金色 !，重复使用不叠加，升级和移动保留效果。生效后本卡冷却缩短为 30 秒 / 自身有效等级。"
      : j("Continuous-fire attachment. Apply to an existing tower to permanently allow free-aim regular attacks at their normal cadence and volley count, even with no enemies in the lane or range. Supports ordinary projectiles, lasers and area waves. Automatically activates ready skills that need no targeting; skills requiring a position or direction remain manual. Does not bypass target requirements for homing shots, predictive mortars or targeted slashes. Shows a gold ! marker, does not stack, and persists through upgrades and movement. After resolving, this card's cooldown becomes 30s / its effective level."),
    "0": zh ? "管道蓄存器。自动接收和转发弹幕或行动效果，容量为 128 × 有效等级。支持激光、追踪弹、迫击炮、生产、治疗、技能和一次性效果。源塔照常支付技力、攻击冷却和自伤；一次性塔照常消失，只把效果存入管道。保留输入时等级、攻击力、属性及多判信息，不复制行动。空格和无关塔是透明通路，按可达接收节点轮流均分；双向连接允许回流，每步最多转交一次。堵塞或断线保留库存，摧毁后库存消失。升级提升容量，支持自动升级；临时等级消失时不删除超额库存。"
      : j("Pipeline buffer with capacity 128 per effective level. Automatically forwards projectiles or action payloads, including lasers, homing shots, mortars, production, healing, skills and one-shot effects. Sources still pay SP, attack cooldowns and self-damage; consumed towers disappear while their effects enter the pipe. Snapshots input level, attack, type and hit counts without duplication. Transparent routes distribute equally among reachable receivers, with backflow and at most one delivery per tick. Disconnection retains stock; destruction loses it. Upgrades and auto-upgrades expand capacity; losing temporary levels retains excess stock."),
    "-": zh ? "消去器，只进不出。拥有与 0 相同的 128 × 有效等级本地缓存，不会向管道转发。每 0.1 秒最多使用一颗已收到的弹幕，拦截半径 2.6 格内的敌方平射弹或迫击炮弹。每消去 1 点敌方伤害消耗 5 点我方伤害，双方余量保留，多判逐次扣除。未完全消去的敌弹仍会命中或爆炸。多个减号可共同拦截；激光和非弹体技能不受影响。升级保留库存，临时等级消失不删除超额库存。"
      : j("Input-only interceptor with a local buffer of 128 shots per effective level, like 0. Never forwards ammunition. Every 0.1s uses at most one delivered shot against enemy bullets or mortars within 2.6 cells. Spends 5 friendly damage per 1 enemy damage canceled, preserving both remainders and individual judgments. Surviving enemy shots still hit or explode. Multiple interceptors can cooperate; lasers and non-projectile skills are unaffected. Upgrades retain stock, including excess stock after temporary levels expire."),
    "+": zh ? "治疗出口，只进不出。将收到的伤害以 5:1 转换为治疗，治疗自身为中心、缺四角的 5×5 范围内所有友方塔，范围同小 e，受 & 的拓扑交换影响，不显示光环。多判按剩余总伤害换算；消耗库存后不再执行原攻击或附带效果。范围内没有受伤塔时保留库存。缓存与 - 相同，为 128 × 有效等级；处理速度固定为每秒 25 份。升级只提升缓存容量，保留库存；临时等级消失不删除超额库存。不接收生产等无伤害行动。"
      : j("Input-only healing outlet. Converts incoming damage to healing at 5:1 for every friendly tower in a centered 5x5 area without the four corners, including itself. Matches small e's range, respects & topology and has no aura outline. Counts remaining total multi-hit damage; consumed payloads do not execute their original attacks or effects. Retains stock when nobody in range is injured. Like -, capacity is 128 per effective level; consumption stays at 25 payloads/s. Upgrades increase capacity only and retain stock, including excess stock after temporary levels expire. Rejects non-damaging actions such as production."),
    "&": zh ? "格子拓扑交换。部署后选择另一个格子，可为空格或有塔的格子。交换自身所在格与选中格在塔之间计算中的逻辑位置，影响治疗、光环、连接、镜像、复制和生成塔。实际位置、敌人阻挡、对敌索敌及弹幕不变。多个交换按建立顺序叠加；本塔消失后移除其交换。范围边框同步显示远端格和缺口。右键可取消选格，之后点击本塔继续。"
      : j("Cell topology swap. After deployment select a different empty or occupied cell. Exchanges its cell and the selected cell for tower-to-tower healing, auras, networks, mirrors, copying and summons. Physical positions, enemy blocking, offensive targeting and projectiles are unchanged. Swaps compose in activation order and are removed when their & disappears. Range outlines show remote cells and holes. Right-click cancels selection; click the unconfigured & to resume."),
    "=": zh ? "特殊型边连接件，不占格且不受攻击。点击切换双向 =、单向 >、反向 <、关闭 ≠；纵向旋转方向。通路可经过空格和无关塔，按可达接收节点均分，同一节点有多条路径也只算一份。遇到 0、+、1、-、*、/ 必须交给该节点，满仓不能穿过。每条连接每秒流速为 25 × 等级，最多积攒一秒额度；整条路径成功才扣流量，无缓存。源塔基础费用须不超过 999；无可用通路时正常发射。选中 = 叠放升级，可挂自动升级；橡皮擦移除。"
      : j("Special edge connector; no tile occupancy or attackable body. Click cycles bidirectional, forward, backward and closed modes; vertical directions rotate. Routes pass through empty cells and unrelated towers, distributing equally among reachable receivers regardless of path count. A 0, +, 1, -, * or / stops transit, even when full. Each link refills 25 shots/s per level with one second of credit; charge the whole path only on successful delivery. No storage. Sources must cost at most 999 and fire normally when no route is available. Stack = to upgrade, mark for auto-upgrade, or erase the edge."),
    "1": zh ? "管道出口，只进不出。收到与自身数字相同数量的弹幕或行动后，一起发射或执行。使用出口位置和朝向，保留输入时的等级、攻击力、属性、多判及弹幕剩余射程；有目标的技能保留选定目标。灰烬效果不消耗出口，因为源塔已经消失。只执行实际收到的行动，不自动生成额外攻击或技能。升级仅增加数字和等待数量，不提高输出等级或伤害；不参与自动升级。"
      : j("Input-only pipeline outlet. Waits for its displayed number of projectiles or actions, then fires or executes the batch together. Uses the outlet's position and facing while preserving input level, attack, type, hit counts and remaining projectile range; targeted skills keep selected targets. Consumed-tower effects do not consume the outlet: the source has already disappeared. Executes only delivered actions, with no free attacks or skills. Upgrades change grouping only, not output level or damage. No auto-upgrades."),
    "@": zh ? "持续复制朝向前方一格的字符塔，包含 ASCII 扩展字符：基础费用须不超过 999，不能是 b、t 等快速生效卡。复制其基础面板、机制、升级规则和外框，但字符保持 @，使用自身等级和朝向，不继承目标的临时加成或当前技力。前方没有合格目标时无额外能力。切换时保留血量比例，重新开始攻击或技能准备。" : j("Continuously copies the character tower one cell ahead, including ASCII Expansion characters, if its base cost is at most 999. Excludes instant effect cards such as b/t. Copies base stats, behavior, upgrade rules and border, but retains @, its own level and facing. Does not inherit target buffs or current SP. No eligible target means no extra ability. Switching preserves HP ratio and restarts attack/skill preparation."),
    "#": zh ? "推箱子。初始 0 技力，上限 30，每秒恢复 1；满技力后点击，再选择上下左右一个有塔的相邻格。消耗 30 技力，将该方向连续相接的塔整体推动一格，自身不动，移动持续约 0.5 秒。越界或被推入封禁格的塔按擦除处理。右键取消选向，无效选择不消耗技力。" : j("Box Push. Starts at 0 SP, recovers 1 SP/s up to 30. Click when ready, then select a cardinally adjacent occupied cell. Spends 30 SP to push the contiguous line of towers one cell over 0.5s without moving itself. Towers pushed off the board or into sealed cells are erased. Right-click cancels targeting; invalid selections cost no SP."),
    u: zh ? "连结防御塔。与上下左右接壤的塔共享生命，相邻或共用邻塔的小 u 会合并为同一网络。网络生命上限为所有成员自身生命上限之和，除以小 u 的实际数量（不计等级）。伤害按被击中塔的抗性结算后扣除共享生命，治疗补充共享池；共享生命耗尽时所有成员死亡。加入、退出与拆分保持生命比例，已有网络合并按原网络生命上限加权平均。每座塔显示相同的共享生命比例。" : j("Links cardinally adjacent towers into a shared health network. Adjacent u towers or those sharing a neighbor merge networks. Shared max HP is the sum of members' own max HP divided by the number of u towers, not their levels. Hits use the struck tower's defenses; damage and healing affect the pool. All members die when it empties. Joining, leaving and splitting preserve HP ratio; merging existing networks uses their previous max-HP-weighted ratio. All members display the same HP ratio."),
    "~": zh ? "提取卡。放在已有塔上，按目标基础费用乘永久等级计算总价，提取其中一部分加入共享池，并像橡皮擦一样擦除目标。临时等级不计入总价；多次提取会累加。下一次使用基础费用不超过 999 的卡时，按池内金额向下取整计算部署次数，至少一次，并支付全部部署费用；新塔直接获得相应等级，已有同类塔则增加相应等级。成功后消耗整个池，失败不消耗。" : j("Extraction card. Erases a target tower and adds a fraction of its base cost times permanent level to a shared pool, excluding temporary levels. Repeated extractions accumulate. The next card costing at most 999 deploys floor(pool / base cost) times, at least once, charging the full cost. New towers start at that level; matching towers gain that many levels. Success empties the entire pool; failure preserves it."),
    A: zh ? "直线物理射手。沿本行平射，命中后有碎片粒子。" : j("Straight physical shooter. Fires along its lane with hit shards."),
    a: zh ? "短程物理射手。机制类似 A，但只攻击自身和前方 4 格内的目标。" : j("Short-range physical shooter. Similar to A, but only attacks within itself plus 4 tiles ahead."),
    B: zh ? "防御塔。阻挡敌怪，只会对近战伤害反伤 400 物理伤害。" : j("Defender. Blocks enemies and reflects 400 physical damage only against melee hits."),
    b: zh ? "小 b。放在已有塔上，短暂占格后让目标塔切换朝向；反向塔会镜像边框和字符，并显示黄色 < 标记。再次使用可转回正向。" : j("Turn card. Place it on an existing tower; it briefly occupies the cell, then toggles that tower's facing. Reversed towers mirror their border and letter and show a yellow < marker. Use it again to turn the tower back."),
    t: zh ? "真实伤害增幅。放在已有塔上，短暂占格后让目标塔在持续时间内造成的所有伤害变为真实伤害；目标塔会显示比自动升级更外侧的金色光环。" : j("True-damage amplifier. Place it on an existing tower; it briefly occupies the cell, then makes all damage dealt by the target tower become true damage for the duration. The target shows a gold ring outside the auto-upgrade ring."),
    C: zh ? "物理溅射炮。沿本行发射炮弹，命中后对 1.75 格半径造成随距离衰减的范围伤害。" : j("Physical splash cannon. Fires down its lane and deals 1.75-cell radius splash with distance falloff on hit."),
    c: zh ? "极速钟。每秒回复 1 技力，20 满后显示边框；点击消耗全部技力，使自身进入 10 秒闪烁状态。所有激活的 c 会让基础费用 999 或以下的其他卡槽冷却速度变为等级和 +1 倍，c 自身卡槽冷却不受影响；Shift+点击可同时激活所有满技力的 c。" : j("Speed clock. Gains 1 SP/s up to 20 and shows its border when full; clicking it spends all SP and makes it flash for 10s. Active c towers make other card-slot cooldown speed equal active level sum + 1 for cards with base cost 999 or lower; c's own card cooldown is unaffected. Shift-click activates all full c towers."),
    D: zh ? "纯防御塔。高护甲，用来拖住近战敌怪。" : j("Pure defender with high armor for stalling melee enemies."),
    O: zh ? "抗法防御塔。机制和 D 类似，拥有中等护甲和高法术抗性。" : j("Magic-resistant defender. Similar to D, with moderate armor and high magic resistance."),
    o: zh ? "导向防御塔。面板同 B，但攻击力为 0，不反伤。导向（orientation）：初始 0 技力，每秒回复 1，上限 10；满技力后点击消耗 10，持续 6 秒，期间不回技。原本瞄准自身缺角 5x5 范围内塔的敌方攻击和技能改为瞄准小 o，包括已在飞行中的锁定迫击弹；无目标弹幕、直线激光和范围攻击不受影响。范围开启时为浅绿色，未开启时暗淡。多个导向重叠时优先最近开启的，已锁定生效中小 o 的攻击不再互相转移。" : j("Orientation defender. Same baseline as B, but 0 ATK and no retaliation. Starts with 0 SP, recovers 1 SP/s up to 10. Click when ready to spend 10 SP for 6s; SP recovery pauses while active. Enemy attacks and skills targeting towers in its centered 5x5 area without corners are redirected to o, including airborne locked mortars. Untargeted projectiles, line lasers and area attacks are unchanged. The range is pale green while active and dim otherwise. The most recently activated overlapping o takes priority; attacks already targeting an active o do not bounce between redirectors."),
    R: zh ? "反弹防御塔。机制和 O 类似；敌方弹幕击中它时仍会造成伤害，但弹幕会被反射为同伤害、同类型的我方弹幕。锁定迫击弹命中 R 时会被反射回发射者。" : j("Reflect defender. Similar to O; enemy projectiles still damage it on hit, then reflect into friendly projectiles with the same damage and damage type. Locked mortars that hit R are reflected back at the shooter."),
    X: zh ? `生产塔。按攻速每 10 秒产生 ${EFFECT_SYMBOLS.chars}25，也是主要字符来源之一；热忱可以加快生产。` : j("Producer. Generates {0}25 every 10s using attack speed, so Zeal speeds it up.", [EFFECT_SYMBOLS.chars]),
    x: zh ? "追踪法术射手。每次从攻击形四角发射 4 枚 > 法术追踪弹。对命中时非飞行的目标伤害降低 35%，包括地面 Boss。小 x 开火时优先锁定离小 x 最近的可攻击飞行敌怪；没有飞行敌怪时锁定离小 x 最近的可攻击敌怪或 Boss。追踪弹只追锁定目标，目标死亡或消失后才改为锁定离子弹最近的可攻击敌怪或 Boss。" : j("Homing magic attacker. Fires four > magic homing shots from the attack-shape corners. Deals 35% less damage to targets that are not Flying on impact, including ground Bosses. When x fires, it prioritizes the attackable Flying enemy nearest to x; if none exist, it locks the attackable enemy or Boss nearest to x. Shots keep chasing their locked target and only retarget to the nearest attackable enemy or Boss to the shot if that target dies or disappears."),
    Y: zh ? `受击生产塔。不攻击；每次受到攻击时产生 ${EFFECT_SYMBOLS.chars}12。` : j("Hit producer. Does not attack; generates {0}12 each time it is attacked.", [EFFECT_SYMBOLS.chars]),
    d: zh ? "碎甲激光射手。沿本行发射浅蓝色法术激光，穿透敌怪，直到命中第一个拥有法术抗性的敌怪后停止。被命中的敌怪获得 10 秒碎甲，最终护甲降低 50%；重复命中会刷新持续时间。碎甲敌怪头顶显示白色 ▣ 图标。" : j("Sunder laser attacker. Fires a light-blue magic laser along its lane, piercing enemies until it hits the first enemy with magic resistance. Hit enemies gain 10s Sunder, reducing final armor by 50%; repeated hits refresh the duration. Sundered enemies show a white ▣ icon above them."),
    z: zh ? "削技激光射手。面板和激光规则同小 d：每 3 秒沿本行发射 400 法术伤害的浅蓝色穿透激光，击中第一个拥有法抗的敌怪后停止。命中时使目标每个已有技能各扣除 1 技力，最低为 0，包含领袖但不包含 Boss；对 Boss 仍正常造成伤害。不重置回技进度，不中断已开启技能，也不施加碎甲。无敌目标不会被扣技力。通关首次出现天使五边形的 3-8 后解锁。" : j("SP-draining laser attacker. Same panel and laser rules as d: fires a light-blue piercing laser for 400 magic damage every 3s, stopping after the first magic-resistant enemy. Each hit removes 1 SP from each existing skill, down to 0, including leaders but excluding Bosses. Bosses still take normal damage. Preserves recovery progress and active skills; does not apply Sunder. Invincible targets lose no SP. Unlocked after clearing 3-8, the first Angel Pentagon stage."),
    E: zh ? "三连物理射手。前方扇形区域内有可攻击目标时开火；向前平射，并向上/下各偏转 10 度发射一发。转向时判定扇形与弹幕一起反向。" : j("Triple physical shooter. Fires when an attackable target is inside its forward fan: one straight shot plus two shots at +/-10 degrees. Reversing mirrors both the targeting fan and projectiles."),
    e: zh ? "热忱治疗塔。拥有和 T 相同的 5x5 去角范围，并显示红色范围框；每次治疗范围内所有受伤塔 90 生命。范围内所有塔，包括自己，获得不叠加的热忱，攻击速度提高 35%。" : j("Zeal healer. Uses the same centered 5x5 no-corner range as T and shows a red range border; each heal pulse restores 90 HP to every damaged tower in range. All towers in range, including itself, gain non-stacking Zeal for +35% attack speed."),
    g: zh ? "不屈治疗塔。红框范围为以自身为中心的 3x3，包含自身；每 2 秒治疗范围内所有受伤塔各 90 生命，包括负血量的塔。范围内塔获得基础生命 15% × 小 g 有效等级的不屈，受益塔升级加血不增加额度。多个小 g 取最高值，不叠加，不提供热忱。" : j("Unyielding healer. Its red-bordered range covers a centered 3x3 area, including itself. Every 2s it heals every damaged tower in range for 90 HP, including towers with negative HP. Grants Unyielding equal to 15% of each target's base HP per effective g level, unaffected by the target's HP upgrades. Only the strongest source applies. Does not grant Zeal."),
    M: zh ? "下向三连物理射手。攻击方向朝下，出弹点保持在列中心。" : j("Downward triple physical shooter. Fires downward from the column center."),
    m: zh ? "镜像塔。若小 m 的左右或上下相邻格一边有可镜像塔、另一边为空且可部署，会在空格生成同种类、同朝向、同等级的镜像。小 b / 小 t 这类短暂效果塔也可被镜像；若对面已有塔，会在对面塔上生成对应效果。基础费用 999 以上的塔不能被镜像。镜像关系会组成网络；网络内任一塔消失会让全网以同一事件消失。小 m 消失时，会擦除自己周围镜像状态塔所属的整个镜像网络。" : j("Mirror tower. If one side of m has a mirrorable tower and the opposite side is an empty deployable cell, m creates a same-type, same-facing, same-level mirror there. Transient effect towers like b / t can also be mirrored; if the opposite side already has a tower, the mirrored effect applies to that tower. Towers with base cost above 999 cannot be mirrored. Mirror links form networks; if any tower in a network disappears, the whole network disappears through the same event. When m disappears, it erases the full mirror networks adjacent to it."),
    V: zh ? "预判术法炮。沿本行投掷 * 炮弹，优先锁定远程敌怪（含射击、激光和迫击炮），其次选择单次攻击伤害最高的目标，伤害相同则选择最近的目标。按锁定瞬间的移速预判落点；落点没有命中目标时会打空。" : j("Predictive magic cannon. Lobs * shells along its lane. Prioritizes ranged enemies (including shooters, lasers and mortars), then highest per-hit attack damage, then nearest target. Predicts the landing point from target speed at lock time; it can miss."),
    v: zh ? "预判凝滞炮。沿本行投掷 * 炮弹，锁定自身前方第一个敌怪并按锁定瞬间的移速预判落点；落地造成 1.75 格半径衰减法术范围伤害，并对命中的普通敌怪施加 2 秒凝滞。" : j("Predictive Stasis cannon. Lobs * shells along its lane, targeting the first enemy ahead and predicting the landing point from target speed at lock time. On impact, it deals 1.75-cell falloff magic AOE and applies 2s Stasis to ordinary enemies hit."),
    W: zh ? "上向三连物理射手。攻击方向朝上，出弹点保持在列中心。" : j("Upward triple physical shooter. Fires upward from the column center."),
    w: zh ? "巡空防御塔。数值和 B 相同；初始 8 技力，每秒回复 1 技力，上限 10。满技力时外框闪烁；点击消耗 10 技力，获得 10 秒飞行和光环。飞行期间不阻挡地面敌人，但可以阻挡普通飞行敌人；高空飞行不会被阻挡。技能结束后才重新回技，升级会重置技力。" : j("Air patrol defender. Same baseline stats as B; starts at 8 SP, gains 1 SP/s up to 10. At full SP its border flashes; click to spend 10 SP and gain 10s Flying with a halo. While flying it no longer blocks ground enemies, but can block regular Flying enemies; High Flight is never blocked. SP regeneration resumes only after the skill ends, and upgrades reset SP."),
    F: zh ? "触发器。阻挡敌怪或被点击时立刻消失，并在 4x4 范围内连续释放冲击波。" : j("Trigger. Disappears on blocking or when clicked, then releases rapid shockwaves in a 4x4 area."),
    f: zh ? "全场凝滞触发器。机制和 F 类似，可被点击主动触发；触发时消失，不造成伤害，而是让全场普通敌怪获得凝滞。" : j("Global Stasis trigger. Similar trigger rules to F and can be clicked manually; disappears on trigger and deals no damage, applying Stasis to all ordinary enemies on the field."),
    i: zh ? "冻结触发器。机制和 f 类似，可被点击主动引爆；触发时消失，冻结半径 2.6 格内的所有敌怪。冻结期间敌怪无法移动，攻击和技能不会触发；冻结期间累计受到的实际物理伤害达到最大生命值一半时，会提前解除冻结。" : j("Freeze trigger. Similar trigger rules to f and can be clicked manually; disappears on trigger and freezes all enemies in a 2.6-cell radius. Frozen enemies cannot move, attack, or use skills; accumulated physical damage taken during Freeze breaks it early once it reaches half max HP."),
    l: zh ? "列式法术触发器。机制和 F 类似，可被点击主动引爆；触发时消失，对整列横向 0.75 格范围造成一次法术伤害。" : j("Column magic trigger. Similar to F and can be clicked to detonate manually; disappears on trigger and deals one magic hit to a full-column area with 0.75-cell horizontal range."),
    r: zh ? "反转触发器。点击或阻挡敌怪时消耗自身，以粉色脉冲对半径 1.8 格内造成一次攻击力 250% 的法术伤害（基础 1000），命中后赋予反转，每个有效等级持续 5 秒。对高空飞行、潜地和无敌目标无效。反转期间左右朝向相反，到期恢复；重复命中延长持续时间，不叠加翻转。" : j("Reversal trigger. Consumed on click or contact, releasing a pink pulse that deals 250% ATK magic damage (1000 base) once within a 1.8-cell radius. Successful hits apply Reversal for 5 seconds per effective level. High Flight, burrowed and invincible targets are unaffected. Temporarily reverses horizontal facing; repeated hits extend duration without stacking flips."),
    G: zh ? "延迟触发器。放置 15 秒后准备完成，接触敌怪时消失并造成高额法术伤害。" : j("Delayed trigger. Arms after 15s, then disappears on contact to deal heavy magic damage."),
    H: zh ? "治疗塔。治疗以自身为中心 3x3 范围内生命百分比最低的一座塔。" : j("Healer. Heals the lowest-HP-percent tower in a centered 3x3 area."),
    h: zh ? "守护者。每秒回复 1 技力，20 技力满后若自己或 3x3 范围内有缺血塔，会自动消耗 20 技力治疗自己，并治疗范围内生命百分比最低的一座缺血塔。" : j("Guardian. Gains 1 SP/s up to 20; when full, if itself or a tower in its 3x3 area is damaged, it spends 20 SP to heal itself and the lowest-HP-percent damaged tower in that area."),
    P: zh ? "广域治疗塔。治疗身后三列、自身列和前方四列、以自己为中心三行内生命百分比最低的一座塔。" : j("Wide healer. Heals the lowest-HP-percent tower in a 3-lane area covering three rear columns, its column, and four forward columns."),
    p: zh ? "群体治疗塔。范围和 H 一致，治疗自身 3x3 范围内生命百分比最低的三座缺血塔；目标不足时治疗所有可治疗目标。" : j("Group healer. Same range as H: heals the three lowest-HP-percent damaged towers in its centered 3x3 area, or all available targets if fewer than three are damaged."),
    I: zh ? "短程法术射手。只攻击自身和前方 5 格内的目标。" : j("Short-range magic shooter. Attacks only within itself plus five tiles ahead."),
    Q: zh ? "整行控制射手。沿本行发射 $ 法术弹幕；命中普通敌怪后施加 1 秒凝滞，使其移动速度降低 30%。Boss 不会受到凝滞影响。" : j("Full-lane control shooter. Fires $ magic projectiles along its lane; hits apply 1s Stasis to ordinary enemies, reducing movement speed by 30%. Bosses ignore Stasis."),
    J: zh ? "短程法术溅射。范围和 I 一致，发射 # 弹幕并造成 1.75 格半径、随距离衰减的范围法术伤害。" : j("Short-range magic splash attacker. Same range as I, firing # projectiles with 1.75-cell radius splash and distance falloff."),
    K: zh ? "近程斩击塔。攻击自身一格和前方两格内的单体目标，释放十字斩特效。" : j("Close-range slasher. Hits one target within itself plus two tiles ahead, with a cross slash."),
    k: zh ? "近程推波塔。攻击自身列和前方一列的上下三行，并额外覆盖本行更前方一格；每秒释放弧形推波，对范围内所有敌怪造成法术伤害。" : j("Close-range wave attacker. Covers a 2x3 area over its column and the next column plus one extra forward cell in its lane; every second releases an arc wave that deals magic damage to all enemies in range."),
    S: zh ? "主动术法迫击塔。30 技力满后显示边框；点击进入瞄准，指定任意落点后连射三发 S 形抛物线迫击弹，每发造成 3x3 范围法术伤害。右键或点击其他 UI 可取消瞄准。" : j("Active spell mortar. At 30 SP, shows its border; click to aim, then choose any target point to fire three arcing S shells, each dealing 3x3 magic AOE damage. Right-click or clicking other UI cancels aiming."),
    s: zh ? "小写 s。基础攻击力为 0；每 20 秒在自身前方最近的空格生成一个同等级小 a。如果自身被转向，会向反方向寻找空格，生成的小 a 也继承转向。" : j("Lowercase s. Base attack is 0; every 20s, it creates a same-level a in the nearest empty cell in front. If s is turned, it searches the reversed direction and the created a inherits that facing."),
    Z: zh ? `生产型斩击塔。范围和 K 一致；每次斩击命中时产生 ${EFFECT_SYMBOLS.chars}15。` : j("Production slasher. Same range as K; each slash hit generates {0}15.", [EFFECT_SYMBOLS.chars]),
    L: zh ? "牵引塔。抓取上下两行指定格子的所有敌怪平移到本行，每抓一个自损 400 真实伤害。" : j("Shifter. Pulls all enemies from target tiles in adjacent lanes into its lane, taking 400 true self-damage per target."),
    j: zh ? "汇聚塔。初始 0 技力，每秒回复 1，上限 10；满技力后点击消耗 10，持续 10 秒，期间不回技。将自身上、下各一行同列格内的敌我双方子弹移至自身所在行，每转移一颗自损 100 真实伤害。保留子弹阵营、伤害、多判次数、速度和锁定目标；敌方子弹仍会伤害我方塔。子弹每次转移后需间隔 0.1 秒才能再次转移，允许多个小 j 反复抢夺；同一帧多个小 j 拉同一颗子弹时全部不生效、不自损。不影响激光和迫击抛射体。" : j("Gatherer. Starts at 0 SP, recovers 1 SP/s up to 10. Click to spend 10 SP for 10s; recovery pauses while active. Moves allied and enemy bullets in the same-column cells immediately above and below into its lane, taking 100 true self-damage per bullet. Preserves allegiance, damage, hit count, velocity and locked targets; enemy bullets still damage allied towers. Each bullet has a 0.1s interval between transfers; gatherers can steal it repeatedly. Multiple gatherers pulling the same bullet in one frame cancel all those pulls without self-damage. Lasers and mortar projectiles are unaffected."),
    N: zh ? "防御推移塔。每秒把自己正在阻挡的所有敌怪沿推移方向移动 5 格：正常 N 向左，反向 N 向右。每推一个自损 400 真实伤害。敌方弹幕命中它时会沿同方向被推移，不造成弹幕本身的伤害，但会让 N 自损 400 真实伤害；锁定 N 的迫击弹会沿同方向改写落点并造成一次同等自损。" : j("Defender-shifter. Every second, pushes all enemies it is blocking 5 cells in its push direction: normal N pushes left, reversed N pushes right. It takes 400 true self-damage per pushed enemy. Enemy projectiles that would hit it are shifted in the same direction and deal no projectile damage, but N takes 400 true self-damage per shifted projectile; locked mortars targeting N have their landing point rewritten in the same direction and cost the same self-damage once."),
    q: zh ? "存储防御塔。每秒收起自身正在阻挡的所有敌怪，每收起一个自损 400 真实伤害。敌怪暂时离场，无法行动或被攻击；5 秒后在小 q 当前所在位置的后方 1 格重新出现，左右方向按小 q 当前朝向判定。小 q 消失后，仍会按时在其最后位置后方释放。存储中的敌怪不算击败，仍计入剩余敌人数；不存储弹幕。" : j("Storage defender. Every second, stores all enemies it is blocking and takes 400 true self-damage per enemy. Stored enemies leave play and cannot act or be attacked. After 5s, they reappear one cell behind q's current position and facing. If q disappears, release still happens on time behind its last position. Stored enemies still count as remaining enemies, not defeats. Does not store projectiles."),
    n: zh ? "排斥塔。机制类似 L，但会把本行指定格子的所有敌怪排斥到上/下相邻行；第一次方向按放置顺序决定，奇数先向上、偶数先向下，之后每次生效交替。每排斥一个目标自损 400 真实伤害。" : j("Repulsor. Similar to L, but shifts all enemies from target tiles in its own lane to the adjacent lane above or below. Odd placement order starts upward, even starts downward, then alternates after each pulse. Takes 400 true self-damage per shifted target."),
    T: zh ? "迟滞塔。每秒自损 700 真实伤害；以自身为中心 5x5 去角范围内的普通单位和弹幕移动速度降为六分之一，并显示深紫色时间范围框。Boss 不受减速影响。无论因任何原因消失，都会清除范围内所有弹幕和抛射体。" : j("Slow field tower. Takes 700 true self-damage every second; ordinary units and projectiles in its centered 5x5 no-corner area move at one sixth speed, shown with a deep-purple time range border. Bosses ignore the slow. Whenever it disappears for any reason, it clears all projectiles and mortars in that area."),
    U: zh ? "等级光环塔。为自身 3x3 范围内除自己外、基础费用 999 或以下的塔提供等同于自身真实等级的额外等级加成；多个 U 可加算。" : j("Level aura tower. Grants towers in its centered 3x3 area, excluding itself, bonus levels equal to U's real level. It only affects towers with base cost 999 or lower, and multiple U auras stack additively.")
  };
  return descriptions[id];
}

export function towerUpgradeText(id: CardId) {
  return localizeChinese(buildTowerUpgradeText(id));
}

function buildTowerUpgradeText(id: CardId) {
  if (id === "^") return isZh() ? "等级倍率为自身有效等级+1，初始2倍；自身等级与受益塔放大后的等级均遵循通用softcap。面板不随升级增长。" : j("Multiplier equals own softcapped level +1, starting at 2x. Both its level growth and recipients' amplified levels follow normal softcaps. Base stats do not grow.");
  if (id === "y") return isZh() ? "每个有效升级增加80%基础燃烧倍率：25%、45%、65%……，攻击力面板不变。升级清空储存技力，已释放火环继续使用释放时的强度。"
    : j("Each effective upgrade adds 80% of the base burn multiplier: 25%, 45%, 65%, etc. Panel ATK is unchanged. Upgrades clear stored SP; an existing ring retains its activation strength.");
  if (id === "?") return isZh() ? "沿用模仿对象的升级规则；可用模仿卡或原卡升级同种塔，自动升级同理。卡槽各自计算冷却。" : j("Follows the target's upgrade rules. Both the original and imitation cards can upgrade towers of that type, including auto-upgrades; each card keeps its own cooldown.");
  if (id === "!") return isZh() ? "只影响本卡冷却返还：生效后剩余冷却为 30 秒 / 自身有效等级。不会增加目标的攻速、伤害或连射。"
    : j("Only improves this card's cooldown refund: 30s / effective level after resolving. Does not increase the target's attack speed, damage or volley count.");
  if (id === "0") return isZh() ? "每级增加 128 颗存储上限：1 级 128，2 级 256，以此类推；按有效等级计算。升级保留库存和字符 0，支持自动升级。"
    : j("Each effective level adds 128 capacity: level 1 holds 128, level 2 holds 256. Upgrades retain stock and the 0 identity. Supports auto-upgrades.");
  if (id === "1") return isZh() ? "手动升级数字 +1，须存满对应数量才整批发射；不增加伤害，不参与自动升级。"
    : j("Manual number +1; must fill the required batch before firing it together. No extra damage or auto-upgrades.");
  if (id === "=") return isZh() ? "每级增加每秒 25 颗流速，支持自动升级。" : j("Each level adds 25 shots/s flow. Supports auto-upgrades.");
  if (id === "*" || id === "/") return isZh() ? "每有效等级增加 128 份缓存，升级保留库存；3:1 的伤害抵消比例、伤害类型和保护范围不变。" : j("Each effective level adds 128 capacity, retaining stock. The 3:1 absorption ratio, damage type and protection range stay unchanged.");
  if (id === "+") return isZh() ? "与 - 相同：每有效等级增加 128 份缓存，升级保留库存；治疗转化比例和处理速度不变。" : j("Like -: each effective level adds 128 capacity, retaining stock. Healing conversion and processing speed stay unchanged.");
  if (id === "-") return isZh() ? "与 0 相同：每有效等级增加 128 颗缓存，升级保留库存。" : j("Like 0: each effective level adds 128 capacity, retaining stock on upgrade.");
  if (id === "@") {
    return isZh() ? "复制对象的升级规则按 @ 自身有效等级计算，不继承对方等级；升级仍使用 @ 卡牌和费用。" : j("Uses the copied tower's upgrade rules at @'s own effective level, not the target's level. Upgrades still use the @ card and price.");
  }
  if (id === "#") {
    return isZh() ? "每个额外有效等级增加每秒 0.5 技力恢复速度，升级重置技力。" : j("Each additional effective level adds 0.5 SP/s recovery. Upgrading resets SP.");
  }
  const zh = isZh();
  if (id === "u") {
    return zh ? "每级仅增加小 u 自身 80% 基础生命（2400），不放大其他成员的生命贡献；网络生命上限最后再除以小 u 的数量。" : j("Each upgrade adds 80% of u's own base HP (2400), not other members' contributions. Network max HP is then divided by the number of u towers.");
  }
  if (id === "~") {
    return zh ? "1 级提取总价的 50%，之后每级增加 25 个百分点：75%、100%、125%……；冷却保持 120 秒。" : j("Extracts 50% at level 1, then +25 percentage points per level: 75%, 100%, 125%, etc. Cooldown stays at 120s.");
  }
  if (id === "U") {
    return zh ? "每级提高自身等级，因此光环提供的额外等级也会提高。" : j("Each level raises U's own level, increasing the bonus levels its aura grants.");
  }
  if (id === "b") {
    return zh ? "每级提高自身等级；生效后会返还冷却，最终剩余冷却为基础冷却 / 有效等级。" : j("Each level raises b's level; after it resolves, it refunds cooldown so the remaining cooldown is base cooldown / effective level.");
  }
  if (id === "t") {
    return zh ? "每个有效等级提供 12 秒真实伤害持续时间；生效后冷却返还方式与 b 相同。" : j("Each effective level grants 12 seconds of true-damage duration; after it resolves, cooldown refund works like b.");
  }
  if (id === "x") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板；对非飞行目标伤害降低 35%。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK; damage is reduced by 35% against non-Flying targets.");
  }
  if (id === "m") {
    return zh ? "每级提高小 m 自身等级；2 级小 m 会持续为周围镜像状态塔所属的整个镜像网络提供 +1 有效等级，3 级提供 +2，以此类推。" : j("Each level raises m's own level; a level 2 m continuously grants +1 effective level to the full mirror networks adjacent to it, level 3 grants +2, and so on.");
  }
  if (id === "g") {
    return zh ? "不屈比例为 15% × 小 g 当前有效等级。治疗连发随升级增加，与小 e 相同，适用连发软上限及最多五发、多次判定规则。" : j("Unyielding is 15% per current effective g level. Healing volleys upgrade like e, including the level softcap and five-shot multi-hit rule.");
  }
  if (id === "A" || id === "a" || id === "C" || id === "E" || id === "e" || id === "M" || id === "W" || id === "I" || id === "J" || id === "H" || id === "P" || id === "p" || id === "K" || id === "Z") {
    return zh ? "增加攻击/治疗判定次数；最多 5 连射，超出部分依次分配到前面的各发，每次独立计算抗性。6 次为 2/1/1/1/1，11 次为 3/2/2/2/2。整段连射仍占攻击/治疗间隔的五分之一。" : j("Adds attack/heal judgments, with at most 5 shots. Extra judgments are distributed from the first shot, each resolving defenses independently: 6 = 2/1/1/1/1, 11 = 3/2/2/2/2. Volley duration remains one fifth of the attack/heal interval.");
  }
  if (id === "X" || id === "Y") {
    return zh ? "每级单次生产量增加基础值的 80%。" : j("Each level adds 80% of base production per trigger.");
  }
  if (id === "c") {
    return zh ? "技能倍率按当前激活的 c 的等级和计算。" : j("Skill multiplier uses the sum of active c tower levels.");
  }
  if (id === "S") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板，并重置技力。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK, and resets SP.");
  }
  if (id === "s") {
    return zh ? "每级提高自身等级；生成的小 a 等级等于小 s 当前有效等级。" : j("Each level raises s's own level; created a towers use s's current effective level.");
  }
  if (id === "F") {
    return zh ? "每级冲击波数量增加基础值的 80%。" : j("Each level adds 80% of base shockwave count.");
  }
  if (id === "f") {
    return zh ? "每级凝滞持续时间增加基础值的 80%。" : j("Each level adds 80% of base Stasis duration.");
  }
  if (id === "i") {
    return zh ? "每级冻结持续时间增加基础值的 80%。" : j("Each level adds 80% of base Freeze duration.");
  }
  if (id === "r") {
    return zh ? "每个有效等级提供 5 秒反转持续时间。" : j("Each effective level grants 5 seconds of Reversal.");
  }
  if (id === "l") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK.");
  }
  if (id === "Q" || id === "v") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK.");
  }
  if (id === "d" || id === "k" || id === "V") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK.");
  }
  if (id === "z") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板；每次命中扣除的技力固定为 1。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK; SP drain stays at 1 per hit.");
  }
  if (id === "G") {
    return zh ? "每级伤害倍率增加初始倍率的 80%，不增加攻击力面板，并重置准备倒计时。" : j("Each level adds 80% of the initial damage multiplier without raising panel ATK, and resets arming.");
  }
  if (id === "w") {
    return zh ? "每级最大生命增加基础值的 80%，当前生命同步补充，并重置巡空技力。" : j("Each level adds 80% of base max HP, heals by the same amount, and resets Air Patrol SP.");
  }
  if (id === "o") {
    return zh ? "每级最大生命增加基础值的 80%（2400），当前生命同步补充，并重置导向技力；技能持续时间不变。" : j("Each level adds 80% of base max HP (2400), heals by the same amount, and resets Orientation SP; skill duration is unchanged.");
  }
  if (id === "j") {
    return zh ? "每级最大生命增加基础值的 80%（2400），当前生命同步补充，并重置汇聚技力；持续时间和单颗子弹自损不变。" : j("Each level adds 80% of base max HP (2400), heals by the same amount, and resets Gathering SP; duration and self-damage per bullet are unchanged.");
  }
  return zh ? "每级最大生命增加基础值的 80%，当前生命同步补充。" : j("Each level adds 80% of base max HP and heals by the same amount.");
}

function categoryName(category: UnitCategory) {
  const zh = isZh();
  const names: Record<UnitCategory, string> = {
    production: zh ? "生产" : j("Production"),
    attack: zh ? "攻击" : j("Attack"),
    defense: zh ? "防御" : j("Defense"),
    function: zh ? "功能" : j("Function"),
    healing: zh ? "治疗" : j("Healing"),
    special: zh ? "特殊" : j("Special")
  };
  return names[category];
}

function statLine(entries: Array<[string, string | number]>) {
  return entries.map(([label, value]) => `${label} ${value}`).join("  ");
}

function damageText(amount: number, type: DamageType) {
  return `${amount}${DAMAGE_SYMBOLS[type]}`;
}

function speedText(kind: EnemyKind) {
  const speed = ENEMY_SPEED * (getEnemyDefinition(kind).speedMultiplier ?? 1);
  return Number.isInteger(speed) ? `${speed}` : speed.toFixed(1);
}

function seconds(ms: number) {
  return `${ms / 1000}s`;
}

export function mechanicEncyclopediaEntries(): EncyclopediaEntry[] {
  return buildMechanicEncyclopediaEntries().map(localizeEncyclopediaEntry);
}

function buildMechanicEncyclopediaEntries(): EncyclopediaEntry[] {
  const zh = isZh();
  const powerPercent = Math.round(((statusEffectDefinitions.power.attack ?? 1) - 1) * 100);
  const entries: Array<{
    id: EncyclopediaMechanicId;
    icon: string;
    titleZh: string;
    titleEn: string;
    linesZh: string[];
    linesEn: string[];
    descriptionZh: string;
    descriptionEn: string;
  }> = [
    {
      id: "haste", icon: ">>", titleZh: "加速", titleEn: j("Haste"),
      linesZh: ["效果：按来源倍率提高移动速度，不提高攻速", "同类光环取最高；光环与限时加速相乘"],
      linesEn: [j("Effect: multiplies movement speed, not attack speed"), j("Strongest movement aura; aura and timed haste multiply")],
      descriptionZh: "统一的移速增益 effect。心形和冲锋六边形为本行后方敌怪提供 1.5 倍速度，同类光环不叠加，离开范围或来源失效后移除。正四面体冲锋赋予 7 秒限时加速：I 为 2 倍、II 为 2.5 倍，此后每级 +0.5 倍；技能期间新出现的敌怪也获得剩余时长。正四面体濒死时自身获得 60 秒 3 倍速度。重复限时加速取较高倍率与较晚结束时间；它与移动光环、飞行附带加速、凝滞及减速力场分别相乘。冻结仍令速度为零。",
      descriptionEn: j("A movement-speed effect. Heart and Charging Hexagon grant 1.5x speed to enemies behind them in the same lane; these auras do not stack and end on leaving range or losing the source. Tetrahedron Charge grants 7s timed haste: 2x at rank I, 2.5x at II, then +0.5x per rank. New enemies during Charge receive its remaining duration. A critical Tetrahedron gains 3x speed for 60s. Repeated timed haste keeps the strongest multiplier and latest expiry. Timed haste, movement auras, flight speed, Stasis and slow fields multiply separately; Freeze still sets speed to zero.")
    },
    {
      id: "power", icon: "!", titleZh: "力量", titleEn: j("Power"),
      linesZh: [`默认效果：攻击力 +${powerPercent}%；幅度由来源决定`, "不叠加，取当前最强效果；持续时间由来源决定"],
      linesEn: [j("Default: +{0}% attack; strength depends on source", [powerPercent]), j("Strongest active effect only; duration depends on source")],
      descriptionZh: "力量按来源指定的倍率提高攻击力，不改变攻速、移速或防御，头顶显示红色 !。正四面体赋予的力量永久持续；$ 的煽动赋予 +30% 力量，持续 15 秒。不同幅度分别计时，强效果到期后恢复仍存在的弱效果。",
      descriptionEn: j("Power increases attack by a source-defined multiplier, without changing attack speed, movement or defenses. A red ! marks it. Tetrahedron grants permanent Power; Dollar's Incitement grants +30% for 15s. Different strengths expire independently; the strongest active value applies.")
    },
    {
      id: "armorBoost", icon: "⬡", titleZh: "护甲增益", titleEn: j("Armor Buff"),
      linesZh: ["效果：加算护甲，减少物理伤害", "六边形：I +50，II +80，此后每级 +30"],
      linesEn: [j("Effect: additive armor against physical damage"), j("Hexagon: I +50, II +80, then +30 per rank")],
      descriptionZh: "六边形为半径 1.4 格内的敌怪（包括自己）提供护甲，接触范围的 Boss 也可受益。多个光环加算，脱离范围后失效；敌怪头顶显示六边形标识。碎甲在加算护甲之后按比例降低护甲。",
      descriptionEn: j("Hexagons grant armor within 1.4 cells, including themselves and Bosses touching the area. Multiple auras add together and end outside their range. Enemies show a hexagon marker. Sunder multiplies armor after additive bonuses.")
    },
    {
      id: "magicResistanceBoost", icon: "⬡M", titleZh: "法抗增益", titleEn: j("MR Buff"),
      linesZh: ["效果：加算法术抗性", "术战壁垒：I +40，II +50，此后每级 +10"],
      linesEn: [j("Effect: additive magic resistance"), j("Spell Bulwark: I +40, II +50, then +10 per rank")],
      descriptionZh: "六边形术战壁垒为本行敌怪（包括自身）提供加算法抗；多个来源可叠加，来源消失或不再同行时失效。标识与护甲增益同为六边形，但呈法术浅蓝色。护甲与法抗分别应对物理和法术伤害，真实伤害无视这两种防御。",
      descriptionEn: j("Hex Spell Bulwarks add MR to same-lane enemies, including themselves. Sources stack; leaving the lane or losing a source removes its contribution. The hexagon marker is light magic blue. Armor and MR resist physical and magic damage respectively; true damage ignores both.")
    },
    {
      id: "slowField", icon: "T", titleZh: "减速力场", titleEn: j("Slow Field"),
      linesZh: ["效果：范围内移动与弹幕速度变为 1/6", "叠加：多个力场不重复相乘；不同于凝滞"],
      linesEn: [j("Effect: movement and projectile speed become 1/6"), j("Multiple fields do not stack; distinct from Stasis")],
      descriptionZh: "大 T 的缺角 5×5 范围形成减速力场，影响范围内普通敌怪及双方弹幕、抛射体的运动，不改变攻击速度，也不影响 Boss。离开范围即恢复；可与凝滞、加速等移速效果相乘。大 T 无论因何原因消失，都会清除范围内所有弹幕与抛射体。",
      descriptionEn: j("T creates a cornerless 5x5 slow field affecting ordinary enemy movement and both sides' projectiles and mortars, but not attack speed or Bosses. Movement returns to normal outside the field; it multiplies with Stasis and Haste. Removing T for any reason clears all projectiles in its area.")
    },
    {
      id: "healthLink", icon: "HP=", titleZh: "生命共享", titleEn: j("Shared Health"),
      linesZh: ["效果：网络成员共用当前生命池", "显示：成员血条使用相同生命比例"],
      linesEn: [j("Effect: network members share a health pool"), j("Display: every member shows the same HP ratio")],
      descriptionZh: "小 u 将自身及相邻四格的塔连成网络，共享伤害与治疗；上限为成员生命上限之和除以网络内小 u 的数量。成员变更保持比例，合并网络按原上限加权。敌方等号只在出场时按等级连接最近的合格敌怪，上限为成员生命之和，不会持续换人。共享生命不等于镜像：两者的连接、升级与移除规则不同。",
      descriptionEn: j("u links itself and cardinally adjacent towers, sharing damage and healing. Capacity is the members' total max HP divided by the number of u towers. Membership changes preserve ratio; merging pools uses capacity-weighted ratios. Enemy Equals links eligible nearby enemies only on spawn, up to its rank; capacity is their total HP. Shared health is not mirroring and has different connection, upgrade and removal rules.")
    },
    {
      id: "transport", icon: "()", titleZh: "装载与保护", titleEn: j("Transport & Protection"),
      linesZh: ["敌方括号：先击破载具，才能攻击乘客", "我方括号：优先承受内部塔的伤害"],
      linesEn: [j("Enemy parentheses: destroy the carrier to reach passengers"), j("Friendly parentheses: intercept damage to the occupant")],
      descriptionZh: "敌方括号最多容纳等级 +1 个合格小怪，速度取自身与乘客最高值，并获得乘客总生命与单次攻击伤害的 35% 加成；乘客可使用技能，阻挡时仅载具近战。载具摧毁后在显示位置释放乘客，括号本身不能被装载。我方括号与塔共用一格，按自身防御优先承伤，击破该层的单次判定不向内部溢出；内外分别升级、治疗和移位。潜地箭头与小 q 有各自的装载／释放规则。",
      descriptionEn: j("Enemy parentheses carry rank +1 eligible minions, use the highest movement speed and gain 35% of passenger HP and per-hit attack damage. Passengers may cast skills; only the carrier melees when blocked. Destroying it releases passengers at their displayed positions; parentheses cannot themselves be loaded. Friendly parentheses share a cell and take damage first using their own defenses, without breaking-hit overflow. Shell and occupant upgrade, heal and move separately. Burrow Arrow and q have their own storage and release rules.")
    },
    {
      id: "pipeline", icon: "=", titleZh: "管道", titleEn: j("Pipeline"),
      linesZh: ["连接件：双向、单向或断开", "保留攻击属性、伤害与多次判定信息"],
      linesEn: [j("Connectors: bidirectional, one-way or disconnected"), j("Preserves attack type, damage and individual hit counts")],
      descriptionZh: "连接件位于网格边，流速随等级提升；空格和无关塔作为透明通路，将输入分配给可达接收节点。0 自动存储转发，1 集齐对应数字量后一起发射；- 消耗五倍我方伤害抵消敌方弹幕，+ 按 5:1 转成范围治疗。可运输弹幕以及支持的攻击、生产、治疗、技能和一次性效果，来源照常付出冷却、技力及自伤，一次性塔照常消失，不凭空复制行动。",
      descriptionEn: j("Edge connectors have level-scaled throughput. Empty cells and unrelated towers are transparent routes distributing inputs among reachable receivers. 0 buffers and forwards; 1 fires after collecting its batch. - spends five friendly damage per enemy damage intercepted; + converts damage into area healing at 5:1. Supported attacks, production, healing, skills and one-shot effects can travel through the network. Sources still pay cooldown, SP and self-damage; consumed towers disappear. No actions are duplicated.")
    },
    {
      id: "topology", icon: "&", titleZh: "拓扑交换", titleEn: j("Topology Swap"),
      linesZh: ["效果：交换两个格子的塔间逻辑位置", "不改变：显示位置、阻挡、对敌索敌与弹幕"],
      linesEn: [j("Effect: swaps two cells for tower-to-tower logic"), j("Unchanged: visuals, blocking, enemy targeting and projectiles")],
      descriptionZh: "& 改变塔间邻接、范围、连接和生成位置的计算。显示位置与对敌交互仍按实际格子。多个交换按建立顺序应用；移除一个 & 时恢复其交换并重新计算其余交换。相关范围显示会在交换位置挖洞，并在另一端显示对应方框。",
      descriptionEn: j("& changes adjacency, ranges, connections and generation positions between friendly towers. Rendering and enemy interactions use physical cells. Swaps apply in establishment order; removing an & recalculates the remaining swaps. Range indicators cut out exchanged cells and mark their counterparts.")
    },
    {
      id: "continuousFire", icon: "!", titleZh: "持续攻击", titleEn: j("Continuous Fire"),
      linesZh: ["效果：永久允许无目标的常规攻击", "无目标技能自动释放；需选位置或方向的技能仍手动，不绕过攻击锁定条件"],
      linesEn: [j("Effect: permanently enables free-aim regular attacks"), j("Auto-casts untargeted skills; position/direction selection stays manual, attack locks still apply")],
      descriptionZh: "! 附着后允许塔按原攻速和连射规则不断尝试可自由瞄准的常规攻击，即使射程内没有敌怪。不会让追踪弹、预判迫击炮、斩击等必须有目标的攻击凭空发动。重复附着不叠加，升级与移动保留。",
      descriptionEn: j("! allows regular free-aim attacks at the tower's existing cadence and volley count even without nearby enemies. Homing shots, predictive mortars and slashes still require targets. The attachment does not stack and survives upgrades and movement.")
    },
    {
      id: "flying",
      icon: "↟",
      titleZh: "飞行",
      titleEn: j("Flying"),
      linesZh: ["常规阻挡：无视地面阻挡", "显示：单位位置略微上浮，通常带有光环"],
      linesEn: [j("Blocking: ignores ground blockers"), j("Visual: renders slightly higher, usually with a halo")],
      descriptionZh:
        "飞行单位不会被普通地面阻挡拦下。部分塔或敌怪可以进入飞行状态；拥有特殊说明的防空阻挡可以拦住普通飞行，但不能拦住高空飞行。",
      descriptionEn:
        j("Flying units ignore normal ground blocking. Some towers or enemies can enter Flying; anti-air blocking called out by card text can stop regular Flying, but not High Flight.")
    },
    {
      id: "highFlying",
      icon: "↟+",
      titleZh: "高空飞行",
      titleEn: j("High Flight"),
      linesZh: ["常规阻挡：不会被阻挡", "常规攻击：落地前无法被直接攻击"],
      linesEn: [j("Blocking: cannot be blocked"), j("Targeting: cannot be directly attacked before landing")],
      descriptionZh:
        "高空飞行是更高层级的飞行状态。处于高空飞行的敌怪不会被阻挡，也不会被普通索敌、直击或塔范围伤害命中，直到状态结束或落地。",
      descriptionEn:
        j("High Flight is a higher flight state. Enemies in High Flight are not blocked and cannot be hit by normal targeting, direct hits, or tower AOE until the state ends or they land.")
    },
    {
      id: "stasis",
      icon: "◫",
      titleZh: "凝滞",
      titleEn: j("Stasis"),
      linesZh: ["效果：移动速度降低 30%（变为 70%）", "限制：Boss 通常不受影响"],
      linesEn: [j("Effect: movement speed reduced by 30% (to 70%)"), j("Limit: bosses usually ignore it")],
      descriptionZh:
        "凝滞是一种控制效果，会让普通敌怪移动变慢。它不阻止攻击和技能，和冻结不同；持续时间结束后敌怪恢复原速。",
      descriptionEn:
        j("Stasis is a control effect that slows ordinary enemies. It does not stop attacks or skills, unlike Freeze; enemies recover their speed when it expires.")
    },
    {
      id: "freeze",
      icon: "▣",
      titleZh: "冻结",
      titleEn: j("Freeze"),
      linesZh: ["效果：无法移动、攻击或触发技能", "提前解除：累计物理伤害达到最大生命一半"],
      linesEn: [j("Effect: cannot move, attack, or trigger skills"), j("Break: accumulated physical damage reaches half max HP")],
      descriptionZh:
        "冻结会完全暂停敌怪行动。冻结期间受到的实际物理伤害会累计；累计值达到最大生命值的一半时，冻结会立刻提前解除。",
      descriptionEn:
        j("Freeze fully pauses enemy action. Physical damage actually taken while frozen is accumulated; once it reaches half max HP, Freeze breaks immediately.")
    },
    {
      id: "reversal",
      icon: "↔",
      titleZh: "反转",
      titleEn: j("Reversal"),
      linesZh: ["效果：临时反转左右朝向", "适用：塔和敌怪", "重复施加：延长时间，不叠加翻转"],
      linesEn: [j("Effect: temporarily reverse horizontal facing"), j("Applies to: towers and enemies"), j("Reapply: extend duration without stacking flips")],
      descriptionZh: "反转不改写原有朝向。持有期间，移动、攻击及方向相关机制使用反转后的左右朝向；上下方向不变，状态结束后恢复。小 r 仅对命中的敌怪施加此状态。",
      descriptionEn: j("Reversal preserves base facing. Movement, attacks, and directional mechanics use the opposite horizontal facing while active; vertical directions are unchanged. Expiry restores base facing. The r tower applies this status only to enemies it hits.")
    },
    {
      id: "sunder",
      icon: "▣-",
      titleZh: "碎甲",
      titleEn: j("Sunder"),
      linesZh: ["效果：最终护甲降低 50%", "刷新：重复命中刷新持续时间"],
      linesEn: [j("Effect: final armor is reduced by 50%"), j("Refresh: repeated hits reset duration")],
      descriptionZh:
        "碎甲会降低敌怪最终护甲，让后续物理伤害更容易打穿。被碎甲的敌怪头顶会显示白色 ▣ 标识。",
      descriptionEn:
        j("Sunder reduces an enemy's final armor, making later physical damage punch through more easily. Sundered enemies show a white ▣ marker overhead.")
    },
    {
      id: "burning",
      icon: "FIRE",
      titleZh: "燃烧",
      titleEn: j("Burning"),
      linesZh: ["负面效果：每秒造成等同于强度的法术伤害", "首次伤害：施加瞬间", "叠加：每层强度、持续时间独立"],
      linesEn: [j("Debuff: magic damage equal to strength every second"), j("First tick: immediately on application"), j("Stacking: independent strength and duration per application")],
      descriptionZh: "敌怪、Boss 和塔均可持有多层燃烧。每层独立计时，3 秒燃烧在施加时、第 1 秒、第 2 秒各造成一次伤害，第 3 秒结束，不额外跳伤害。燃烧没有伤害来源，不触发来源塔的伤害附加效果；仍按法抗、减伤与无敌规则结算。已附着的燃烧不因高空飞行而停止。单位死亡时，每层剩余燃烧的强度均分给半径 1.2 格内的其他存活单位，不分敌我，保留各层剩余时长，并立即造成首次伤害。传火有边界明亮的圆形扩散特效；平时无论层数和强度，只显示少量燃烧粒子。",
      descriptionEn: j("Enemies, bosses and towers can hold independent burns. A 3s burn ticks immediately, at 1s and at 2s. It has no damage source, cannot trigger source-tower effects, and respects magic resistance, reduction and invincibility. Existing burns continue during High Flight. On death, each remaining burn divides its strength equally among all other living units within 1.2 cells, regardless of team, keeping its remaining duration and ticking immediately. Spread displays a bright circular boundary; persistent particles stay sparse regardless of stack count.")
    },
    {
      id: "unyielding",
      icon: "-HP",
      titleZh: "不屈",
      titleEn: j("Unyielding"),
      linesZh: ["效果：允许生命降为负值", "叠加：同类光环只取最高比例"],
      linesEn: [j("Effect: permits negative HP"), j("Stacking: strongest aura only")],
      descriptionZh: "不屈允许塔在负血量下继续行动和接受治疗；生命降到负血量下限时死亡。小 g 每有效等级提供受益塔基础生命 15% 的额度，不叠加，不受受益塔升级加血影响。血条总长度不变，左侧浅红段与右侧正常生命按额度分配长度。失去光环后若已达到新的死亡线，会立刻死亡。小 u 网络将各成员按基础生命计算的不屈额度相加后除以小 u 数量，所有成员共用这个下限。",
      descriptionEn: j("Towers can act and receive healing below zero HP, dying at the negative limit. g grants 15% of the target's base HP per effective level; target HP upgrades do not increase this allowance. The health bar keeps its total length: a pale red reserve on the left and normal HP on the right share the width in proportion to capacity. Losing the aura kills towers already at the new limit. A u network sums members' base-HP allowances and divides by its u count, sharing the resulting limit.")
    },
    {
      id: "zeal",
      icon: "✦",
      titleZh: "热忱",
      titleEn: j("Zeal"),
      linesZh: ["效果：攻击速度 +35%", "叠加：多个来源不叠加"],
      linesEn: [j("Effect: +35% attack speed"), j("Stacking: multiple sources do not stack")],
      descriptionZh:
        "热忱是给塔的攻速增益。它能加快使用攻速逻辑的攻击、治疗或生产，但多个小 e 的热忱不会叠加。",
      descriptionEn:
        j("Zeal is an attack-speed buff for towers. It speeds up attacks, healing, or production that uses attack-speed logic, but multiple e auras do not stack.")
    },
    {
      id: "trueDamage",
      icon: "◇",
      titleZh: "真实伤害",
      titleEn: j("True Damage"),
      linesZh: ["效果：无视护甲和法抗", "用途：处理高防御目标"],
      linesEn: [j("Effect: ignores armor and magic resistance"), j("Use: answers heavily defended targets")],
      descriptionZh:
        "真实伤害不被护甲或法术抗性削减。部分效果可以让塔在一段时间内把所有伤害转为真实伤害。",
      descriptionEn:
        j("True damage is not reduced by armor or magic resistance. Some effects can temporarily convert all damage dealt by a tower into true damage.")
    },
    {
      id: "mirror",
      icon: "M",
      titleZh: "镜像",
      titleEn: j("Mirror"),
      linesZh: ["网络：镜像关系可连成一整个网络", "风险：网络内任一塔消失会连带全网"],
      linesEn: [j("Network: mirror links can merge into one network"), j("Risk: if one tower disappears, the network follows")],
      descriptionZh:
        "镜像塔会记录互为镜像的关系。多个镜像关系可以连成网络；网络中的塔会一起升级，也会在任一成员消失时以同一事件一起消失。",
      descriptionEn:
        j("Mirror towers remember which towers mirror each other. Links can form networks; network members upgrade together and disappear together through the same event.")
    },
    {
      id: "sp",
      icon: "SP",
      titleZh: "技力",
      titleEn: j("SP"),
      linesZh: ["用途：驱动主动或自动技能", "常见规则：技能期间往往暂停恢复"],
      linesEn: [j("Use: powers active or automatic skills"), j("Common rule: recovery often pauses during active effects")],
      descriptionZh:
        "技力是技能资源。不同单位拥有不同的初始技力、上限和恢复速度；满技力后，部分单位会显示边框提示并等待点击触发。",
      descriptionEn:
        j("SP is the skill resource. Units have different starting SP, caps, and recovery rates; when full, some show a border cue and wait for click activation.")
    },
    {
      id: "invincible",
      icon: "盾",
      titleZh: "无敌",
      titleEn: j("Invincible"),
      linesZh: ["效果：不受到伤害", "常见用法：Boss 阶段或破盾机制"],
      linesEn: [j("Effect: takes no damage"), j("Common use: boss phases or shield-break mechanics")],
      descriptionZh:
        "无敌会阻止目标受到伤害。正八面体等 Boss 会围绕无敌与破盾设计特殊战斗节奏。",
      descriptionEn:
        j("Invincible prevents damage. Bosses such as the Octahedron use invulnerability and shield-breaking to define their fight rhythm.")
    }
  ];

  return entries.map((entry) => ({
    id: `mechanic:${entry.id}`,
    mechanicId: entry.id,
    mechanicIcon: entry.icon,
    title: zh ? entry.titleZh : entry.titleEn,
    lines: zh ? entry.linesZh : entry.linesEn,
    description: zh ? entry.descriptionZh : entry.descriptionEn
  }));
}

const japaneseMechanicTerms: Record<EncyclopediaMechanicId, string[]> = {
  haste: ["加速", "移動速度"], power: ["力量"], armorBoost: ["装甲オーラ"],
  magicResistanceBoost: ["術耐性オーラ"], slowField: ["減速場"], healthLink: ["HP共有", "共有HP"],
  transport: ["搭載", "乗員"], pipeline: ["パイプ"], topology: ["接続位置交換"], continuousFire: ["持続攻撃"],
  flying: ["飛行"], highFlying: ["高空飛行"], stasis: ["停滞"], freeze: ["凍結"], reversal: ["反転"],
  sunder: ["破甲"], burning: ["燃焼"], zeal: ["熱意"], unyielding: ["不屈"], trueDamage: ["確定ダメージ", "確定自傷"],
  mirror: ["鏡像"], sp: ["sp"], invincible: ["無敵"]
};

export function mechanicLinksForEntry(entry: EncyclopediaEntry): EncyclopediaMechanicId[] {
  if (entry.mechanicId) {
    return [];
  }

  const text = [entry.title, ...entry.lines, entry.description].join("\n").toLowerCase();
  const links: EncyclopediaMechanicId[] = [];
  const addIfMatched = (id: EncyclopediaMechanicId, terms: string[]) => {
    const localizedTerms = getLanguage() === "ja" ? [...terms, ...japaneseMechanicTerms[id]] : terms;
    if (localizedTerms.some((term) => text.includes(term.toLowerCase()) || text.includes(localizeChinese(term).toLowerCase()))) {
      links.push(id);
    }
  };

  addIfMatched("highFlying", ["高空飞行", "high flight"]);
  addIfMatched("flying", ["飞行", "flying"]);
  addIfMatched("stasis", ["凝滞", "stasis"]);
  addIfMatched("freeze", ["冻结", "freeze", "frozen"]);
  addIfMatched("reversal", ["反转", "reversal"]);
  addIfMatched("sunder", ["碎甲", "sunder"]);
  addIfMatched("burning", ["燃烧", "burning"]);
  addIfMatched("zeal", ["热忱", "zeal"]);
  addIfMatched("unyielding", ["不屈", "unyielding"]);
  addIfMatched("trueDamage", ["真实伤害", "true damage", DAMAGE_SYMBOLS.true]);
  addIfMatched("mirror", ["镜像", "mirror"]);
  addIfMatched("sp", ["技力", " sp", "sp/"]);
  addIfMatched("invincible", ["无敌", "invincible", "invulnerability"]);
  addIfMatched("haste", ["加速", "haste", "movement speed"]);
  addIfMatched("power", ["力量", "permanent power", "empower"]);
  addIfMatched("armorBoost", ["护甲光环", "armor aura"]);
  addIfMatched("magicResistanceBoost", ["法抗光环", "mr aura", "magic-resistance aura"]);
  addIfMatched("slowField", ["减速力场", "slow field", "slow aura"]);
  addIfMatched("healthLink", ["共享生命", "共享血量", "shared health", "shared hp"]);
  addIfMatched("transport", ["乘客", "装载", "passenger", "carrier"]);
  addIfMatched("pipeline", ["管道", "pipeline"]);
  addIfMatched("topology", ["拓扑", "topology"]);
  addIfMatched("continuousFire", ["持续攻击", "continuous-fire"]);
  const family = entry.enemyKind && enemyFamily(entry.enemyKind);
  if (family === "heart" || family === "chargingHexagon") links.push("haste");
  if (family === "hexagon") links.push("armorBoost");
  if (family === "hexSpellBulwark") links.push("magicResistanceBoost");
  if (family === "equals" || entry.card?.id === "u") links.push("healthLink");
  if (entry.card?.id === "T") links.push("slowField");
  if (entry.icon === "tetrahedron" || entry.icon === "icosahedron") links.push("haste", "power");
  return [...new Set(links)];
}

function isZh() {
  return getLanguage().startsWith("zh");
}
