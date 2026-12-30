# BFCam 體驗額度與 Android 測試碼

PRO-001、PRO-005，相關 PRO-002、PRO-004、OUT-001。

## 部署

在此目錄使用 Wrangler，登入有權管理 Worker 與 D1 的 Cloudflare 帳號。建立 D1 資料庫，將回傳的資料庫 ID 寫入 `wrangler.jsonc` 的 `database_id` 欄位。

```sh
npx wrangler login
npx wrangler d1 create bfcam-android-trial
npx wrangler d1 execute TRIAL_DB --remote --file schema.sql
npx wrangler deploy
npx wrangler secret put BFCAM_TEST_CODE
```

最後一個命令會提示輸入測試碼。使用安全亂數產生至少 24 個字元，例如 `openssl rand -hex 16`，只透過私下管道提供給測試者。更新 Worker 時不必重建資料庫。輪替測試碼會停用舊碼的後續兌換，已解鎖裝置仍保有測試資格。

Android 一般版預設連到正式 Worker。測試其他環境時，可用環境變數或 Gradle 屬性 `BFCAM_ANDROID_TRIAL_API_URL` 指定 Worker 的 HTTPS origin。使用一般版測試扣次與兌換，因為 `closedTesting` 版本會整體免扣次。

## 行為與實機驗收

服務只收到裝置和照片識別的雜湊，以及兌換時輸入的碼。Android 使用系統提供的裝置識別。相同裝置、系統使用者與 App 簽章可取回額度，換裝置或重設手機不保證延續。裝置識別沒有經過 Play Integrity 驗證，適用於一般卸載重裝的額度延續。升級時匯入仍在手機上的使用紀錄，先前已隨卸載刪除的用量無法補回。

首次載入需要連線。成功輸出的用量先寫入本機再同步，網路失敗時可重試讀取紀錄。卸載前若尚未同步成功，後端無法取回該筆本機用量。

1. 使用同簽章的一般版成功輸出 1 張 Pro 照片，確認剩 19 張。卸載重裝，確認仍剩 19 張。
2. 輸入有效測試碼，確認顯示不限張數。卸載重裝後確認測試資格仍在。
3. 另用一台裝置確認預設 20 次，輸入無效測試碼仍維持原額度。

## 正式環境

2026-12-04 部署至 `https://bfcam-android-trial.android-trial.workers.dev`，D1 建於 APAC。此網址是 Android 一般版的建置預設值。

## 驗證狀態

- 程式檢查：TypeScript、40 組 Jest 共 218 項、2 項 Worker 路由與 SQLite 測試及 `git diff --check` 通過。
- Cloudflare：Wrangler 部署預檢通過。正式 Worker 與 D1 已部署，已使用合成識別透過 HTTPS 驗證 20 次初始額度、成功扣次、恢復額度、重複請求去重、無效碼拒絕及有效碼不限次數。
- Android 實機：待以同簽章一般版驗收卸載重裝與兌換。
- APK／AAB：正式 2.0.1（21）AAB 含額度服務網址，已驗證包內 DEX 與上傳簽章。尚未上傳 Google Play。


## iOS 1.0.7（99）與後續版本

iOS 使用同一個正式 Worker 的 POST /v1/usage，未新增兌換入口。X-BFCam-Device 為本機 Keychain 隨機 UUID 的平台專用摘要，photoIds 為既有 iOS 試用紀錄的摘要。每次同步最多 20 筆，使用相同摘要重送不會重複扣次。沒有上傳照片、路徑或原始 UUID。服務沿用既有結構，不需要重新部署或變更 D1。

首次核對失敗時不發額度。輸出後先寫入本機及鑰匙圈，再同步後端。若同步失敗，可在方案頁重試或返回前景再次核對。相同 Keychain 身份可延續已同步餘額，若身份與本機資料均遺失，無法連回原本裝置。未提供跨機或跨平台共用額度。
