# Android 體驗額度與測試碼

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

建置 Android 一般版時，把 Worker 的 HTTPS origin 設為環境變數或 Gradle 屬性 `BFCAM_ANDROID_TRIAL_API_URL`。使用一般版測試扣次與兌換，因為 `closedTesting` 版本會整體免扣次。沒有設定 API 的建置會沿用本機紀錄。

## 行為與實機驗收

服務只收到裝置和照片識別的雜湊，以及兌換時輸入的碼。裝置識別由 Android 提供。相同裝置、系統使用者與 App 簽章可取回額度，換裝置或重設手機不保證延續。裝置識別沒有經過 Play Integrity 驗證，適用於一般卸載重裝的額度延續。升級時匯入仍在手機上的使用紀錄，先前已隨卸載刪除的用量無法補回。

首次載入需要連線。成功輸出的用量先寫入本機再同步，網路失敗時可重試讀取紀錄。卸載前若尚未同步成功，後端無法取回該筆本機用量。

1. 使用同簽章的一般版成功輸出 1 張 Pro 照片，確認剩 19 張。卸載重裝，確認仍剩 19 張。
2. 輸入有效測試碼，確認顯示不限張數。卸載重裝後確認測試資格仍在。
3. 另用一台裝置確認預設 20 次，輸入無效測試碼仍維持原額度。

## 正式環境

2026-12-04 部署至 `https://bfcam-android-trial.android-trial.workers.dev`，D1 建於 APAC。Android 一般版建置時將此網址設定為 `BFCAM_ANDROID_TRIAL_API_URL`。

## 驗證狀態

- 程式檢查：TypeScript、40 組 Jest 共 218 項、2 項 Worker 路由與 SQLite 測試及 `git diff --check` 通過。
- Cloudflare：Wrangler 部署預檢通過。正式 Worker 與 D1 已部署，已使用合成識別透過 HTTPS 驗證 20 次初始額度、成功扣次、恢復額度、重複請求去重、無效碼拒絕及有效碼不限次數。
- Android 實機：待以同簽章一般版驗收卸載重裝與兌換。
- APK／AAB：正式 2.0.1（21）AAB 含額度服務網址，已驗證包內 DEX 與上傳簽章。尚未上傳 Google Play。
