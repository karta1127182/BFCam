# Android 上傳包與簽署

目前套件 ID：`com.bfcam`，顯示名稱 `BFCam-男友相機`，版本名稱 `2.0.7`，versionCode `36`（Release 與 ClosedTesting 共用）。


## 2026-12-21 Android 2.0.9（45）

REL-002、REL-003，相關 OVL-004、OVL-007、POS-001、CMP-014、SYS-001。[正式 AAB](artifacts/BFCam-2.0.9-45-upload.aab) 包含 68 張配件圖，通過 bundletool 1.18.3、四種 ABI 及全部 1168 項簽章檢查，憑證與 44 一致。SHA-256 `76e04aa7d28e5d4b81dea88e03b69259ba53fea3dea2f1a7cec40c08beea07da`。[Google Play](https://play.google.com/console/u/0/developers/7508203931877511368/app/4975917397274348275/publishing) 已列入審查中的變更，沿用原指定地區 100% 推出，繁中與美式英文更新說明。未建置測試 APK，未實機驗收。

## 2026-12-21 Android 2.0.8（44）

- REL-001～003，相關 OVL-004、OVL-007、POS-001、CMP-014、SYS-001。以本次工作區覆寫建置版號，兩版 TypeScript、436 項 Jest、61 項 Expo 檢查通過。
- [獨立 ARM64 測試 APK](artifacts/BFCam-2.0.8-44-qa-arm64.apk) com.bfcam.filmqa 通過簽章及 16 KB 對齊檢查。I2501 重新連線後安裝並冷啟動成功，核對 2.0.8（44），裝置和 APK 的 SHA-256 均為 `1afab413d1cbe6699240f17c756a89f997a26153d9d8594d47b3e21a9d9a6d43`。原商店版保留，實拍待驗。
- [正式 AAB](artifacts/BFCam-2.0.8-44-upload.aab) 通過 bundletool 1.18.3 驗證，確認 com.bfcam、四種 ABI、1100 個項目皆與版號 43 的上傳憑證一致。SHA-256 `6995220a853853ac83106b1b52949b2ff68289a4c66dbbb6f9e9739634389c69`。
- [Google Play 發布總覽](https://play.google.com/console/u/0/developers/7508203931877511368/app/4975917397274348275/publishing) 已列入審查中的變更。原指定地區 100% 推出，繁中及美式英文更新資訊。Play 提醒下載大小增加。

## 2026-12-18 Android 正式版 2.0.7（43）

- REL-002、REL-003，相關 CAM-012、CAM-004、CAM-006、EDT-002、EDT-003、EDT-014、CMP-013。來源提交 `1ad5b50`。428 項 Jest 測試通過。
- [正式 AAB](artifacts/BFCam-2.0.7-43-upload.aab) 已簽章並比對前版上傳憑證。核對四種 ABI，Google Play 已接受版號 43。SHA-256 `10c00d9c2ddc49a6156e7f2b7e7fdfbe9641421637c4bc211f88648d9bff0770`。
- [Google Play 發布總覽](https://play.google.com/console/u/0/developers/7508203931877511368/app/4975917397274348275/publishing) 已列入審查中的變更，正在快速檢查。沿用原指定地區 100% 推出及繁中／美式英文更新資訊。商店版實機安裝待驗。

## 2026-12-18 Android 2.0.7（37）全系列濾鏡測試版

- EDT-002、REL-001、REL-003，相關 CAM-006、EDT-014、OUT-001、OUT-002。[ARM64 測試 APK](artifacts/BFCam-2.0.7-37-filter93-qa-arm64.apk) 以含 93 款新調色的工作區建置，套件 `com.bfcam.filmqa`。APK v2 簽章與前一測試版相同，16 KB ZIP 對齊及 Hermes 新調色程式驗證通過。無 AAB 產出。
- 已透過 USB 更新 I2501 的獨立測試版並冷啟動，確認正式版仍可並存。裝置與 APK 的 SHA-256 相同，為 `a2564e5953c2bbb483619734f67d154d1d5b1d37659aa4e513cc868c4ba4e84a`。實拍與輸出畫質待驗。

## 2026-12-17 Android 正式版 2.0.7（36）

- REL-002、REL-003，相關 CMP-007、CMP-013、CMP-014、OVL-001～002、EDT-002、EDT-014。發布來源 `aa430bf`。雙平台型別、405 項 Jest、61 項 Expo 和 2 項底片渲染檢查通過。
- 實機測試包 `artifacts/BFCam-2.0.7-36-fixed-pose-qa-arm64.apk` 已驗簽、檢查 16 KB 對齊，安裝到 I2501 的獨立套件 `com.bfcam.filmqa` 並啟動。裝置檔案與建置檔 SHA-256 一致。實拍和商店安裝待驗。
- [正式版 AAB](artifacts/BFCam-2.0.7-36-upload.aab) 通過 bundletool 1.18.3 驗證。核對 `com.bfcam`、版本、四種 ABI、Hermes 固定輪廓與底片程式，以及全部 958 個項目的上傳憑證簽章。SHA-256 `1830683cbc396df895dcbd5a00d233026c94ee54de85d51961ead9601449bb8f`。
- [Google Play 發布總覽](https://play.google.com/console/u/0/developers/7508203931877511368/app/4975917397274348275/publishing) 顯示 36 (2.0.7) 開始全面推出列於「審查中的變更」。已提交繁中及美式英文版本資訊，原指定地區 100%，未啟用控管型發布。提交時仍在快速檢查。

## 2026-12-17 Android 正式版 2.0.6（35）

- REL-002、REL-003，相關 CAM-004、CAM-012、CMP-014、POS-002、OVL-004、EDT-003、EDT-009。以 `8cd0bc7` 及新版號建置。前次雙平台型別檢查、353 項 Jest、59 項 Expo 檢查通過。
- [正式版 AAB](artifacts/BFCam-2.0.6-35-upload.aab) 通過 bundletool 驗證，已核對四種 ABI、JS bundle、版本及 958 項內容與前版上傳憑證相符。SHA-256 `a7c94413ad4bbcd4ca2e14c15d340fde9c61132bc53fb8456a5cc1c60a33f1a3`。
- Google Play 正式版已提交繁中與美式英文更新說明，原指定地區 100% 推出。發布總覽顯示「審查中的變更」。本次未產出 APK，正式版實機驗收待辦。

## 2026-12-14 Android 正式版 2.0.3（30）

- 主要 REL-002、REL-003；相關 CAM-003／009／011、EDT-001～004／009、OUT-001、PRO-001。以 `9e699e8` 加 Android 版號調整產出正式 AAB。
- 程式檢查：以先前 QA 的 263 項 Jest 回歸為基準；此次重新完成 Release AAB 建置。
- 產物：[BFCam-2.0.3-30-upload.aab](artifacts/BFCam-2.0.3-30-upload.aab)。已驗證套件 `com.bfcam`、版本碼 30、四種 ABI、Hermes bundle、bundletool 結構和全部 926 項內容的既有上傳憑證簽章。SHA-256 `185ae7ee1652739a2b4877200dfd57492327acfd5e4041e74da0afefb9b33926`。
- Google Play 已接受 AAB，正式版草稿已填繁中／美式英文更新資訊。已按 100% 全面推出提交；發布總覽列於審查中的變更，Google 正進行快速檢查。此次未重新產出 APK，正式安裝待驗。

## 2026-12-14 自動倒數快門與取景分流

- CAM-011、CAM-003，相關 CAM-006。Android TypeScript、262 項 Jest、Release 建置及本機 TCP 回環通過。回環涵蓋 JPEG 回傳停滯時接收取消，以及清除尚未處理的開啟指令。
- [並存測試 APK](artifacts/BFCam-2.0.2-29-remote-countdown-shutter-qa-arm64.apk) 已簽署並驗證。封裝完成時 Android 手機未出現在 USB 裝置清單，尚未安裝。雙機倒數尾段待實測，本次未產出 AAB。

## 2026-12-14 遙控優先取消自動倒數

- CAM-011、CAM-003，相關 CAM-006。雙平台 TypeScript、262 項 Jest 及 Android Release 建置通過。測試涵蓋一般操作未回應時仍可取消，以及忽略不相符的確認。
- [並存測試 APK](artifacts/BFCam-2.0.2-29-remote-priority-cancel-qa-arm64.apk) 已驗證簽章並安裝於 I2501。雙機倒數尾段及弱網待實測，未產出 AAB。

## 2026-12-14 遙控自動快門

- CAM-011、CAM-003，相關 CAM-006、CMP-007、OVL-002。Android TypeScript、262 項 Jest、Release 建置、封裝與簽章驗證通過。
- [並存測試 APK](artifacts/BFCam-2.0.2-29-remote-auto-shutter-qa-arm64.apk) 已安裝並啟動於 I2501。雙機實際構圖觸發待驗收。未產出 AAB。

## 2026-12-11 Android 正式版 2.0.2（29）

- REL-002、REL-003、CAM-011，相關 CAM-001、CAM-006、CAM-009、EDT-001。Release AAB 建置、bundletool 結構、四種 ABI、Hermes 錄影指令與既有上傳憑證比對通過。[2.0.2（29）正式 AAB](artifacts/BFCam-2.0.2-29-upload.aab)，SHA-256 `354471afeaeabe0e0641bddf395154288c6ad5a9d307363f1f1a09c701c56086`。
- 已在 Google Play 正式軌道提交 100% 全面推出及繁中、美式英文更新說明。發布總覽將此版列在「審查中的變更」，正在快速檢查。此正式產物尚未實機安裝，本次未產出新 APK。

## 2026-12-11 錄影快門形狀

CAM-009、CAM-011，相關 CAM-006。Release 建置、簽章與對齊檢查通過。[ARM64 手機更新 APK](artifacts/BFCam-2.0.1-28-video-shutter-arm64.apk) 已覆蓋安裝於 I2501 並確認相機 Activity。I2501 實機遙控 iPhone 17：長按開始錄影時顯示置中的紅色圓角方塊，點按停止後恢復白色圓形快門。

## 2026-12-11 遠端連線與錄影手機更新

- CAM-011、REL-002，相關 CAM-001、CAM-009、EDT-001。Release 建置、APK 簽章、16 KB ZIP 對齊、Hermes 與原生錄影指令檢查通過。
- [ARM64 手機更新 APK](artifacts/BFCam-2.0.1-28-remote-session-arm64.apk) 已透過 USB 覆蓋安裝於 I2501。裝置核對為 `com.bfcam` 2.0.1（28），且相機 Activity 已在前景。SHA-256 `84905326101beefd3754433a243eaa6a5ff66344ec7d86b00e03f74777f4c2a6`。雙機連線與錄影待實測。本次僅產出手機安裝 APK。

## 2026-12-11 Android 正式版 2.0.1（28）

- REL-002、REL-003、CAM-011，相關 CAM-001、CAM-004、OVL-002。雙平台 TypeScript、261 項 Jest、`:app:bundleRelease`、bundletool 結構檢查與既有上傳憑證比對通過。另行執行 Release Lint 時，Android Lint 在 Worklets 及 Reanimated 的 Kotlin 分析中崩潰。
- [正式 AAB](artifacts/BFCam-2.0.1-28-upload.aab) 為 `com.bfcam`、版本碼 28，含四種 ABI。SHA-256 `eadcc289422d2c599345b4f613872b602f83b3f77ced1e203055c8c0488ac2c7`。另產出 [ARM64 正式配置 APK](artifacts/BFCam-2.0.1-28-release-arm64.apk)，已驗證與 AAB 使用相同上傳憑證及 Hermes 程式，並安裝、啟動於 I2501。APK 安裝為 USB 側載，Google Play 結帳及雙機拍攝仍待實測。
- Google Play 正式軌道選擇全面推出。版本碼 28、繁中名稱「BFCam - AI智慧拍照與姿勢教學」與繁中及美式英文的完整說明已提交，發布總覽顯示審查中的變更正在進行快速檢查。之後將繁中名稱更正為「BFCam - 自動構圖與姿勢教學」。更名已與版本碼 28 及原有商店介紹變更一併重新送審，發布總覽確認正在審查。

## 2026-12-11 遠端點按對焦

- CAM-011，相關 CAM-001、OVL-002。Android TypeScript、261 項 Jest、Release 建置與指令格式檢查通過。測試涵蓋取景座標轉換與輪廓調整期間停用點按對焦。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-focus-qa-arm64.apk) 已驗證簽章、安裝並開啟於 I2501。雙機鏡頭對焦待實測。未產出 AAB。

## 2026-12-11 Android 遙控端雙指即時變焦

- CAM-011、CAM-004，相關 CAM-001、OVL-002。Android TypeScript、261 項 Jest、Release 建置與倍率送出檢查通過。雙指移動就送出，合併等待中的更新，放開時補送最終倍率。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-pinch-live-qa-arm64.apk) 已驗證簽章並安裝、啟動於 I2501。雙機手勢與畫面驗收待完成。未產出 AAB。

## 2026-12-11 遠端雙指變焦取景補償

- CAM-011、CAM-004，相關 CAM-001、OVL-002。TypeScript、261 項 Jest、Release 建置及原生 HTTP 回環通過。回環確認各張 JPEG 對應自己的取樣倍率，且只有已配對的 App 能讀取。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-preview-zoom-qa-arm64.apk) 已驗證簽章並安裝、啟動於 I2501。雙機手勢與畫面驗收待完成。未產出 AAB。

## 2026-12-11 即時雙指變焦延遲

- CAM-011、CAM-004，相關 CAM-001。TypeScript、原生編譯與 Android 變焦指令回環通過，含獨立於影格及快門的派送與配對檢查。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-fast-zoom-qa-arm64.apk) 已驗證簽章並安裝、啟動於 I2501。雙機體感與端到端延遲待驗收。未產出 AAB。

