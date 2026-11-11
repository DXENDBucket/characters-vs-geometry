const LANGUAGE_KEY = "characters-vs-geometry-language";
const messages = {
  ja: {
    ok: "OK",
    recovered: "セーブデータが破損していたため、最新の有効なバックアップを読み込みました。",
    saveFailed: "進行状況を保存できません。ゲームを閉じる前にディスクの空き容量を確保してください。",
    exportSave: "Charsetのセーブを書き出す",
    exportReplay: "Charsetのリプレイを書き出す",
    importSave: "Charsetのセーブを読み込む",
    importReplay: "Charsetのリプレイを読み込む",
    saveFile: "Charsetのセーブ",
    replayFile: "Charsetのリプレイ",
    battleSaveFailed: "戦闘を保存できませんでした。",
    stayOpen: "ウィンドウは開いたままです。ディスクの空き容量を確保して再試行してください。",
    stillSaving: "保存はまだ完了していません。",
    loseBattle: "今閉じると、現在の戦闘の進行状況が失われる可能性があります。",
    keepOpen: "開いたままにする",
    closeWithoutSaving: "保存せずに閉じる",
    startupFailed: "Charsetを起動できませんでした",
    startupAdvice: "Steamが起動しているか、現在のアカウントがゲームを所有しているか、セーブとディスクへアクセスできるかを確認してください。技術情報："
  },
  "zh-TW": {
    ok: "確定",
    recovered: "存檔損壞，已載入最近一次有效備份。",
    saveFailed: "無法儲存進度。請在關閉遊戲前釋放磁碟空間。",
    exportSave: "匯出 Charset 存檔",
    exportReplay: "匯出 Charset 回放",
    importSave: "匯入 Charset 存檔",
    importReplay: "匯入 Charset 回放",
    saveFile: "Charset 存檔",
    replayFile: "Charset 回放",
    battleSaveFailed: "無法儲存戰鬥。",
    stayOpen: "視窗將保持開啟。請釋放磁碟空間後重試。",
    stillSaving: "遊戲尚未完成儲存。",
    loseBattle: "現在關閉可能遺失目前的戰鬥進度。",
    keepOpen: "保持開啟",
    closeWithoutSaving: "不儲存並關閉",
    startupFailed: "Charset 無法啟動",
    startupAdvice: "請確認 Steam 正常運作、目前帳號擁有遊戲，並檢查存檔與磁碟狀態。技術資訊："
  },
  en: {
    ok: "OK",
    recovered: "The save was damaged. The last valid backup has been loaded.",
    saveFailed: "Could not save progress. Please free disk space before closing the game.",
    exportSave: "Export Charset Save",
    exportReplay: "Export Charset Replay",
    importSave: "Import Charset Save",
    importReplay: "Import Charset Replay",
    saveFile: "Charset Save",
    replayFile: "Charset Replay",
    battleSaveFailed: "Could not save the battle.",
    stayOpen: "The window will stay open. Please free some disk space and try again.",
    stillSaving: "The game has not finished saving.",
    loseBattle: "Closing now may lose the current battle.",
    keepOpen: "Keep Open",
    closeWithoutSaving: "Close Without Saving",
    startupFailed: "Charset could not start",
    startupAdvice: "Check that Steam is running, your account owns the game, and your save and disk are accessible. Technical details:"
  },
  "zh-CN": {
    ok: "确定",
    recovered: "存档损坏，已载入最近一次有效备份。",
    saveFailed: "无法保存进度。请在关闭游戏前释放磁盘空间。",
    exportSave: "导出 Charset 存档",
    exportReplay: "导出 Charset 回放",
    importSave: "导入 Charset 存档",
    importReplay: "导入 Charset 回放",
    saveFile: "Charset 存档",
    replayFile: "Charset 回放",
    battleSaveFailed: "无法保存战斗。",
    stayOpen: "窗口将保持打开。请释放磁盘空间后重试。",
    stillSaving: "游戏尚未完成保存。",
    loseBattle: "现在关闭可能丢失当前战斗进度。",
    keepOpen: "保持打开",
    closeWithoutSaving: "不保存并关闭",
    startupFailed: "Charset 无法启动",
    startupAdvice: "请确认 Steam 正常运行、当前账号拥有游戏，并检查存档和磁盘状态。技术信息："
  }
};

function createDesktopLocale(systemLocale) {
  const parts = String(systemLocale).toLowerCase().replaceAll("_", "-").split("-");
  const fallback = parts[0] === "ja" ? "ja" : parts[0] !== "zh" ? "en" : parts.includes("hant") ? "zh-TW" : parts.includes("hans") ? "zh-CN"
    : parts.some(part => ["tw", "hk", "mo"].includes(part)) ? "zh-TW" : "zh-CN";
  let language = fallback;
  return {
    setLanguage(value) {
      if (typeof value !== "string" || !Object.hasOwn(messages, value)) throw new Error("Invalid language");
      language = value;
    },
    fromProfile(entries) {
      const value = entries?.[LANGUAGE_KEY];
      language = typeof value === "string" && Object.hasOwn(messages, value) ? value : fallback;
    },
    text(key) { return messages[language][key] ?? messages.en[key] ?? key; }
  };
}
module.exports = { createDesktopLocale };
