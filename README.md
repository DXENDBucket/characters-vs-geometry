# 字里行间 / Charset

一个使用 TypeScript + Phaser 3 制作的极简黑白风五路选卡塔防 demo。玩家部署字符单位，对抗圆、三角、正方形和立方体 Boss 等几何敌人。

## 本地运行

```bash
npm install
npm run dev
```

## 构建

```bash
npm run build
```

构建产物会输出到 `dist/`。项目已配置 GitHub Pages workflow，推送到 `main` 后可通过 GitHub Actions 自动部署。

## 桌面版与存档

```bash
npm run desktop:dev
npm run desktop:dist
```

使用 Electron 开发和打包 Windows x64 桌面版，安装包输出到 `release/`。主菜单的“存档”支持导入、导出进度、无尽战场与设置，网页和桌面版之间也可以迁移。

运行方式、存档位置与发布前准备见 [桌面版说明](docs/desktop.md)。

## 回放

主菜单“回放”暂存本机最近三场战斗，支持观看、暂停、倍速、重播，以及 JSON 文件导入导出（上限 32 MB）。战斗结束或离开战场时记录，中途退出也保留已进行的部分；观看和导入不会覆盖最近三场或修改进度。

回放保存在独立的 IndexedDB 中，不随“存档”文件一起导出。续玩的无尽战场、联机重同步后的记录从对应快照开始，列表显示实际起止时间。回放需要兼容的游戏规则版本；旧战斗无法追溯补录。

## 本地化

文案统一放在 `src/localization/catalogs/<语言>/`，按界面、教程、塔、敌怪、Boss、机制、单词、范围和桌面弹窗分为 JSON 词典。`src/i18n.ts` 只负责选择语言、回退和参数替换，不再存放正文。

新增文案使用固定语义键，例如 `tower.x.description`；修改译文只改对应 JSON 的值，不修改键。动态数值使用 `{rank}`、`{duration}` 等命名参数，由 `t(key, params)` 填入，不在译文中拼接逻辑。技能的 `nameKey` 和范围的 `labelKey` 也引用同一套词典。

简体中文、英文、日文、俄文、西班牙语（西班牙）、葡萄牙语（巴西）、德语、韩语、法语、意大利语保持相同键和参数；繁体中文默认由简体转换，可在 `zh-TW` 对应模块中逐项覆盖，覆盖文案不会再次转换。`desktop.json` 同时供 Electron 使用，随桌面包发布。固定译名见 [本地化术语表](docs/localization-glossary.md)。

塔图鉴长说明、升级说明及相关技能字段中的平衡数值通过 `src/towerText.ts` 从卡牌、技能和结算规则读取。翻译只保留 `{damage}`、`{maxSp}`、`{durationSeconds}` 等参数，不重复录入数值。新增参数时同步添加绑定并运行 `npm run test:localization`，其中包含修改配置后验证各语言实时更新的测试。敌怪、Boss、教学示例和卡牌短摘要尚未全部迁移，不代表所有文案已经数据化。

语言只在 `src/localization/languageRegistry.json` 注册：包含显示名、日期区域、系统语言匹配规则，以及可选的词典继承和转换方式。网页和 Electron 共用该注册表；存档与回放的显示日期跟随游戏语言，原始时间戳和导出文件名不变。

新增模块或语言目录后运行 `npm run locales:generate` 更新词典索引和注册类型。新语言应有对应词典目录和 `desktop.json`；不再修改网页或 Electron 的语言列表。不要手工修改生成的 `catalogs.ts`、`registeredLanguages.ts`。运行 `npm run test:localization` 检查重复键、漏译、参数和索引；`npm run build` 会检查业务代码里的固定键拼写。

图鉴的相关机制由 `src/data/encyclopediaMechanics.ts` 中的明确 ID 列表决定，与译文无关。新增塔、敌怪或单词时同步填写关联；没有关联也显式写空数组，避免关键词误判。

## 参考资料

- [解锁参考](unlock-reference.md)：初始字符、逐关字符奖励、卡槽、功能及无尽关卡开放条件。
- [性能与重构边界](docs/performance.md)：敌怪索引、共享文字纹理、回归检查与后续拆分方向。
- [塔技能定义](docs/tower-abilities.md)：技力技能的数据归属、复制与升级规则、扩展和回归检查。
- [Boss 技能定义](docs/boss-abilities.md)：技力与阶段初始化、同帧释放顺序、存档兼容和扩展边界。
- `wave-reference.md`：敌人权重、关卡波次、角色属性和难度规则。

## 许可证

All Rights Reserved. 未经许可，不得复制、修改、分发或使用本项目文件。