## 2026-12-11 BFCam 專用配對與遙控長焦

- CAM-011、CAM-004，相關 CAM-005。TypeScript、261 項 Jest、遙控長倍率與長焦操作測試通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-native-qa-arm64.apk) 已驗證簽章及封裝，安裝並開啟於 I2501。長焦硬體與雙機新配對待實測。未產出 AAB。

## 2026-12-11 遠端圖示順序

- CAM-011，相關 CAM-006。Android 直拍工具列由左至右為掃碼連線、遠端拍攝。TypeScript 與 261 項 Jest 通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-order-qa-arm64.apk) 通過簽章及封裝驗證，已更新並開啟於 I2501。

## 2026-12-11 智慧構圖表單遠端同步

- CAM-011、CMP-003，相關 CMP-008、CMP-014。TypeScript 與 261 項 Jest 通過，包含無新影格時仍能顯示推薦並送出選擇。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-smart-qa-arm64.apk) 通過簽章及封裝驗證，已安裝並開啟於 I2501。雙機實機驗收待完成。未產出 AAB。

## 2026-12-11 原相機畫面切換拍攝端

- CAM-011，相關 CAM-001、CAM-003～006、CMP-002、OVL-002。TypeScript 與 260 項 Jest 通過，含掃碼視窗關閉、原工具列保留與斷線後清除遠端狀態。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-inline-qa-arm64.apk) 已驗證簽章與封裝，安裝並啟動於 I2501。雙機實拍待驗收，未產出 AAB。

## 2026-12-11 原相機工具列遙控

- CAM-011，相關 CAM-003～006、CMP-002、OVL-001～004。雙平台 TypeScript、260 項 Jest 與 Swift 回環命令驗證通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-original-qa-arm64.apk) 通過簽章、封裝及內嵌程式檢查，已安裝並開啟於 I2501。雙機配對後的工具列實際操作待驗收。未產出 AAB。

## 2026-12-11 進階相機遙控介面

- CAM-011，相關 CAM-003／004／005、CMP-002、OVL-001／002／004。TypeScript 與 260 項 Jest 通過，含構圖、鏡頭、倍率、快門及輪廓手勢。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-controls-qa-arm64.apk) 通過簽章及封裝檢查，已安裝並開啟於 I2501。雙機取景與實拍待驗收。未產出 AAB。

## 2026-12-11 遠端取景防閃

- CAM-011，相關 CAM-001、CMP-002、OVL-004。TypeScript 與 258 項 Jest 通過。回歸檢查確認取景暫缺或新影格仍在解碼時維持上一張。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-steady-qa-arm64.apk) 通過簽章和封裝檢查，已安裝至 I2501。雙機取景畫面待實測。未產出 AAB。

## 2026-12-11 掃碼取景閃爍修正

- CAM-011，相關 CAM-001。TypeScript 與 257 項 Jest 通過，涵蓋載入和解碼失敗時保留上一張影格。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-scan-qa-arm64.apk) 已驗證簽章和封裝，並安裝至 I2501。雙機實際掃碼時的畫面待驗收。未產出 AAB。

## 2026-12-11 遠端拍攝快捷圖示

- CAM-011，相關 CAM-006、OVL-001。TypeScript 與 256 項 Jest 通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-icon-qa-arm64.apk) 已驗證簽章和封裝並更新至 I2501。當前畫面未顯示直拍工具，實機位置待驗收。未產出 AAB。

## 2026-12-11 App 內掃碼與拍攝遙控

- CAM-011，相關 CAM-001、CAM-003、CMP-002、OVL-003／004。TypeScript 與 256 項 Jest 通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-app-qa-arm64.apk) 通過 APK v2 簽章、16 KB ZIP 對齊、Hermes bundle 與原生掃碼、連線及輪廓入口檢查。已安裝於 I2501 並開啟。雙機掃碼和遙控待實機驗收。未產出 AAB。

## 2026-12-11 遙控構圖線與取景更新

- CAM-011，相關 CAM-001、CAM-003、CMP-002。TypeScript、256 項 Jest 與瀏覽器構圖模擬通過。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-guides-qa-arm64.apk) 通過簽章、ARM64、ZIP 16 KB 對齊與內嵌程式檢查。已更新至 I2501 並帶到前景。雙機構圖對位與實際幀率待驗收。未產出 AAB。

## 2026-12-11 雙手機遙控拍攝測試 APK

- CAM-011，相關 CAM-001、CAM-003、CAM-006、REL-001。程式檢查包含 TypeScript、遠端拍攝元件 ESLint、256 項 Jest 與 Android Release 編譯。
- [並存測試 APK](artifacts/BFCam-2.0.1-27-remote-camera-qa-arm64.apk) 採用套件 `com.bfcam.remoteqa`，版本 2.0.1（27）、ARM64。APK v2 簽章、16 KB ZIP 對齊、內嵌 Hermes bundle 及原生遙控模組已驗證。SHA-256 `97e7db446582479c31166d73e3fb727b2d12b390bd0b6e9081cebb81839db221`。
- 實機驗收待測。可用共同 Wi-Fi，或由控制端 A 開熱點並讓 Android 拍攝端 B 加入，依序驗收掃碼、取景和遠端快門。未產出 AAB。

## 2026-12-10 姿勢圖鑑逐層選擇

