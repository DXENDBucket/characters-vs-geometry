import {
  CUBE_BOSS_CONTACT_DAMAGE,
  CUBE_BOSS_CONTACT_INTERVAL,
  CUBE_BOSS_STATS,
  ENEMY_SPEED
} from "./config";
import { attackIntervalMs } from "./game/attackSpeed";
import { isTowerOverlayType } from "./game/towerOccupancy";
import { DAMAGE_SYMBOLS, EFFECT_SYMBOLS, t, tDynamic } from "./i18n";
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
  return buildEnemyEncyclopediaEntries();
}

function buildEnemyEncyclopediaEntries(): EncyclopediaEntry[] {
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
      description: t("boss.del.description")
    },
    {
      title: t("enemyFamily.chevronLeader.title"),
      enemyKind: "chevronLeader",
      chapterGroupId: "ascii",
      lines: [statLine([[t("label.hp"), chevron.hp], [t("label.armor"), chevron.armor],
        [t("label.mr"), chevron.magicResistance], [t("label.atk"), damageText(chevron.attackPower, chevron.damageType)]])],
      description: t("enemyFamily.chevronLeader.description")
    },
    {
      title: t("enemyFamily.dollar.title"),
      enemyKind: "dollar",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), dollar.hp], [t("label.armor"), dollar.armor],
        [t("label.mr"), dollar.magicResistance], [t("label.atk"), damageText(dollar.attackPower, dollar.damageType)]]),
        t("enemyFamily.plus.note.2")],
      description: t("enemyFamily.dollar.description")
    },
    {
      title: t("enemyFamily.plus.title"),
      enemyKind: "plus",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), plus.hp], [t("label.armor"), plus.armor],
        [t("label.mr"), plus.magicResistance], [t("label.atk"), damageText(plus.attackPower, plus.damageType)]]),
        t("enemyFamily.plus.note.2")],
      description: t("enemyFamily.plus.description")
    },
    {
      title: t("enemyFamily.minus.title"),
      enemyKind: "minus",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), minus.hp], [t("label.armor"), minus.armor],
        [t("label.mr"), minus.magicResistance], [t("label.atk"), damageText(minus.attackPower, minus.damageType)]]),
        t("enemyFamily.minus.note.2")],
      description: t("enemyFamily.minus.description")
    },
    {
      title: t("enemyFamily.parentheses.title"),
      enemyKind: "parentheses",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), parentheses.hp], [t("label.armor"), parentheses.armor],
        [t("label.mr"), parentheses.magicResistance], [t("label.atk"), damageText(parentheses.attackPower, parentheses.damageType)]]),
        t("enemyFamily.parentheses.note.2")],
      description: t("enemyFamily.parentheses.description")
    },
    {
      title: t("enemyFamily.equals.title"),
      enemyKind: "equals",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), equals.hp], [t("label.armor"), equals.armor],
        [t("label.mr"), equals.magicResistance], [t("label.atk"), damageText(equals.attackPower, equals.damageType)]]),
        t("enemyFamily.equals.note.2")],
      description: t("enemyFamily.equals.description")
    },
    {
      title: t("enemyFamily.tilde.title"),
      enemyKind: "tilde",
      chapterGroupId: "ascii",
      lines: [statLine([
        [t("label.hp"), triangle.hp], [t("label.armor"), triangle.armor],
        [t("label.mr"), triangle.magicResistance], [t("label.atk"), damageText(triangle.attackPower, triangle.damageType)]]),
        t("enemyFamily.tilde.note.2")],
      description: t("enemyFamily.tilde.description")
    },
    {
      title: t("enemyFamily.circle.title"),
      enemyKind: "circle",
      lines: [
        statLine([
          [t("label.hp"), circle.hp],
          [t("label.armor"), circle.armor],
          [t("label.mr"), circle.magicResistance],
          [t("label.atk"), damageText(circle.attackPower, circle.damageType)],
          [t("label.speed"), speedText("circle")]
        ]),
        t("enemyFamily.circle.note.2")
      ],
      description: t("enemyFamily.circle.description")
    },
    {
      title: t("enemyFamily.triangle.title"),
      enemyKind: "triangle",
      lines: [
        statLine([
          [t("label.hp"), triangle.hp],
          [t("label.armor"), triangle.armor],
          [t("label.mr"), triangle.magicResistance],
          [t("label.atk"), damageText(triangle.attackPower, triangle.damageType)]
        ]),
        t("enemyFamily.triangle.note.2")
      ],
      description: t("enemyFamily.triangle.description")
    },
    {
      title: t("enemyFamily.triangleRam.title"),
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
        t("enemyFamily.triangleRam.note.2")
      ],
      description: t("enemyFamily.triangleRam.description")
    },
    {
      title: t("enemyFamily.angelPentagonRam.title"),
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
        t("enemyFamily.angelPentagonRam.note.2")
      ],
      description: t("enemyFamily.angelPentagonRam.description")
    },
    {
      title: t("enemyFamily.invertedTriangle.title"),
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
        t("enemyFamily.invertedTriangle.note.2", { weight: invertedTriangle.weight, weight2: invertedTriangle2.weight, weight3: invertedTriangle3.weight }),
        t("enemyFamily.invertedTriangle.note.3")
      ],
      description: t("enemyFamily.invertedTriangle.description")
    },
    {
      title: t("enemyFamily.trapezoid.title"),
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
        t("enemyFamily.trapezoid.note.2")
      ],
      description: t("enemyFamily.trapezoid.description")
    },
    {
      title: t("enemyFamily.square.title"),
      enemyKind: "square",
      lines: [
        statLine([
          [t("label.hp"), square.hp],
          [t("label.mr"), square.magicResistance],
          [t("label.atk"), damageText(square.attackPower, square.damageType)],
          [t("label.speed"), speedText("square")]
        ]),
        t("enemyFamily.square.note.2")
      ],
      description: t("enemyFamily.square.description")
    },
    {
      title: t("enemyFamily.mortarTriangle.title"),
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
        t("enemyFamily.mortarTriangle.note.2")
      ],
      description: t("enemyFamily.mortarTriangle.description")
    },
    {
      title: t("enemyFamily.pentagon.title"),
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
        t("enemyFamily.pentagon.note.2")
      ],
      description: t("enemyFamily.pentagon.description")
    },
    {
      title: t("enemyFamily.angelPentagon.title"),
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
        t("enemyFamily.angelPentagon.note.2")
      ],
      description: t("enemyFamily.angelPentagon.description")
    },
    {
      title: t("enemyFamily.archangelHeptagon.title"),
      enemyKind: "archangelHeptagon",
      lines: [
        statLine([
          [t("label.hp"), `I ${archangelHeptagon.hp} / II ${archangelHeptagon2.hp} / III ${archangelHeptagon3.hp}`],
          [t("label.armor"), archangelHeptagon.armor],
          [t("label.mr"), archangelHeptagon.magicResistance],
          [t("label.atk"), `${damageText(archangelHeptagon.attackPower, archangelHeptagon.damageType)} / 2s`],
          [t("label.speed"), `I ${speedText("archangelHeptagon")} / II ${speedText("archangelHeptagon2")} / III ${speedText("archangelHeptagon3")}`],
          [t("label.weight"), t("encyclopedia.archangelHeptagon.lines.fixedLeaderSpawn")]
        ]),
        t("enemyFamily.archangelHeptagon.note.2")
      ],
      description: t("enemyFamily.archangelHeptagon.description")
    },
    {
      title: t("enemyFamily.shootingTriangle.title"),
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
        t("enemyFamily.shootingTriangle.note.2"),
        t("enemyFamily.shootingTriangle.note.3")
      ],
      description: t("enemyFamily.shootingTriangle.description")
    },
    {
      title: t("enemyFamily.shootingPentagon.title"),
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
        t("enemyFamily.shootingPentagon.note.2")
      ],
      description: t("enemyFamily.shootingPentagon.description")
    },
    {
      title: t("enemyFamily.diamond.title"),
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
        t("enemyFamily.diamond.note.2", { weight: diamond.weight, weight2: diamond2.weight, weight3: diamond3.weight }),
        t("enemyFamily.diamond.note.3")
      ],
      description: t("enemyFamily.diamond.description")
    },
    {
      title: t("enemyFamily.hexagon.title"),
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
        t("enemyFamily.hexagon.note.2")
      ],
      description: t("enemyFamily.hexagon.description")
    },
    {
      title: t("enemyFamily.chargingHexagon.title"),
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
        t("enemyFamily.chargingHexagon.note.2")
      ],
      description: t("enemyFamily.chargingHexagon.description")
    },
    {
      title: t("enemyFamily.hexMace.title"),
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
        t("enemyFamily.hexMace.note.2")
      ],
      description: t("enemyFamily.hexMace.description")
    },
    {
      title: t("enemyFamily.hexSpellBulwark.title"),
      enemyKind: "hexSpellBulwark",
      lines: [
        statLine([
          [t("label.hp"), `I ${hexSpellBulwark.hp} / II ${hexSpellBulwark2.hp} / III ${hexSpellBulwark3.hp}`],
          [t("label.armor"), hexSpellBulwark.armor],
          [t("label.mr"), hexSpellBulwark.magicResistance],
          [t("label.atk"), damageText(hexSpellBulwark.attackPower, hexSpellBulwark.damageType)],
          [t("label.speed"), speedText("hexSpellBulwark")],
          [t("label.weight"), t("encyclopedia.archangelHeptagon.lines.fixedLeaderSpawn")]
        ]),
        t("enemyFamily.hexSpellBulwark.note.2")
      ],
      description: t("enemyFamily.hexSpellBulwark.description")
    },
    {
      title: t("enemyFamily.burrowArrow.title"),
      enemyKind: "burrowArrow",
      lines: [
        statLine([
          [t("label.hp"), burrowArrow.hp],
          [t("label.armor"), burrowArrow.armor],
          [t("label.mr"), burrowArrow.magicResistance],
          [t("label.atk"), `I ${damageText(burrowArrow.attackPower, burrowArrow.damageType)} / II ${damageText(burrowArrow2.attackPower, burrowArrow2.damageType)} / III ${damageText(burrowArrow3.attackPower, burrowArrow3.damageType)}`],
          [t("label.speed"), speedText("burrowArrow")],
          [t("label.weight"), t("encyclopedia.archangelHeptagon.lines.fixedLeaderSpawn")]
        ]),
        t("enemyFamily.burrowArrow.note.2")
      ],
      description: t("enemyFamily.burrowArrow.description")
    },
    {
      title: t("enemyFamily.slopeTriangle.title"),
      enemyKind: "slopeTriangle",
      lines: [
        statLine([
          [t("label.hp"), `I ${slopeTriangle.hp} / II ${slopeTriangle2.hp} / III ${slopeTriangle3.hp}`],
          [t("label.armor"), slopeTriangle.armor],
          [t("label.mr"), slopeTriangle.magicResistance],
          [t("label.atk"), damageText(slopeTriangle.attackPower, slopeTriangle.damageType)],
          [t("label.speed"), `I ${speedText("slopeTriangle")} / II ${speedText("slopeTriangle2")} / III ${speedText("slopeTriangle3")}`],
          [t("label.weight"), t("encyclopedia.archangelHeptagon.lines.fixedLeaderSpawn")]
        ]),
        t("enemyFamily.slopeTriangle.note.2")
      ],
      description: t("enemyFamily.slopeTriangle.description")
    },
    {
      title: t("enemyFamily.heart.title"),
      enemyKind: "heart",
      lines: [
        statLine([
          [t("label.hp"), heart.hp],
          [t("label.armor"), heart.armor],
          [t("label.mr"), heart.magicResistance],
          [t("label.atk"), `I ${damageText(heart.attackPower, heart.damageType)} / II ${damageText(heart2.attackPower, heart2.damageType)} / III ${damageText(heart3.attackPower, heart3.damageType)} / 5s`],
          [t("label.speed"), speedText("heart")],
          [t("label.weight"), t("encyclopedia.archangelHeptagon.lines.fixedLeaderSpawn")]
        ]),
        t("enemyFamily.heart.note.2")
      ],
      description: t("enemyFamily.heart.description")
    },
    {
      title: t("boss.cube.title"),
      icon: "cube",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.cube.hp} / II ${CUBE_BOSS_STATS.cube2.hp}`],
          [t("label.armor"), "I 300 / II 600"],
          [t("label.mr"), 20],
          [t("label.speed"), CUBE_BOSS_STATS.cube.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.cube.note.2"),
        t("boss.cube.note.3")
      ],
      description: t("boss.cube.description")
    },
    {
      title: t("boss.tetrahedron.title"),
      icon: "tetrahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.tetrahedron.hp} / II ${CUBE_BOSS_STATS.tetrahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.tetrahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.tetrahedron.magicResistance],
          [t("label.speed"), `I ${CUBE_BOSS_STATS.tetrahedron.speed} / II ${CUBE_BOSS_STATS.tetrahedron2.speed}`],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.tetrahedron.note.2"),
        t("boss.tetrahedron.note.3"),
        t("boss.tetrahedron.note.4"),
        t("boss.tetrahedron.note.5"),
        t("boss.tetrahedron.note.6")
      ],
      description: t("boss.tetrahedron.description")
    },
    {
      title: t("boss.dodecahedron.title"),
      icon: "dodecahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.dodecahedron.hp} / II ${CUBE_BOSS_STATS.dodecahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.dodecahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.dodecahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.dodecahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.dodecahedron.note.2", { hp: dodecahedronCompanion.hp, hp2: dodecahedronCompanion2.hp, armor: dodecahedronCompanion.armor, magicResistance: dodecahedronCompanion.magicResistance }),
        t("boss.dodecahedron.note.3"),
        t("boss.dodecahedron.note.4"),
        t("boss.dodecahedron.note.5"),
        t("boss.dodecahedron.note.6"),
        t("boss.dodecahedron.note.7")
      ],
      description: t("boss.dodecahedron.description")
    },
    {
      title: t("boss.octahedron.title"),
      icon: "octahedron",
      lines: [
        statLine([
          [t("label.hp"), `I ${CUBE_BOSS_STATS.octahedron.hp} / II ${CUBE_BOSS_STATS.octahedron2.hp}`],
          [t("label.armor"), CUBE_BOSS_STATS.octahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.octahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.octahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.octahedron.note.2"),
        t("boss.octahedron.note.3"),
        t("boss.octahedron.note.4")
      ],
      description: t("boss.octahedron.description")
    },
    {
      title: t("boss.icosahedron.title"),
      icon: "icosahedron",
      lines: [
        statLine([
          [t("label.hp"), "P1 300000 / P2 200000 / P3 300000 / P4 300000"],
          [t("label.armor"), "P1 300 / P2 150 / P3 200 / P4 200"],
          [t("label.mr"), "P1 20 / P2 20 / P3 90 / P4 60"],
          [t("label.speed"), CUBE_BOSS_STATS.icosahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.icosahedron.note.2")
      ],
      description: t("boss.icosahedron.description")
    },
    {
      title: t("boss.smallStellatedDodecahedron.title"),
      icon: "smallStellatedDodecahedron",
      lines: [
        statLine([
          [t("label.hp"), CUBE_BOSS_STATS.smallStellatedDodecahedron.hp],
          [t("label.armor"), CUBE_BOSS_STATS.smallStellatedDodecahedron.armor],
          [t("label.mr"), CUBE_BOSS_STATS.smallStellatedDodecahedron.magicResistance],
          [t("label.speed"), CUBE_BOSS_STATS.smallStellatedDodecahedron.speed],
          [t("label.atk"), `${damageText(CUBE_BOSS_CONTACT_DAMAGE, "physical")} / ${CUBE_BOSS_CONTACT_INTERVAL}s`]
        ]),
        t("boss.smallStellatedDodecahedron.note.2")
      ],
      description: t("boss.smallStellatedDodecahedron.description")
    }
  ]);
}

export function towerEncyclopediaEntries(): EncyclopediaEntry[] {
  return allCardDefinitions.map((card) => towerEncyclopediaEntry(card.id));
}

export function towerEncyclopediaEntry(id: CardId): EncyclopediaEntry {
  return buildTowerEncyclopediaEntry(id);
}

function buildTowerEncyclopediaEntry(id: CardId): EncyclopediaEntry {
  const card = getCardDefinition(id);
  return {
    title: `${card.id}  ${categoryName(card.category)}${isTowerOverlayType(card.id) ? (t("encyclopedia.special")) : ""}`,
    card,
    lines: towerLines(card),
    description: towerDescription(card.id)
  };
}

function towerLines(card: CardDefinition) {
  const firstLine = statLine([
    [t("label.cost"), card.id === "?" ? (t("encyclopedia.asTarget")) : card.cost],
    [t("label.cd"), card.id === "?" ? (t("encyclopedia.targetX2")) : seconds(card.cooldown)],
    [t("label.hp"), card.category === "special" ? "/" : card.maxHp],
    [t("label.armor"), card.category === "special" ? "/" : card.armor ?? 0],
    [t("label.mr"), card.category === "special" ? "/" : card.magicResistance ?? 0]
  ]);
  const effectParts = [cardSummary(card)];
  if (card.attackSpeed !== undefined) {
    effectParts.push(`${t("encyclopedia.as")} ${card.attackSpeed} (${seconds(attackIntervalMs(card.attackSpeed))})`);
  }
  if (card.rangeCells) {
    effectParts.push(`${t("encyclopedia.range")} ${card.rangeCells}`);
  }
  if (card.hitProduceAmount) {
    effectParts.push(`${t("encyclopedia.onHit")} ${EFFECT_SYMBOLS.chars}${card.hitProduceAmount}`);
  }
  if (card.attackProduceAmount) {
    effectParts.push(`${t("encyclopedia.attackHit")} ${EFFECT_SYMBOLS.chars}${card.attackProduceAmount}`);
  }
  const secondLine = `${t("label.effect")}: ${effectParts.join("  ")}`;
  return [firstLine, secondLine, `${t("label.upgrade")}: ${towerUpgradeText(card.id)}`];
}

function towerDescription(id: CardId) {
  const shellDescription = t("tower.shell.description");
  const descriptions: Record<CardId, string> = {
    "^": t("tower.caret.description"),
    "y": t("tower.y.description"),
    "/": t("tower.slash.description"),
    "*": t("tower.asterisk.description"),
    "?": t("tower.question.description"),
    "()": shellDescription,
    "[]": shellDescription,
    "!": t("tower.exclamation.description"),
    "0": t("tower.0.description"),
    "-": t("tower.minus.description"),
    "+": t("tower.plus.description"),
    "&": t("tower.ampersand.description"),
    "=": t("tower.equals.description"),
    "1": t("tower.1.description"),
    "@": t("tower.at.description"),
    "#": t("tower.hash.description"),
    u: t("tower.u.description"),
    "~": t("tower.tilde.description"),
    A: t("tower.A.description"),
    a: t("tower.a.description"),
    B: t("tower.B.description"),
    b: t("tower.b.description"),
    t: t("tower.t.description"),
    C: t("tower.C.description"),
    c: t("tower.c.description"),
    D: t("tower.D.description"),
    O: t("tower.O.description"),
    o: t("tower.o.description"),
    R: t("tower.R.description"),
    X: t("tower.X.description", { chars: EFFECT_SYMBOLS.chars }),
    x: t("tower.x.description"),
    Y: t("tower.Y.description", { chars: EFFECT_SYMBOLS.chars }),
    d: t("tower.d.description"),
    z: t("tower.z.description"),
    E: t("tower.E.description"),
    e: t("tower.e.description"),
    g: t("tower.g.description"),
    M: t("tower.M.description"),
    m: t("tower.m.description"),
    V: t("tower.V.description"),
    v: t("tower.v.description"),
    W: t("tower.W.description"),
    w: t("tower.w.description"),
    F: t("tower.F.description"),
    f: t("tower.f.description"),
    i: t("tower.i.description"),
    l: t("tower.l.description"),
    r: t("tower.r.description"),
    G: t("tower.G.description"),
    H: t("tower.H.description"),
    h: t("tower.h.description"),
    P: t("tower.P.description"),
    p: t("tower.p.description"),
    I: t("tower.I.description"),
    Q: t("tower.Q.description"),
    J: t("tower.J.description"),
    K: t("tower.K.description"),
    k: t("tower.k.description"),
    S: t("tower.S.description"),
    s: t("tower.s.description"),
    Z: t("tower.Z.description", { chars: EFFECT_SYMBOLS.chars }),
    L: t("tower.L.description"),
    j: t("tower.j.description"),
    N: t("tower.N.description"),
    q: t("tower.q.description"),
    n: t("tower.n.description"),
    T: t("tower.T.description"),
    U: t("tower.U.description")
  };
  return descriptions[id];
}

export function towerUpgradeText(id: CardId) {
  return buildTowerUpgradeText(id);
}

function buildTowerUpgradeText(id: CardId) {
  if (id === "^") return t("tower.caret.upgrade");
  if (id === "y") return t("tower.y.upgrade");
  if (id === "?") return t("tower.question.upgrade");
  if (id === "!") return t("tower.exclamation.upgrade");
  if (id === "0") return t("tower.0.upgrade");
  if (id === "1") return t("tower.1.upgrade");
  if (id === "=") return t("tower.equals.upgrade");
  if (id === "*" || id === "/") return t("tower.asterisk.upgrade");
  if (id === "+") return t("tower.plus.upgrade");
  if (id === "-") return t("tower.minus.upgrade");
  if (id === "@") {
    return t("tower.at.upgrade");
  }
  if (id === "#") {
    return t("tower.hash.upgrade");
  }
  if (id === "u") {
    return t("tower.u.upgrade");
  }
  if (id === "~") {
    return t("tower.tilde.upgrade");
  }
  if (id === "U") {
    return t("tower.U.upgrade");
  }
  if (id === "b") {
    return t("tower.b.upgrade");
  }
  if (id === "t") {
    return t("tower.t.upgrade");
  }
  if (id === "x") {
    return t("tower.x.upgrade");
  }
  if (id === "m") {
    return t("tower.m.upgrade");
  }
  if (id === "g") {
    return t("tower.g.upgrade");
  }
  if (id === "A" || id === "a" || id === "C" || id === "E" || id === "e" || id === "M" || id === "W" || id === "I" || id === "J" || id === "H" || id === "P" || id === "p" || id === "K" || id === "Z") {
    return t("tower.A.upgrade");
  }
  if (id === "X" || id === "Y") {
    return t("tower.X.upgrade");
  }
  if (id === "c") {
    return t("tower.c.upgrade");
  }
  if (id === "S") {
    return t("tower.S.upgrade");
  }
  if (id === "s") {
    return t("tower.s.upgrade");
  }
  if (id === "F") {
    return t("tower.F.upgrade");
  }
  if (id === "f") {
    return t("tower.f.upgrade");
  }
  if (id === "i") {
    return t("tower.i.upgrade");
  }
  if (id === "r") {
    return t("tower.r.upgrade");
  }
  if (id === "l") {
    return t("tower.l.upgrade");
  }
  if (id === "Q" || id === "v") {
    return t("tower.l.upgrade");
  }
  if (id === "d" || id === "k" || id === "V") {
    return t("tower.l.upgrade");
  }
  if (id === "z") {
    return t("tower.z.upgrade");
  }
  if (id === "G") {
    return t("tower.G.upgrade");
  }
  if (id === "w") {
    return t("tower.w.upgrade");
  }
  if (id === "o") {
    return t("tower.o.upgrade");
  }
  if (id === "j") {
    return t("tower.j.upgrade");
  }
  return t("tower.default.upgrade");
}

function categoryName(category: UnitCategory) {
  const names: Record<UnitCategory, string> = {
    production: t("encyclopedia.production"),
    attack: t("encyclopedia.attack"),
    defense: t("encyclopedia.defense"),
    function: t("encyclopedia.function"),
    healing: t("encyclopedia.healing"),
    special: t("encyclopedia.special2")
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
  return buildMechanicEncyclopediaEntries();
}

function buildMechanicEncyclopediaEntries(): EncyclopediaEntry[] {
  const powerPercent = Math.round(((statusEffectDefinitions.power.attack ?? 1) - 1) * 100);
  const entries: Array<{
    id: EncyclopediaMechanicId;
    icon: string;
    title: string;
    lines: string[];
    description: string;
  }> = [
    { id: "haste",
      icon: ">>",
      title: t("mechanic.haste.title"),
      lines: [t("mechanic.haste.note.1"), t("mechanic.haste.note.2")],
      description: t("mechanic.haste.description") },
    { id: "power",
      icon: "!",
      title: t("mechanic.power.title"),
      lines: [t("mechanic.power.note.1", { powerPercent: powerPercent }), t("mechanic.power.note.2")],
      description: t("mechanic.power.description") },
    { id: "armorBoost",
      icon: "⬡",
      title: t("mechanic.armorBoost.title"),
      lines: [t("mechanic.armorBoost.note.1"), t("mechanic.armorBoost.note.2")],
      description: t("mechanic.armorBoost.description") },
    { id: "magicResistanceBoost",
      icon: "⬡M",
      title: t("mechanic.magicResistanceBoost.title"),
      lines: [t("mechanic.magicResistanceBoost.note.1"), t("mechanic.magicResistanceBoost.note.2")],
      description: t("mechanic.magicResistanceBoost.description") },
    { id: "slowField",
      icon: "T",
      title: t("mechanic.slowField.title"),
      lines: [t("mechanic.slowField.note.1"), t("mechanic.slowField.note.2")],
      description: t("mechanic.slowField.description") },
    { id: "healthLink",
      icon: "HP=",
      title: t("mechanic.healthLink.title"),
      lines: [t("mechanic.healthLink.note.1"), t("mechanic.healthLink.note.2")],
      description: t("mechanic.healthLink.description") },
    { id: "transport",
      icon: "()",
      title: t("mechanic.transport.title"),
      lines: [t("mechanic.transport.note.1"), t("mechanic.transport.note.2")],
      description: t("mechanic.transport.description") },
    { id: "pipeline",
      icon: "=",
      title: t("mechanic.pipeline.title"),
      lines: [t("mechanic.pipeline.note.1"), t("mechanic.pipeline.note.2")],
      description: t("mechanic.pipeline.description") },
    { id: "topology",
      icon: "&",
      title: t("mechanic.topology.title"),
      lines: [t("mechanic.topology.note.1"), t("mechanic.topology.note.2")],
      description: t("mechanic.topology.description") },
    { id: "continuousFire",
      icon: "!",
      title: t("mechanic.continuousFire.title"),
      lines: [t("mechanic.continuousFire.note.1"), t("mechanic.continuousFire.note.2")],
      description: t("mechanic.continuousFire.description") },
    { id: "flying",
      icon: "↟",
      title: t("mechanic.flying.title"),
      lines: [t("mechanic.flying.note.1"), t("mechanic.flying.note.2")],
      description: t("mechanic.flying.description") },
    { id: "highFlying",
      icon: "↟+",
      title: t("mechanic.highFlying.title"),
      lines: [t("mechanic.highFlying.note.1"), t("mechanic.highFlying.note.2")],
      description: t("mechanic.highFlying.description") },
    { id: "stasis",
      icon: "◫",
      title: t("mechanic.stasis.title"),
      lines: [t("mechanic.stasis.note.1"), t("mechanic.stasis.note.2")],
      description: t("mechanic.stasis.description") },
    { id: "freeze",
      icon: "▣",
      title: t("mechanic.freeze.title"),
      lines: [t("mechanic.freeze.note.1"), t("mechanic.freeze.note.2")],
      description: t("mechanic.freeze.description") },
    { id: "reversal",
      icon: "↔",
      title: t("mechanic.reversal.title"),
      lines: [t("mechanic.reversal.note.1"), t("mechanic.reversal.note.2"), t("mechanic.reversal.note.3")],
      description: t("mechanic.reversal.description") },
    { id: "sunder",
      icon: "▣-",
      title: t("mechanic.sunder.title"),
      lines: [t("mechanic.sunder.note.1"), t("mechanic.sunder.note.2")],
      description: t("mechanic.sunder.description") },
    { id: "burning",
      icon: "FIRE",
      title: t("mechanic.burning.title"),
      lines: [t("mechanic.burning.note.1"), t("mechanic.burning.note.2"), t("mechanic.burning.note.3")],
      description: t("mechanic.burning.description") },
    { id: "unyielding",
      icon: "-HP",
      title: t("mechanic.unyielding.title"),
      lines: [t("mechanic.unyielding.note.1"), t("mechanic.unyielding.note.2")],
      description: t("mechanic.unyielding.description") },
    { id: "zeal",
      icon: "✦",
      title: t("mechanic.zeal.title"),
      lines: [t("mechanic.zeal.note.1"), t("mechanic.zeal.note.2")],
      description: t("mechanic.zeal.description") },
    { id: "trueDamage",
      icon: "◇",
      title: t("mechanic.trueDamage.title"),
      lines: [t("mechanic.trueDamage.note.1"), t("mechanic.trueDamage.note.2")],
      description: t("mechanic.trueDamage.description") },
    { id: "mirror",
      icon: "M",
      title: t("mechanic.mirror.title"),
      lines: [t("mechanic.mirror.note.1"), t("mechanic.mirror.note.2")],
      description: t("mechanic.mirror.description") },
    { id: "sp",
      icon: "SP",
      title: t("mechanic.sp.title"),
      lines: [t("mechanic.sp.note.1"), t("mechanic.sp.note.2")],
      description: t("mechanic.sp.description") },
    { id: "invincible",
      icon: "盾",
      title: t("mechanic.invincible.title"),
      lines: [t("mechanic.invincible.note.1"), t("mechanic.invincible.note.2")],
      description: t("mechanic.invincible.description") }
  ];

  return entries.map((entry) => ({
    id: `mechanic:${entry.id}`,
    mechanicId: entry.id,
    mechanicIcon: entry.icon,
    title: entry.title,
    lines: entry.lines,
    description: entry.description
  }));
}



export function mechanicLinksForEntry(entry: EncyclopediaEntry): EncyclopediaMechanicId[] {
  if (entry.mechanicId) {
    return [];
  }

  const text = [entry.title, ...entry.lines, entry.description].join("\n").toLowerCase();
  const links: EncyclopediaMechanicId[] = [];
  const addIfMatched = (id: EncyclopediaMechanicId) => {
    const terms = tDynamic(`mechanic.${id}.keywords`).split("|");
    if (terms.some(term => text.includes(term.toLowerCase()))) {
      links.push(id);
    }
  };

  addIfMatched("highFlying");
  addIfMatched("flying");
  addIfMatched("stasis");
  addIfMatched("freeze");
  addIfMatched("reversal");
  addIfMatched("sunder");
  addIfMatched("burning");
  addIfMatched("zeal");
  addIfMatched("unyielding");
  addIfMatched("trueDamage");
  addIfMatched("mirror");
  addIfMatched("sp");
  addIfMatched("invincible");
  addIfMatched("haste");
  addIfMatched("power");
  addIfMatched("armorBoost");
  addIfMatched("magicResistanceBoost");
  addIfMatched("slowField");
  addIfMatched("healthLink");
  addIfMatched("transport");
  addIfMatched("pipeline");
  addIfMatched("topology");
  addIfMatched("continuousFire");
  const family = entry.enemyKind && enemyFamily(entry.enemyKind);
  if (family === "heart" || family === "chargingHexagon") links.push("haste");
  if (family === "hexagon") links.push("armorBoost");
  if (family === "hexSpellBulwark") links.push("magicResistanceBoost");
  if (family === "equals" || entry.card?.id === "u") links.push("healthLink");
  if (entry.card?.id === "T") links.push("slowField");
  if (entry.icon === "tetrahedron" || entry.icon === "icosahedron") links.push("haste", "power");
  return [...new Set(links)];
}