- 主要 OVL-004、CAM-006。雙平台 TypeScript 與 256 項 Jest 通過。
- [測試 APK](artifacts/BFCam-2.0.1-26-pose-navigation-qa-arm64.apk) 通過簽章驗證並安裝於 I2501。
- 實機確認分類、姿態、場景與結果均可點選下方縮圖，左箭頭可依序返回場景、姿態和分類。未上傳商店。

## 2026-12-10 姿勢圖鑑收藏與最近

- 主要 OVL-004、CAM-006。Android TypeScript 與 256 項 Jest 通過，涵蓋收藏、取消收藏和最近使用。
- [測試 APK](artifacts/BFCam-2.0.1-26-pose-collection-qa-arm64.apk) 通過簽章驗證並安裝於 I2501。未產出 AAB。
- 實機確認姿勢圖鑑顯示「收藏」和「最近」入口。

## 2026-12-10 直拍工具箭頭與面板

- 主要 CAM-006／008，相關 CMP-002。展開時圓角底色包住箭頭和文字，四個工具固定在箭頭下方，選取後內容可獨立捲動。
- Android TypeScript 與 256 項 Jest 通過。[測試 APK](artifacts/BFCam-2.0.1-26-tools-toggle-qa-arm64.apk) 通過簽章驗證並安裝於 I2501。未產出 AAB。
- 實機確認展開後文字完整落在高亮底色內、可捲到構圖推薦姿勢，並可收合回到純箭頭。

## 2026-12-10 直拍工具列展開

- 主要 CAM-006／008，相關 CAM-001。展開時四個工具依可用寬度均分一列，並置於取景層上方。
- Android TypeScript 與 256 項 Jest 通過。[測試 APK](artifacts/BFCam-2.0.1-26-portrait-tools-qa-arm64.apk) 通過簽章驗證並安裝於 I2501。裝置停在系統層，實機畫面待驗收。未產出 AAB。

## 2026-12-10 相機工具顯示與姿勢鎖定

- 主要 OVL-001／004、CMP-008，相關 CMP-007、CAM-003／006。選換姿勢更新參考輪廓並保持鎖定，手動點調整才展開工具。
- CAM-006／008 的 Android 轉場只淡入淡出面板內容及按鈕文字，避免取景區跟著重排。
- 雙版 TypeScript 與 256 項 Jest 通過。
- [測試 APK](artifacts/BFCam-2.0.1-26-camera-stable-qa-arm64.apk) 已通過 Release 簽章並安裝於 I2501。未產出 AAB。
- 實機確認工具面板能切換與收合，手動選姿勢後輪廓保持鎖定，仍可手動調整。偶發破圖尚待目視驗收。

## 2026-12-10 相機面板與轉場

- 主要 CAM-006／008，相關 CMP-001／002／008、OVL-004、EDT-002。統一相機面板標題與收合入口，情境、濾鏡分類與智慧構圖步驟加入轉場。
- 雙版 TypeScript 與 256 項 Jest 通過。[測試 APK](artifacts/BFCam-2.0.1-26-camera-panel-motion-qa-arm64.apk) 已通過 Release 簽章並安裝、啟動於 I2501。未產出 AAB。
- Android 實機確認濾鏡、構圖、輪廓及顯示面板可依序切換和收合，情境的姿勢清單能返回總覽。

## 2026-12-10 情境面板

- 主要 CMP-001、CAM-006，相關 CMP-002／008、OVL-004、EDT-002。「依情境挑姿勢」提供縮圖及返回操作，「快速套用」以卡片顯示預設與濾鏡。
- 雙版 TypeScript 與 254 項 Jest 通過。新 [測試 APK](artifacts/BFCam-2.0.1-26-scenario-panel-qa-arm64.apk) 已通過 Release 簽章並安裝於 I2501。手機鎖定，實機操作待驗收。未產出 AAB。

## 2026-12-10 簡化錄影返回拍照

- 主要 CAM-009，相關 CAM-003／006、OVL-001。影片停止後，儲存成功或失敗皆回到拍照並短暫提示。錄影期間隱藏拍照模式入口，「調整輪廓」保留文字。
- 雙版 TypeScript 與 254 項 Jest 通過，包含儲存失敗後可開始下一段的程式測試。
- [測試 APK](artifacts/BFCam-2.0.1-26-video-simple-qa-arm64.apk) 已通過 Release 簽章並安裝、啟動於 I2501。完整錄影與儲存流程尚待實拍。未產出 AAB。

## 2026-12-10 快速上手與構圖反轉

- 主要 SYS-003、CMP-002、CAM-006，相關 CAM-003／008、OVL-003。更新快門與輪廓教學，可從「顯示」重看。構圖反轉可查看原方向／已反轉，顯示表單以圖示與目前值呈現，橫拍採雙欄。
- 雙版 TypeScript 與 253 項 Jest 通過。Release 建置與簽章驗證通過。[測試 APK](artifacts/BFCam-2.0.1-26-camera-form-guide-qa-arm64.apk) 已安裝並啟動於 I2501。未產出 AAB。
- 實機確認橫拍可切換並還原構圖方向，也可從雙欄「顯示」開啟「快速上手」並完成四個步驟。

## 2026-12-10 相機工具圖示與選取狀態

- 主要 CAM-006／008，相關 CAM-003、CMP-008、OVL-001／003。相機主要按鈕預設圖示，選取時高亮並展開文字，收合時還原。輪廓單次操作短暫顯示文字。
- 程式檢查：雙版 TypeScript 與 253 項 Jest 通過。
- APK：[BFCam-2.0.1-26-camera-icon-controls-qa-arm64.apk](artifacts/BFCam-2.0.1-26-camera-icon-controls-qa-arm64.apk)。Release 建置與簽章驗證通過，已安裝於 I2501。未產出 AAB。
- 實機：直拍與橫拍確認濾鏡工具開關，直拍畫面確認選取後高亮和中文標籤，收起後工具恢復原尺寸。
- CAM-003／006：自動快門開關保留常駐文字。雙版 TypeScript 與 253 項 Jest 通過，包含關閉時仍顯示名稱。[更新測試 APK](artifacts/BFCam-2.0.1-26-auto-shutter-label-qa-arm64.apk) 通過簽章並已安裝於 I2501。

## 2026-12-10 快門與輪廓工具同步

- 主要 CAM-003／006／009、OVL-001／003，相關 CAM-008、CMP-007／008、OVL-002。直拍短按拍照、長按錄影，自動快門與調整輪廓位於上方。直拍輪廓工具展開在入口下方，橫拍直接替換側欄。跟隨縮放放在調整工具內，並遵循減少動態效果設定。
- 程式檢查：雙版 TypeScript 與 253 項 Jest 通過。
- APK：[BFCam-2.0.1-26-camera-controls-parity-qa-arm64.apk](artifacts/BFCam-2.0.1-26-camera-controls-parity-qa-arm64.apk)。Release 建置與簽章驗證通過。已覆蓋安裝於 I2501。未產出 AAB。
- 實機確認直拍工具在入口下方、橫拍切換側欄、選單可還原，並確認「顯示」已移除旋轉與重設。長按錄影的完整實拍與儲存待驗收。

## 2026-12-10 取景濾鏡縮圖

- 主要 EDT-002，相關 CAM-001／006。打開濾鏡時從相機取景擷取影格，用於各濾鏡的縮圖。
- 程式檢查：Android TypeScript 與 250 項 Jest 通過。
- APK：[BFCam-2.0.1-26-filter-thumbnails-qa-arm64.apk](artifacts/BFCam-2.0.1-26-filter-thumbnails-qa-arm64.apk)。Release 建置及簽章通過，已安裝於 I2501。未產出 AAB。
- 實機：直拍與橫拍的濾鏡面板均顯示取景縮圖，可選取清透濾鏡並繼續顯示縮圖。

## 2026-12-10 直拍取景與即時濾鏡

- 主要 CAM-006、EDT-002，相關 CAM-001／003。直拍取景依底部工具區實際高度保留空間，濾鏡直接套用至 CameraX 的取景紋理。
- 程式檢查：雙版 TypeScript 與 250 項 Jest 通過。
- APK：[BFCam-2.0.1-26-portrait-filter-qa-arm64.apk](artifacts/BFCam-2.0.1-26-portrait-filter-qa-arm64.apk)。Release 建置及簽章通過，已安裝並啟動於 I2501。未產出 AAB。
- 實機：直拍選擇「黑白」、橫拍選擇「柔霧黑白」，取景立即套色。直拍面板打開時仍可看到黑白預覽，收起後效果保留，取景抽樣的 RGB 三通道一致。

## 2026-12-10 橫拍智慧構圖評分與姿勢

- 主要 CMP-007／008、OVL-004，相關 CMP-002、CAM-006。評分卡獨立於中央面板，構圖線恢復原開關。選定有姿勢建議的構圖後直接挑姿勢，移除「只用構圖線」選項。
- 程式檢查：雙版 TypeScript 與 250 項 Jest 通過。
- Android I2501 已確認橫拍選定構圖後會進入姿勢清單，沒有「只用構圖線」，選好姿勢返回取景後評分卡仍顯示。

## 2026-12-10 橫拍輪廓工具列與濾鏡強度

- 主要 OVL-001／003、EDT-002，相關 OVL-002、CAM-006／008。有姿勢輪廓時在上方顯示調整入口，自動快門顯示時兩者並排。調整工具暫時替換側邊工具列，濾鏡強度固定在清單下方。
- 程式檢查：雙版 TypeScript 與 250 項 Jest 通過。
- APK：[BFCam-2.0.1-26-pose-menu-qa-arm64.apk](artifacts/BFCam-2.0.1-26-pose-menu-qa-arm64.apk)。Release 建置與簽章驗證通過，已安裝並啟動於 I2501。未產出 AAB。
- Android I2501：確認上方「調整輪廓」與「自動快門」並排，進入調整後切換側邊工具，完成後恢復。自然濾鏡強度滑桿實測可從 25% 調到 75%。

## 2026-12-10 橫拍固定控制

- 主要 CAM-006／008、CMP-002，相關 CAM-001／003、CMP-008。點取景保留對焦，面板從側邊工具開啟；構圖線常駐。
- 程式檢查：雙版 TypeScript 與 250 項 Jest 通過。Release 並存測試 APK 通過簽章，已覆蓋安裝並啟動於 I2501。未產出 AAB。
- 實機確認橫拍翻轉鏡頭在快門下方，自動快門位於推薦面板上方，點取景不開啟中央面板，並可在「顯示」找到相簿與錄影。

## 2026-12-10 Android 橫拍智慧構圖分步

- 主要 CMP-008、OVL-004，相關 CAM-006／008。橫拍先確認構圖，再選姿勢或只用構圖線。空景提供置中備選，可以先放姿勢輪廓。直拍流程沿用原行為。
- 程式檢查：Android TypeScript 與 250 項 Jest 通過。
- APK：[BFCam-2.0.1-26-landscape-pose-qa-arm64.apk](artifacts/BFCam-2.0.1-26-landscape-pose-qa-arm64.apk)。Release 簽章驗證通過，套件 `com.bfcam.compositionqa`。已覆蓋安裝到 I2501。已在 I2501 重現推薦表單壓縮成一條線，修正橫向捲動區高度後驗證可開啟構圖清單、選定構圖、進入姿勢清單，並透過「只用構圖線」返回取景。未產出 AAB。

## 2026-12-10 iOS 橫拍介面同步至 Android

- 主要 CAM-006／008，相關 CAM-001、CMP-008、EDT-002、OVL-004。Android 橫拍預設收起中央面板，手機頂部側放工具，充電孔側放快門與上方閃光燈，倍率位於畫面底部。直拍採原介面。
- 程式檢查：Android TypeScript 與 249 項 Jest 通過，包含橫拍工具及濾鏡面板。
- APK：[BFCam-2.0.1-26-landscape-qa-arm64.apk](artifacts/BFCam-2.0.1-26-landscape-qa-arm64.apk)。Release 建置與簽章通過，套件 `com.bfcam.compositionqa`。SHA-256 `48fa9ce938660629409163e3b1c38c989056491cafa9556c508b4316bbf0e5e3`。未產出 AAB。
- Android I2501：安裝並啟動成功。以系統旋轉測試直拍和左右橫向，確認快門、閃光燈、工具與倍率的位置，左右橫向皆可開關濾鏡面板，快門位置固定。測試後恢復手機原旋轉設定。橫拍成片方向仍待實拍確認。

## 2026-12-10 左右構圖實機測試包

- 主要 CMP-003，相關 CMP-002、CMP-010。
- 程式檢查：構圖推薦、推薦面板與即時構圖共 23 項測試通過。
- APK：[BFCam-2.0.1-26-composition-device-test-arm64.apk](artifacts/BFCam-2.0.1-26-composition-device-test-arm64.apk)。Release 建置與 APK v2 簽章驗證通過，套件 `com.bfcam`、版本 2.0.1（26）、ABI `arm64-v8a`。SHA-256 `0e5d8380dc8269a396ed575c9e7d8ad5f63b1e080323e4c266a344410628eb13`。
- 實機：ADB 偵測到 Android I2501。因現有 `com.bfcam` 與本機 APK 簽章不同，改用並存套件 `com.bfcam.compositionqa`。並存 APK 通過簽章驗證，已安裝、冷啟動並確認原套件仍在。左右推薦、選定後方向固定與單一視線留白待取景確認。
- 並存 APK：[BFCam-2.0.1-26-composition-qa-arm64.apk](artifacts/BFCam-2.0.1-26-composition-qa-arm64.apk)。SHA-256 `ac25988e73c80ea64bba0a1ed622866e25a38e6d4ea50a6e046a1d3a758c54a7`。
- 未產出 AAB，未上傳 Google Play。

## 2026-12-09：Android 2.0.1（26）餐盤構圖

- CMP-006、REL-002、REL-003，相關 CAM-006、CAM-007。單盤放大置中，一盤一杯凸顯主餐。三盤兩杯的推薦改為主餐居中，另提供斜向錯落。
- 程式及產物檢查：兩版 TypeScript、42 組／242 項 Jest、`:app:bundleRelease`、Release Lint、bundletool 驗證與既有上傳憑證比對通過。確認套件識別、版本碼 26、結帳權限與內嵌餐盤構圖程式。
- AAB：`artifacts/BFCam-2.0.1-26-upload.aab`，210,485,369 bytes，SHA-256 `273cf22b6f871c01e273750497620d4309c66577e4be665129717baeddd025ae`。APK 未產出。
- Google Play：已上傳至正式版軌道，發布總覽顯示 2.0.1（26）全面推出的變更正在審查。
- 實機驗收：Android 正式建置尚未另行安裝測試。

## 2026-12-07：Android 2.0.1（22）正式上傳 AAB

- REL-002、REL-003，相關 PRO-001／002／005。版本名稱沿用 2.0.1，版本碼升為 22。
- 程式與產物檢查：`:app:bundleRelease`、bundletool 結構、版本、Google Play 結帳權限及 888 個項目的既有上傳簽章均通過。額度服務網址已在封裝 DEX 中確認。
- AAB：`artifacts/BFCam-2.0.1-22-upload.aab`，214,959,573 bytes，SHA-256 `23ebd6f4fead7f93c1f2567a0be45c38efd88ac75dbcca051f4eb407e6478db7`。APK 未產出，尚未上傳 Google Play。
- 實機驗收：結帳與測試碼兌換待驗收。

## 2026-12-07：Android 2.0.1（21）正式上傳 AAB

- REL-002、REL-003，相關 PRO-001／002。Google Play Console 顯示正式版 2.0.0 已使用版本碼 20，因此新版 2.0.1 使用 21。
- 程式與產物檢查：`:app:bundleRelease`、bundletool 結構及 888 個項目的既有上傳簽章驗證通過。版本為 `com.bfcam`、`2.0.1`（21），確認含 Google Play 結帳權限與正式版旗標。重建時帶入額度服務網址，且確認網址存在於 AAB 的 DEX，支援顯示測試碼兌換入口。
- AAB：`artifacts/BFCam-2.0.1-21-upload.aab`，214,959,574 bytes，SHA-256 `3c80dd01e740ddec4e87112d99e48114fd46966abec1ca32be68df73fa3ce3da`。APK 未產出，尚未上傳 Google Play 或進行實機結帳驗收。

## 2026-12-04：相機工具列等寬測試 APK

- CAM-006、OVL-001、OVL-003，相關 REL-001、REL-003。Android 工具列及調整輪廓按鈕各列等寬，保留橫向捲動。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-balanced-dock-arm64.apk`，114,914,051 bytes，SHA-256 `e43ea348dcb3a418a001b3f402644e6b77a4e29ee541babe160ae131603b0c99`。
- 與上一版測試簽章相同，16 KB ZIP 對齊與 Hermes bundle 驗證通過。Android 排版待實機驗收，未產出 AAB。

## 2026-12-04：相機與拍後流程測試 APK

- CAM-006、CAM-010、CMP-007、EDT-001、OUT-001，相關 REL-001、REL-003。Android 底列提供相簿、快門和翻轉，拍照與錄影入口在取景上方。拍後工具預設收合，儲存失敗可重試。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-photo-workflow-arm64.apk`，114,913,887 bytes，SHA-256 `15e83ec78973c150b987fb5d80a45f21a54189cb0bf56ecf0adb376c9aafd907`。
- 已核對與前版相同的測試簽章、ARM64、16 KB ZIP 對齊、原生相簿模組及內嵌 Hermes bundle。實機待驗收，未產出 AAB。
- 實機驗收包含收合工具時的相機捷徑與倍率、開啟和取消相簿、從相簿匯入後另存副本、拍照後直接儲存、切換前後鏡頭、錄影入口與自動快門倒數。

## 2026-12-04：相機主畫面捷徑測試 APK

- CAM-006、CAM-008，相關 CAM-004、EDT-002、REL-001、REL-003。Android 工具預設收合，取景時可直接開啟智慧構圖、濾鏡和倍率。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-camera-shortcuts-arm64.apk`，114,909,771 bytes，SHA-256 `3a8313e3ad642fafa67d96b2aec409faf0ec64cc4c7ce60f91e813fdb22121d9`。
- 已驗證測試簽章與上一版相同、16 KB ZIP 對齊及 Hermes bundle 一致。實機待驗收，未產出 AAB。

## 2026-12-04：自動快門倒數測試 APK

- 主要 CAM-003、CMP-007，相關 CAM-006、CMP-013、REL-001、REL-003。Android 達標後顯示 3 秒倒數；倒數結束時依符合條件的新影格拍攝。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-auto-shutter-countdown-arm64.apk`，114,909,075 bytes，SHA-256 `fd074c7d24d42162f2a1a7f6cc3cf05e803bb924c45d744aafea346ed8d3b15f`。
- 已驗證與上一版相同的測試簽章、16 KB ZIP 對齊及內嵌 Hermes bundle。實機待驗收，未產出 AAB。

## 2026-12-04：開啟自動快門時完成輪廓調整

- 主要 CAM-003、OVL-001，相關 CAM-006、CMP-013、REL-001、REL-003。Android 在輪廓調整中開啟自動快門時會先鎖定輪廓，再以新追蹤影格判斷。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-auto-shutter-lock-arm64.apk`，114,907,771 bytes，SHA-256 `61fce1c847478df07cb169ab649e55c15050f59198169a8a5a00588d73ed8368`。
- 已核對與前版相同的測試簽章、16 KB ZIP 對齊與內嵌 Hermes bundle。可覆蓋上一版測試 APK，實機待驗收，未產出 AAB。

## 2026-12-04：自動快門觸發修正版 APK

- 主要 CAM-003、CMP-013，相關 CAM-006、CMP-007、REL-001、REL-003。收到新的人臉追蹤樣本時即判斷自動快門，並顯示等待或暫停原因。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-auto-shutter-fix-arm64.apk`，114,909,103 bytes，SHA-256 `a320ad37f0437714b8699600c21f3165e0cc92379051ed623ed4670fca769a94`。
- 與上一版測試憑證一致，16 KB ZIP 對齊及內嵌 Hermes bundle 驗證通過。Android 修正版實機待驗收，AAB 未產出。

## 2026-12-04：獨立自動快門測試 APK

- REL-001、REL-003，相關 CAM-003、CAM-006、CMP-007、CMP-013。測試版包含預設關閉的自動快門開關。完成輪廓調整後仍可手動拍攝。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-auto-shutter-arm64.apk`，114,908,751 bytes，SHA-256 `4edd64edb67afbefceb916619fab9570936b91d1ab2fb30f0034757f8e36e98e`。
- 已核對測試簽章、ARM64、16 KB ZIP 對齊及內嵌 Hermes bundle，可覆蓋上一版測試 APK。實機待驗收，AAB 未產出。

## 2026-12-04：濾鏡縮圖左對齊測試 APK

- REL-001、REL-003，相關 EDT-002、CAM-006。Android 拍照濾鏡縮圖改從面板左側排列，保留橫向滑動停靠及點選。
- APK 為 `artifacts/BFCam-Android-1.1.8-18-filter-left-arm64.apk`，114,905,783 bytes，SHA-256 `9c7a30974a586284ad757184e07fa864676001c9d98537de23dc8eca5389dec7`。
- 已核對套件、相同測試簽章、16 KB ZIP 對齊及 Hermes bundle。可覆蓋上一版測試 APK，尚待實機畫面驗收，未產出 AAB。

## 2026-12-04：濾鏡排版與箭頭修正版 APK

- REL-001、REL-003，相關 CAM-008、EDT-002、CAM-006。以相同套件 ID、版本、ARM64 變體及測試憑證重新建置，可覆蓋上一版安裝。
- 產物為 `artifacts/BFCam-Android-1.1.8-18-filter-layout-arrow-arm64.apk`，共 114,905,919 bytes，SHA-256 `5fd62b0f322f913d1ca359929a2760b896d419f3cbba6c04ea72b43fcf33cc7c`。
- 簽章、16 KB ZIP 對齊及內嵌 Hermes bundle 已核對。Android 修正版實機尚未驗收，本次未產出 AAB。

## 2026-12-04：拍照滑桿與上箭頭測試 APK

- REL-001、REL-003，相關 EDT-002、CAM-006、CAM-008。以暫存測試變體建置 `artifacts/BFCam-Android-1.1.8-18-camera-test-arm64.apk`，包含拍照濾鏡強度滑桿與收合後的上箭頭列。
- 裝置顯示為「BFCam 測試版」，套件 `com.bfcam.localtest`，版本 `1.1.8`（18），`arm64-v8a`，最低 Android API 24。使用獨立的本機測試憑證，可與正式版並存。
- APK 共 114,906,719 bytes，SHA-256 `26dcd97e92826caa7f37c44e01233110c947ef982b441660c6c0a5c16865a3bb`。簽章 v2、16 KB ZIP 對齊及內嵌 Hermes bundle 與本次建置一致性均已核對。
- Android 仍待實機操作驗收，本次未產出 AAB。
## 2026-12-03：自動快門開關與編輯工具 1.1.8（18）

- REL-001～REL-003，相關 CAM-003、CAM-006、CAM-008、EDT-001～004。包含 Android 智慧構圖自動快門開關、相機即時濾鏡、工具列收合與編輯介面調整。
- APK：`artifacts/BFCam-1.1.8-18-auto-shutter-controls.apk`，309,366,995 bytes，SHA-256 `b55098a1be54216f248562c755b1326c0064e6fd3d70dab60272975db9c8e654`。
- AAB：`artifacts/BFCam-1.1.8-18-auto-shutter-controls.aab`，214,951,926 bytes，SHA-256 `7d19418fd1fd07e3064ea2f17c77b05987425baecaba17c6a5ebb13a7dc1d304`。
- Release 建置及 Lint 通過。兩包均為 `com.bfcam` 1.1.8（18），含四種 ABI，內嵌 Hermes bundle 與本次建置產物一致。APK 的 v2 簽章與 16 KB ZIP 對齊通過。AAB 的 bundletool 結構和 888 項內容簽章通過，兩包憑證均符合既有上傳憑證。
- 實機安裝、取景效果與 Google Play 上傳尚未執行。

## 2026-12-03：推薦姿勢修正版 APK 1.1.8（18）

- REL-001、REL-003，相關 CMP-014、CMP-008、OVL-001。重新建置含推薦姿勢修正的 Release APK。
- APK 為 `artifacts/BFCam-1.1.8-18-recommended-poses.apk`，309,355,355 bytes，SHA-256 `06d1484712db09b6a56272ac3b0dce84068ecf5a13d4866958a759806ab3ad8e`。
- 已驗證版本、既有上傳憑證的 v2 簽章、四種 ABI、16 KB ZIP 對齊與包含修正的 Hermes bundle。實機尚未驗收。

## 2026-12-03：版本 1.1.8（18）

- REL-001～REL-003，相關 SYS-003。從目前原生 Android 原始碼重新建置兩個 Release 檔，內含首次開啟半透明導覽。
- APK 為 `artifacts/BFCam-1.1.8-18-release.apk`，309,354,763 bytes，SHA-256 `de18180f03509088de092422e144987524299623203ce67f756a4dff0de0d0fa`。
- AAB 為 `artifacts/BFCam-1.1.8-18-upload.aab`，214,943,389 bytes，SHA-256 `eede0ce311f1c8204bfeaa0dcbf212a9f3d98294435a8cf80f4303ea35945a20`。
- 兩包均核對為 `com.bfcam`、1.1.8（18），使用同一既有上傳憑證。APK v2 簽章、四種 ABI 與 16 KB ZIP 對齊通過。AAB 通過 bundletool 結構檢查及 888 個內容項目的簽章驗證。兩包內嵌的 Hermes bundle 均與本次 Release 建置逐位元組一致。
- 實機安裝與 Google Play 上傳尚未執行。

## 2026-12-03：首幀無人仍持續評分測試 APK

- REL-001、REL-003，相關 CMP-007、CMP-013。沿用 1.1.7（17）原生包並更新 Hermes bundle。首次未辨識到人臉或人體時仍繼續取樣，等單人人臉入鏡後評分。
- APK 為 `artifacts/BFCam-1.1.7-17-late-face.apk`，311,060,613 bytes。SHA-256 為 `87d42b9c05eb57aecc63736f18bd648b2398747de5da6657ae3fee4e3c836570`。
- 已驗證版本、四種 ABI、原上傳憑證的 v2／v3 簽章及 16 KB ZIP 對齊。實機尚未驗收。

## 2026-12-03：人臉評分恢復測試 APK

- REL-001、REL-003，相關 CMP-007、CMP-013。沿用 1.1.7（17）原生 APK 並更新 Hermes bundle。人臉未入鏡時保留分數卡，首次只辨識到骨架時繼續等候人臉。
- APK 為 `artifacts/BFCam-1.1.7-17-face-score.apk`，311,060,613 bytes。SHA-256 為 `48a04507b390fe830cc760b83f922fce4900d3cf50600796949ec2344eb4b38f`。
- 版本、四種 ABI、原上傳憑證的 v2／v3 簽章及 16 KB ZIP 對齊已驗證。實機尚未驗收。

## 2026-12-03：完成姿勢調整後自動快門測試 APK

- REL-001、REL-003，相關 CAM-003、CMP-007、OVL-001。沿用 1.1.7（17）原生包，更新 Hermes bundle。選姿勢後直接進入調整，完成調整後等待新的有效評分達 80 分，再自動拍一次。
- APK 為 `artifacts/BFCam-1.1.7-17-pose-flow.apk`，311,060,613 bytes。SHA-256 為 `b1fca0d443be61a8a2265f256bd21e131f798cd6ef5138855a22d80aa2dbd32c`。
- 已核對版本、四種 ABI、原上傳憑證的 v2／v3 簽章及 16 KB ZIP 對齊。實機尚未驗收。

## 2026-12-03：智慧構圖修正測試 APK

- REL-001、REL-003，相關 CAM-003、CMP-007、CMP-008、OVL-001。沿用 1.1.7（17）原生 APK，替換含輪廓調整及 80 分自動快門的 Hermes bundle，並用既有上傳憑證簽署。
- APK 為 `artifacts/BFCam-1.1.7-17-smart-composition.apk`，311,060,613 bytes。SHA-256 為 `7fb666f780f4e357e5af6dc9eef5cb04c365de2df6e17f6fea4113a412d8815b`。
- 已核對套件 `com.bfcam`、版本 1.1.7（17）、四種 ABI、v2／v3 簽章及 16 KB ZIP 對齊。手機安裝與實拍尚未驗收。

## 2026-12-03：版本 1.1.7（17）手機測試 APK

- REL-001、REL-003，相關 CAM-003、REL-002：從本機 `BFCam-1.1.7-auto-shutter-upload.aab` 使用 bundletool 產生通用 APK，沿用既有上傳憑證。
- APK 為 `artifacts/BFCam-1.1.7-17-release.apk`，309,417,918 bytes。SHA-256 為 `f7ef0f903ed2e6e426acae0b63c059bc9b9b6d2c1412c8d394890b1726e74c61`。
- 已核對套件 `com.bfcam`、版本 1.1.7（17）、四種 ABI、v2／v3 簽章與 16 KB ZIP 對齊，並確認內含 Android 自動快門字串。手機安裝與實拍尚待驗收。

## 2026-12-01：版本 1.1.6（16）

- PRO-002、REL-002：接入 Android 的 RevenueCat Google Play 公開 SDK Key，升版為 1.1.6（16）。
- REL-002、REL-003：正式 AAB 為 `artifacts/BFCam-1.1.6-upload.aab`，214,936,432 bytes，SHA-256 `494adcd8d4a09e31efcf506f8b79bbe66181282a2cc472eadf2bb7406b46cc84`。
- TypeScript、付款及額度 15 項測試、發行版 Lint、bundletool、888 項內容簽章及 R8 保留驗證通過。已核對套件版本、非偵錯及 App 內公開 SDK Key。
- RevenueCat 的 Google Play 憑證三項驗證通過，三個 Google Play 商品已綁定 `bfcam_pro` 權限，Monthly、Annual、Lifetime 的套件與商品配對已核對。
- 2026-12-02 10:43（台灣時間），RevenueCat 顯示已收到 Google Play RTDN 通知。實際購買、退款撤銷及恢復購買仍待裝置驗收。

## 2026-12-01：版本 1.1.5（15）

- REL-002：Android 版本由 1.1.4（14）升為 1.1.5（15）。
- OVL-004、OVL-007：加入六款透明背景的紅色男生姿勢輪廓，附綠色提示線。
- REL-002、REL-003：正式 AAB 為 `artifacts/BFCam-1.1.5-upload.aab`，214,936,597 bytes，SHA-256 `a7399f70d4e118ec3e6c190d0c6a6b850aae53f1fa4931ef7346c4b3628786dd`。
- `bundleRelease`、發行版 Lint、bundletool 結構檢查與 888 個內容項目的上傳憑證簽章驗證通過。套件 ID 為 `com.bfcam`，並確認 R8 保留 236 張姿勢圖（含本次新增六張）及 7 個 ML Kit 註冊元件。
- 尚未建置 APK、實機驗收或上傳 Google Play。

## 2026-11-23：版本 1.1.3（13）

- REL-002：版本由本機原已暫存的 `1.1.2`（12）升為 `1.1.3`（13）。
- 包含 CMP-006、CMP-012、CMP-013 與 CAM-009：美食自動角度、從影像產生骨架與物件邊界、構圖提示穩定判定及錄影引導。
- 程式檢查：TypeScript、相關 ESLint 與 36 組共 204 項測試通過。
- Pixel 8 模擬器（debug APK）：平拍、斜拍和俯拍自動切換，室內場景退回參考線，錄影中關閉引導，停止後儲存含視訊與音訊軌的 720p MP4，再切回拍照。
- REL-001、REL-002、REL-003：正式 APK 與 AAB 從本機 main 的 `0319ca5` 建置，均核對為 `com.bfcam`、`1.1.3`（13）且符合既有上傳憑證。AAB 通過 bundletool、854 個內容項目簽章與 R8 保留檢查。
- APK：`artifacts/BFCam-1.1.3-release.apk`，304,261,626 bytes，SHA-256 `751a533c43b39ac168cbfb898c36c7d22f9d1996ec42976b320d172f510361ea`。
- AAB：`artifacts/BFCam-1.1.3-upload.aab`，209,918,377 bytes，SHA-256 `1444d9a4944f9055e47bdbf013d76870c514a920b598bf2b9bff88e5e0d11012`。尚未上傳 Google Play。
- Android 實機、iOS 建置與實機尚未驗收。

## 2026-11-17：版本設定 1.1.0（11）

- REL-002：Android versionName 改為 `1.1.0`，versionCode 改為 `11`。
- 本次僅更新版本設定並核對數值，尚未重新建置 APK／AAB、安裝或上傳；既有產物保留原版本。

## 2026-11-12：英文、日文、韓文

- AAB：`artifacts/BFCam-1.0.7-multilingual-upload.aab`，versionName `1.0.7`，versionCode `8`，210,977,753 bytes。
- 包含三語介面與繁體中文預設、原有審查存取；沿用上傳金鑰與 R8 最佳化。
- 混淆對照檔：`artifacts/BFCam-1.0.7-mapping.txt`；驗證摘要：`artifacts/BFCam-1.0.7-validation.json`。
- Release 建置、bundletool 結構、844 個內容項目的簽章與既有上傳憑證比對通過；192 張姿勢圖片與 7 個 ML Kit 反射入口保留檢查通過。
- SHA-256：`268cbba14fba524f5100fe95534bad771a31d5ebef23b8c8ae55e5daa44c6415`。
- 尚未手機實測，未上傳 Google Play、送審或發布。

## 2026-11-10：審查存取與中文名稱

- 新 AAB：`artifacts/BFCam-1.0.6-review-access-upload.aab`；手機 APK：`artifacts/BFCam-1.0.6-review-access.apk`；混淆對照檔：`artifacts/BFCam-1.0.6-mapping.txt`。
- Android 安裝包已驗證顯示名稱為 `BFCam-男友相機`。iOS 顯示名稱、啟動畫面與權限說明同步修改，但本 Windows 環境未建置 iOS。
- 使用者授權新增 Google Play 審查存取：方案面板 → `Store review access` → 輸入私下提供的代碼 → `Enable review access`。不限次數、不過期、重啟保留，可停用；與 RevenueCat／商店購買資格分開，不模擬訂閱或交易。原免費額度紀錄保持不變。
- 原生端只內含代碼 SHA-256 摘要。私有代碼在 `artifacts/BFCam-review-access-private.txt`，英文操作步驟與代碼已填入 Play Console「登入詳細資料」。不要公開代碼或將該檔加入 Git。此為離線審查入口，並非伺服器端防濫用系統。
- 型別檢查、此次修改的 ESLint、4 組／17 項額度、購買與審查存取測試通過；測試包含額度用完後連續 25 次審查輸出不扣次、停用後恢復原限制、重啟重新驗證及儲存失敗不解鎖。
- Release APK／AAB 建置、APK 簽章、bundletool 結構、824 個 AAB 內容項目的簽章、ML Kit 反射入口與 172 張姿勢圖片保留檢查通過。此次審查入口尚未做手機 UI 驗收，不能將單元測試視為實機驗收。
- 本版本未上傳 Google Play；商店圖像與上架流程進度見 `PLAY_CONSOLE_SETUP.md`。

## 2026-11-10：DEX 最佳化版本

- Release 已啟用 R8 程式碼縮減、最佳化、混淆與資源縮減。
- 原生 JNI 邊界的保留規則位於 `android/app/proguard-rules.pro`；React Native 與其他套件仍套用各自的 consumer rules。
- AAB：`artifacts/BFCam-1.0.5-r8-20261110-upload.aab`。
- APK：`artifacts/BFCam-1.0.5-r8-20261110.apk`。
- 混淆對照檔：`artifacts/BFCam-1.0.5-r8-20261110-mapping.txt`。AAB 也內含同一份對照檔，須與此版本一起保存，不能拿其他版本的 mapping 還原錯誤。
- 相較 1.0.4，DEX 由 4 個／34,202,996 bytes 減為 1 個／8,615,440 bytes，減少 74.81%；AAB 由 212,864,154 bytes 減為 210,599,761 bytes。原生函式庫與模型仍占大部分套件大小。
- 保留 ML Kit/Firebase 透過 manifest 反射建立的註冊元件及無參數建構子，避免 R8 full mode 移除建構子後，人臉偵測初始化閃退。
- `assembleRelease`、`bundleRelease`、bundletool 結構驗證及 824 個內容項目的上傳憑證簽章驗證通過。APK v2 簽章驗證通過。
- 獨立 Android 37.1／x86_64／16 KB 模擬器冷啟動、相機預覽、拍照進入編輯頁、套用暖色濾鏡及輸出至 BFCam 相簿通過；未驗收實機辨識品質或商店購買。證據位於 `artifacts/validation/r8-*.xml`、`r8-camera.png`，彙整於 `artifacts/BFCam-1.0.5-r8-20261110.validation.json`。
- 可重跑靜態回歸檢查：`python scripts/verify-r8-release.py --bundle artifacts/BFCam-1.0.5-r8-20261110-upload.aab`。會檢查 7 個 ML Kit 註冊元件的建構子、172 張姿勢圖片、內含程式與混淆對照檔；不取代裝置測試。此檢查已驗證會拒絕缺少反射建構子的失敗版本。
- 本次只產生本機發布檔案，未上傳或送審。

下列舊版檔名、大小與驗證紀錄保留作為歷史參考。

## 已完成

- Release 使用獨立的 Google Play 上傳金鑰，不再使用 debug.keystore。
- 缺少簽署設定、金鑰無法讀取、密碼或別名不正確、憑證過期或使用 Android Debug 憑證時，正式建置會停止。
- Debug 建置仍使用原有測試簽章，不需要正式金鑰。
- 私人簽署檔已排除於 Git，並以 Windows ACL 限制目前使用者存取。
- 已建立的金鑰不得重建／覆寫。初始化腳本會拒絕覆寫任何既有簽署檔。

## 私人檔案：請安全備份

1. `android/signing/bfcam-upload.p12`：加密的私人上傳金鑰。
2. `android/signing.local.properties`：本機簽署設定，包含密碼。

請把兩者備份到自己管理的安全位置。不要放進 Git、聊天、郵件附件或公開下載資料夾。`artifacts/bfcam-upload-certificate.pem` 是公開憑證，可以提供給商店；它不是私人金鑰。

上傳金鑰憑證 SHA-256：

`733831D01BAB718799B3F6C33B2827E0BF9ADE7A1350D015554F5818756532ED`

Google Play 建議採 Play App Signing，讓商店管理實際發給使用者的 App signing key。本機這把是 upload key，商店下載版憑證可能不同。新建 App 可由 Google 產生 App signing key；若其實已有上架版本，必須先確認 Play Console 的既有上傳憑證，不能直接改用新金鑰。

## 建置

在 PowerShell：

```powershell
Set-Location C:\Workspace\BFCam\android
$env:JAVA_HOME = 'C:\Program Files\Android\Android Studio\jbr'
$env:ANDROID_HOME = 'C:\Users\karta\AppData\Local\Android\Sdk'
$env:PATH = 'C:\Program Files\nodejs;' + $env:PATH
.\gradlew.bat :app:bundleRelease --max-workers=2 '-Dorg.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=1024m' --console=plain
```

原始輸出：`android/app/build/outputs/bundle/release/app-release.aab`。
每次上傳新版本前，必須使用比 Play Console 已上傳版本更大的 versionCode。

Google Play 上傳檔：`artifacts/BFCam-1.0.2-upload.aab`（210,537,364 bytes）。
SHA-256：`FABF8C9250C31ABD710AF40D973BE12327079AEA39F45320BD07A3E783A8DE0A`。

直接安裝測試檔：`artifacts/BFCam-1.0.2-release.apk`（304,761,192 bytes）。
SHA-256：`E7AE388BB6CE6D1C2F0FC899D5B7C04817A541F8F038A7A59D381A1558DA5FD5`。

檢查摘要：`artifacts/BFCam-1.0.2-upload.validation.json`。

以 ARM64、Android API 36、繁體中文、420 dpi 的代表規格產生分割 APK 後，bundletool 估計下載大小為 52,365,929 bytes（約 52.4 MB）。此為單一代表規格的估計，不等於每台手機下載大小，也不代表已通過商店上傳驗證。大小檢查用 APK set 使用既有 debug key，只放在 `artifacts/validation`，並非交付的正式上傳 AAB。

CI 可透過 `BFCAM_UPLOAD_STORE_FILE`、`BFCAM_UPLOAD_STORE_TYPE`、`BFCAM_UPLOAD_KEY_ALIAS`、`BFCAM_UPLOAD_STORE_PASSWORD`、`BFCAM_UPLOAD_KEY_PASSWORD` 環境變數提供資料。密碼放 CI 的私密變數，禁止把值寫入指令紀錄。

## 本次驗證

- 缺少設定的負向檢查確實失敗：`android/build/reports/upload-signing-missing-config.log`。
- `bundleRelease` 成功：`android/build/reports/play-upload-bundle-build.log`。
- Google bundletool 1.18.3 結構驗證通過。
- 824 個內容項目逐一通過 JDK JarFile 簽章驗證，且憑證符合公開上傳憑證。
- Release APK 通過 APK Signature Scheme v2 簽章驗證與 16 KB ZIP 對齊檢查。
- AAB 宣告 `PAGE_ALIGNMENT_16K`；56 個 64 位元原生函式庫的 ELF LOAD 區段靜態對齊通過。這不是 16 KB 裝置執行驗收。
- 套件 ID、版本、非 debuggable、ZIP 完整性、內含 JS bundle 與未打包私人簽署檔等檢查通過。
- JDK 的通用 jarsigner 對自簽憑證、無時間戳與 ZIP manifest 順序會顯示警告；逐項 JarFile 簽章驗證通過。這些本機驗證不代替 Play Console 的上傳驗證。

可重跑完整內容簽章驗證：

```powershell
Set-Location C:\Workspace\BFCam
& 'C:\Program Files\Android\Android Studio\jbr\bin\java.exe' scripts/VerifyAndroidBundle.java android/app/build/outputs/bundle/release/app-release.aab artifacts/bfcam-upload-certificate.pem
```

## 下一步

在 Play Console 建立／選擇 App，設定 Play App Signing，將交付 AAB 上傳至內部測試軌道。本次只產生本機上傳包，沒有上傳、送審或發布。

使用者已確認 Android 實機驗收完成；本次簽章與版本號改變後，仍需從 Play 測試軌道安裝驗證。商店版與先前的 debug 測試 APK 簽章不同，不能直接覆蓋安裝；移除舊測試版前先保存未完成的編輯。

目前 RevenueCat 公開金鑰、商店商品、正式條款與隱私政策網址仍未設定，不能把這份上傳包視為已可正式收款的版本。

官方文件：

- https://developer.android.com/studio/publish/app-signing
- https://developer.android.com/tools/bundletool
- https://developer.android.com/guide/practices/page-sizes

## 2026-12-08 Android 2.0.1（25）姿勢線稿

- 主要 OVL-004、REL-002。相關 OVL-007、POS-001／002、REL-003。替換 236 張參考姿勢圖與 38 張內建人物或寵物姿勢圖，沿用原姿勢 ID。
- 程式檢查：TypeScript 與 Jest 42 組、239 項通過。Metro 已封裝 274 張姿勢素材。
- 產物驗證：AAB 已簽署，bundletool 驗證通過，含 274 張姿勢素材。SHA-256 `0437c8b7614107e9e651bd5ba7a0346d281d84c8469b9b258fa5f9ce094e70df`。Google Play 尚未上傳，尚未實機驗收。

- Google Play 正式版（2026-12-09）已上傳 2.0.1（25），提交全面推出，目前 Play Console 正在執行快速檢查。尚未確認公開上架。

## 2026-12-14 照片輸出與影片儲存測試版

- 主要 PRO-001、CAM-009、OUT-001。相關 CAM-010／011、EDT-001、OUT-002、PRO-002。
- 程式檢查：TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。
- 產物：`BFCam-2.0.2-29-output-recovery-qa-arm64.apk`。已驗證 QA 套件名稱、版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式。SHA-256 `9c914d6d000f8ca0a323dfb8d836bbf913c763a537b0be062c717c11fa8b77f8`。
- 實機：APK 已安裝並啟動。照片重複匯入計次、影片失敗重試及遙控倒數操作待驗。未產出 AAB。

## 2026-12-14 雙平台操作一致化測試版

- 主要 EDT-001、OUT-001、CAM-009。相關 CAM-007、OUT-002、PRO-001。
- 程式檢查：TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。
- 產物：`BFCam-2.0.2-29-platform-parity-qa-arm64.apk`。簽章、版本、16 KB ZIP 對齊、ARM64 和內嵌程式檢查通過。SHA-256 `400b9805347816353da7ef2b884115161fbf34d0b672642b7835d712944d3601`。
- 已安裝於 Android 測試機並確認 Activity 在前景。實際錄製 1080p／720p、核對儲存與分享檔案尺寸仍待驗。未產出 AAB。

## 2026-12-14 單列修容工具測試版

- 主要 EDT-001、EDT-009。相關 EDT-005～008、EDT-010。
- 程式檢查：TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。
- 產物：`BFCam-2.0.2-29-retouch-row-qa-arm64.apk`。版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `1a6befef932862baeb240bbe41b7dff843ddd5eb24c13bc5e02b5bc196850126`。
- 已安裝於 Android 手機並確認 BFCam 在前景。修容列滑動、窄螢幕預覽及筆刷操作待實機驗收。未產出 AAB。

## 2026-12-14 編輯表單測試版

- 主要 EDT-001～004、EDT-010。TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。
- 產物：`BFCam-2.0.2-29-editor-panels-qa-arm64.apk`。套件、版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `3d31984a77d52bd40a13561703e11c777c3760bba1485c2b1bc936c51f595d85`。
- 已安裝於 Android 手機並確認 App 在前景。濾鏡強度、比例表單與拉長重設的實機操作待驗。未產出 AAB。

## 2026-12-14 遠端掃碼畫面測試版

- 主要 CAM-011，相關 CAM-006、SYS-001。TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。掃描回歸涵蓋短橫向取景和四側安全區。
- 產物：`BFCam-2.0.2-29-scan-layout-qa-arm64.apk`。版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `cc342cc6427e0bc5189bc1392c1600ac5bc6d674ea2e9f5fc9ace92918653643`。
- 已安裝於 Android 手機並確認 App 在前景。雙機互掃、橫向與系統大字版面待實機驗收。未產出 AAB。

## 2026-12-14 Android 同步掃描視窗安全區

- 主要 CAM-011，相關 SYS-001。TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。掃描回歸確認視窗內提供安全區，並可按原有左上關閉鈕退出。
- 產物：`BFCam-2.0.2-29-scan-safe-area-qa-arm64.apk`。版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `0f992e93863d4059489b7e7d8384273f8bbf208756aee9ef5ccaa8b59cae0a9a`。
- 已安裝於 Android 手機並確認 App 在前景。新版左上關閉鈕待實機點按驗收。未產出 AAB。

## 2026-12-14 照片編輯工具圖示

- 主要 EDT-001、EDT-009，相關 EDT-002～008、EDT-010、SYS-001。TypeScript、46 組共 262 項 Jest 測試及 Release 建置通過。兩版修容圖示對照一致。
- 產物：`BFCam-2.0.2-29-editor-icons-qa-arm64.apk`。版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `0fdfc3a1165a6a677ca9cea7a24d516c75d548298e49e982bb393ee26e19629f`。
- 已安裝於 Android 手機並確認 App 在前景。編輯工具名稱實機點按待驗。未產出 AAB。

## 2026-12-14 編輯工具列等寬排列

- 主要 EDT-001，相關 EDT-002～004、EDT-009、SYS-001。TypeScript、47 組共 263 項 Jest 測試及 Release 建置通過。新增窄寬兩種工具列的排列回歸。
- 產物：`BFCam-2.0.2-29-even-editor-rails-qa-arm64.apk`。版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式檢查通過。SHA-256 `17f7b1ddbb4384ec71bfa97560ab809931ef88387ace57d932c3adccd79ab58d`。
- 已安裝於 Android 手機並確認 App 在前景。編輯工具列實機各方向排列待驗。未產出 AAB。

## 2026-12-14 濾鏡預覽效能測試版

- 主要 EDT-002、CAM-001，相關 CAM-008、OUT-001。取景濾鏡列停靠後再套用；直接點擊仍立即生效。回歸測試確認拖動經過多項時不會重複套用。
- TypeScript、47 組共 263 項 Jest 測試及 Release 建置通過。測試 APK `BFCam-2.0.3-30-filter-performance-qa-arm64.apk` 的版本、簽章、16 KB ZIP 對齊、ARM64 及內嵌程式驗證通過。SHA-256 `4a04b52938e5c4db7f603b2081c89e5052c9b8d7f0b0ff0a974d1715f47299de`。
- APK 已安裝並啟動於 Android 手機；實際濾鏡取景幀率待量測。此次未產出正式版 AAB。

## Android 2.0.4（33）正式候選包

- REL-002、REL-003，相關 CAM-001／003／011、EDT-002。以 `ac84f48` 與本次版本號設定建置。正式 AAB 核對套件 `com.bfcam`、2.0.4（33）、四種 ABI、Hermes bundle 與 bundletool 結構。926 個項目均符合正式版 30 使用的既有上傳憑證。
- [BFCam-2.0.4-33-upload.aab](artifacts/BFCam-2.0.4-33-upload.aab) SHA-256 `e102219943fa116326b9f2614c0d3cdab51c4d25af428dc843b52edf7cd4e31c`。
- 依發佈順序先留存，尚未上傳至 Google Play。等含本批濾鏡與遠端更新的 iPhone 版本公開上架後再發佈。

## 2026-12-24 Android 2.0.11（70）

REL-001、REL-002、REL-003，相關 OVL-004、OVL-007、CAM-001。以 Gradle 初始化腳本指定版本。Release APK 與 AAB 都含四款新輪廓，APK 簽章、bundletool 與 JAR 簽章核對通過，AAB 憑證與 69 相同。AAB SHA-256 為 `dc5ee9c77a5e5e311c43e220904730de352b3541b106031a829d8368b90d95ca`。

I2501 已覆蓋安裝、核對版號並冷啟動，未逐款實拍驗收。Play 正式版草稿已上傳 AAB 與繁中、英文說明。預覽警告較 69 少支援 131 款裝置，清單比對顯示新增必要功能 android.hardware.camera.any，暫未送審。

## 2026-12-24 Android 2.0.11（71）

REL-001、REL-002、REL-003，相關 CAM-001、CAM-011、OVL-004、OVL-007。依確認移除 70 草稿套件，改送 71。將 android.hardware.camera.any 改為非必要，保留 CAMERA 權限。此設定只影響 Google Play 的硬體篩選，iOS 維持 103。

- 建置與驗證。Release APK 與 AAB 已產出。APK 必要硬體清單和 69 一致，AAB 合併清單確認兩項相機功能皆非必要，含四款新輪廓。APK、AAB 簽章與 bundletool 檢查通過，AAB 上傳憑證與 69 相同。AAB SHA-256 為 `64ea3bcfa3523aa9595cca77f4424252c1127584fa64889a484a14586fba4609`。
- 實機。I2501 從 70 覆蓋安裝至 71，核對版號與啟動成功，未逐款實拍驗收。
- 商店。[Google Play 發布總覽](https://play.google.com/console/u/0/developers/7508203931877511368/app/4975917397274348275/publishing) 的 71（2.0.11）已列入「審查中的變更」。繁中與英文說明，既有指定地區 100% 推出。七種板型停止支援數皆為 0，70 的 131 款裝置警告已消失。送審尚不代表核准上架。

## 2026-12-28 遠端連拍實機包 2.0.11（72）

REL-001、REL-003，相關 CAM-011、OUT-001、PRO-001。macOS 改以本機 android/local.properties 指向 ~/Library/Android/sdk，避免暫存目錄清理造成缺檔。本機路徑不納入 Git。依 Google 官方套件清單驗證並安裝 NDK 27.1.12297006、CMake 3.22.1、Android 37.0 平台、Build Tools 36.0.0 與 37.0.0、Platform Tools。

- 編譯與驗證。獨立 ARM64 編譯連結及 Gradle assembleRelease 通過。使用本機版本覆寫與 -PreactNativeArchitectures=arm64-v8a。APK 簽章與 71 一致，確認內含遠端儲存提示及原生 exportPhotoId。
- 安裝與驗收。ADB 未列出 I2501，待覆蓋安裝及雙機連拍測試。未產出 AAB，未送審。

## 2026-12-28 推薦倍率與遠端連拍 2.0.11（73）

CAM-015、CAM-011，相關 REL-001、REL-003。Gradle assembleRelease 產出 arm64-v8a APK，簽章與 72 一致，確認包內有推薦倍率與遠端存檔。I2501 從 71 覆蓋安裝至 73，啟動及程序確認通過。推薦標示和遠端連拍實拍待驗。未產出 AAB，未送審。

## 2026-12-28 姿勢推薦與遠端拍攝 2.0.11（74）

CAM-016～019、EDT-015，相關 CAM-011、CAM-015、OUT-001、PRO-001、REL-001、REL-003。Gradle Release APK 編譯與簽章驗證通過，已核對五項功能的套件內容。I2501 從 73 覆蓋安裝至 74，啟動及程序確認通過。雙機實拍待驗。未產出 AAB，未送審。

## 2026-12-28 距離提示與遠端取景優化 2.0.11（75）

CAM-016、CAM-011，相關 CAM-017、CAM-019、REL-001、REL-003。Gradle assembleRelease 產出 arm64-v8a APK，已核對程式包更新、版本及簽章與 74 相符。I2501 從 74 覆蓋安裝到 75，冷啟動及程序確認通過。拍攝距離、弱網恢復與預覽流暢度待實測。未產出 AAB，未送審。

## 2026-12-28 光線分析恢復 2.0.11（76）

CAM-012，相關 CAM-013、CAM-014、CAM-016、REL-001、REL-003。Gradle arm64 Release APK 建置與簽章比對通過。I2501 從 75 覆蓋更新至 76，光線提示開關、曝光與補燈設定保留、回前景取景通過。未產出 AAB，未送審。詳見[雙平台 QA 報告](docs/lighting-qa-2026-12-28.md)。

## 2026-12-28 POS-004、CAM-006、REL-001～003 複測

相關 CAM-003、CAM-011、CAM-017、EDT-011、OUT-001。2.0.11（77）為本機 QA 覆寫版號。離線建置使用已安裝的 React Native CLI 產生 autolinking 設定。arm64 APK 與 76 簽章一致，I2501 覆蓋安裝、教學切步及單拍儲存通過。另建四架構 AAB，R8 檢查通過，1,551 筆內容簽章符合既有上傳憑證。未上傳。見[複測報告](docs/qa-retest-2026-12-28.md)。

## 2026-12-28 本機 QA 2.0.11（78）

REL-001～003，相關 CAM-001、003、007、009、013、CMP-007、013、014、EDT-001、004、005、009、016、OUT-001、002、PRO-001、SYS-001。以本機 Gradle 版號覆寫建置，通用 APK、四架構 AAB、R8 及簽章驗證成功。未實機安裝、未上傳。[QA 與產物說明](docs/qa-parity-2026-12-28.md)

## 2026-12-29 Android 2.0.11（78）實機驗收

REL-001、003、CAM-003、009、EDT-001、016、OUT-001。I2501 覆蓋安裝成功。單拍、草稿恢復與音軌檢查完成，1080p 設定輸出 720p 待處理。[單機實測](docs/qa-android-78-2026-12-29.md)

## 2026-12-29 Android 2.0.11（79）錄影解析度複測

CAM-009，相關 CAM-002、007、013、REL-001、003。ARM64 Release APK 通過簽章檢查，I2501 覆蓋安裝後實錄 1080p 並確認音軌。720p 已驗證待錄串流。未建置 AAB，未上傳。[複測報告](docs/qa-android-79-2026-12-29.md)

## 2026-12-29 Android 2.0.11（80）遠端連拍複測

CAM-011、017～019、EDT-014、015、REL-001、003。ARM64 Release APK 簽章驗證及 I2501 覆蓋安裝完成。iPhone 17 遙控長按、定時連拍各 3 張皆入庫。未建置 AAB 或上傳。[驗收報告](docs/qa-remote-2026-12-29.md)
